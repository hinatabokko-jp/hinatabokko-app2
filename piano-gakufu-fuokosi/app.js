/**
 * Piano MP3 / MIDI to Score PNG Generator
 * 依存ライブラリ: @tonejs/midi, VexFlow 4.x, @spotify/basic-pitch (+esm)
 */

const { Renderer, Stave, StaveNote, Voice, Formatter, StaveConnector, Accidental } = Vex.Flow;

// DOM要素の取得
const dropZone = document.getElementById('drop-zone');
const audioInput = document.getElementById('audio-input');
const statusBox = document.getElementById('status-box');
const scoreTitleInput = document.getElementById('score-title');
const bpmInputSelect = document.getElementById('bpm-input');
const splitPitchSelect = document.getElementById('split-pitch');
const quantizeGridSelect = document.getElementById('quantize-grid');
const measuresPerLineSelect = document.getElementById('measures-per-line');
const maxMeasuresSelect = document.getElementById('max-measures');
const renderBtn = document.getElementById('render-btn');
const downloadBtn = document.getElementById('download-btn');
const canvas = document.getElementById('score-canvas');

// 統一ノート表現: { midi, startSec, durationSec, velocity }
let currentNotes = [];
let detectedBpm = 120;
let timeSigNumerator = 4;
let timeSigDenominator = 4;
let currentFileName = 'piano_score';

// Basic Pitch モジュールキャッシュ
let basicPitchMod = null;
let basicPitchInstance = null;

const BASIC_PITCH_ESM_URL =
  'https://cdn.jsdelivr.net/npm/@spotify/basic-pitch@1.0.1/+esm'; //
const BASIC_PITCH_MODEL_URL =
  'https://cdn.jsdelivr.net/npm/@spotify/basic-pitch@1.0.1/model/model.json'; //

function setStatus(message, isError = false) {
  statusBox.textContent = message;
  statusBox.classList.toggle('error', Boolean(isError));
}

// --------------------------------------------------
// 1. ページ全体およびドロップゾーンの既定動作ブロック
// --------------------------------------------------
['dragenter', 'dragover', 'dragleave', 'drop'].forEach((eventName) => {
  window.addEventListener(
    eventName,
    (e) => {
      e.preventDefault();
      e.stopPropagation();
    },
    false
  );
  document.addEventListener(
    eventName,
    (e) => {
      e.preventDefault();
      e.stopPropagation();
    },
    false
  );
});

dropZone.addEventListener('click', () => audioInput.click());
dropZone.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    audioInput.click();
  }
});

['dragenter', 'dragover'].forEach((eventName) => {
  dropZone.addEventListener(eventName, (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = 'copy';
    }
    dropZone.classList.add('dragover');
  });
});

['dragleave', 'drop'].forEach((eventName) => {
  dropZone.addEventListener(eventName, (e) => {
    e.preventDefault();
    e.stopPropagation();
    dropZone.classList.remove('dragover');
  });
});

dropZone.addEventListener('drop', (e) => {
  const files = e.dataTransfer ? e.dataTransfer.files : null;
  if (files && files.length > 0) {
    handleFile(files[0]);
  } else {
    setStatus('ドロップされたファイル情報を取得できませんでした。クリック選択もお試しください。', true);
  }
});

audioInput.addEventListener('change', (e) => {
  if (e.target.files && e.target.files.length > 0) {
    handleFile(e.target.files[0]);
    e.target.value = '';
  }
});

[
  scoreTitleInput,
  bpmInputSelect,
  splitPitchSelect,
  quantizeGridSelect,
  measuresPerLineSelect,
  maxMeasuresSelect
].forEach((el) => {
  el.addEventListener('change', () => {
    if (currentNotes.length > 0) {
      renderScore();
    }
  });
});

renderBtn.addEventListener('click', () => {
  if (currentNotes.length > 0) {
    renderScore();
  }
});

// --------------------------------------------------
// 2. MP3 / MIDI 判別と読み込み
// --------------------------------------------------
async function handleFile(file) {
  const lowerName = file.name.toLowerCase();
  const isMidi = lowerName.endsWith('.mid') || lowerName.endsWith('.midi');
  const isMp3 =
    lowerName.endsWith('.mp3') ||
    file.type === 'audio/mpeg' ||
    file.type === 'audio/mp3';

  if (!isMidi && !isMp3) {
    setStatus(
      `未対応のファイル形式です: ${file.name}（type: ${file.type || '不明'}）\n.mp3 または .mid を選択してください。`,
      true
    );
    return;
  }

  currentFileName = file.name.replace(/\.(mp3|mid|midi)$/i, '');
  scoreTitleInput.value = currentFileName;
  renderBtn.disabled = true;
  downloadBtn.disabled = true;
  setStatus(`ファイルを読み込み中: ${file.name}...`);

  try {
    const arrayBuffer = await file.arrayBuffer();

    if (isMidi) {
      parseMidiBuffer(arrayBuffer, file.name);
    } else {
      await transcribeMp3Buffer(arrayBuffer, file.name);
    }

    if (!currentNotes || currentNotes.length === 0) {
      setStatus(
        '音符が検出されませんでした。ピアノ音がはっきり含まれる音源でお試しいただくか、MIDIファイルをお試しください。',
        true
      );
      return;
    }

    renderBtn.disabled = false;
    downloadBtn.disabled = false;
    renderScore();
  } catch (err) {
    console.error('ファイル処理エラー:', err);
    setStatus(
      `処理中にエラーが発生しました:\n${err && err.message ? err.message : String(err)}\n\n※ローカルサーバー（http://localhost など）で開いているか、F12のConsoleログもご確認ください。`,
      true
    );
  }
}

function parseMidiBuffer(arrayBuffer, fileName) {
  setStatus(`MIDIを解析中: ${fileName}...`);
  const midi = new Midi(arrayBuffer);

  detectedBpm =
    midi.header.tempos && midi.header.tempos.length > 0
      ? Math.round(midi.header.tempos[0].bpm)
      : 120;

  if (midi.header.timeSignatures && midi.header.timeSignatures.length > 0) {
    const ts = midi.header.timeSignatures[0].timeSignature;
    timeSigNumerator = ts[0] || 4;
    timeSigDenominator = ts[1] || 4;
  } else {
    timeSigNumerator = 4;
    timeSigDenominator = 4;
  }

  const notes = [];
  midi.tracks.forEach((track) => {
    track.notes.forEach((n) => {
      if (n.velocity >= 0.08) {
        notes.push({
          midi: n.midi,
          startSec: n.time,
          durationSec: Math.max(0.05, n.duration),
          velocity: n.velocity
        });
      }
    });
  });

  currentNotes = notes;
  detectedBpm = detectedBpm > 0 ? detectedBpm : 120;
  setStatus(`MIDI読込完了: ${fileName}（音符数: ${currentNotes.length} / BPM: ${detectedBpm}）`);
}

// --------------------------------------------------
// 3. MP3 → PCMデコード → Basic Pitch AI採譜
// --------------------------------------------------
async function transcribeMp3Buffer(arrayBuffer, fileName) {
  setStatus(`MP3を音声デコード中: ${fileName}...`);

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('このブラウザは Web Audio API (AudioContext) に非対応です。');
  }

  const audioCtx = new AudioCtx();
  let audioBuffer;
  try {
    // arrayBuffer のコピーを渡してデコード時の切り離しリスクを回避
    audioBuffer = await audioCtx.decodeAudioData(arrayBuffer.slice(0));
  } finally {
    if (audioCtx.state !== 'closed') {
      await audioCtx.close().catch(() => {});
    }
  }

  // Basic Pitch 推奨サンプルレート（22050Hz・モノラル）へリサンプル
  const targetSampleRate = 22050;
  const durationSec = audioBuffer.duration;
  const offlineCtx = new OfflineAudioContext(
    1,
    Math.max(1, Math.ceil(durationSec * targetSampleRate)),
    targetSampleRate
  );
  const source = offlineCtx.createBufferSource();
  source.buffer = audioBuffer;
  source.connect(offlineCtx.destination);
  source.start(0);
  const monoBuffer = await offlineCtx.startRendering();
  const monoChannelData = monoBuffer.getChannelData(0);

  setStatus(`AI採譜モジュールとモデルを準備中（初回は数秒かかります）...`);
  if (!basicPitchMod) {
    basicPitchMod = await import(BASIC_PITCH_ESM_URL); //
  }
  const { BasicPitch, noteFramesToTime, addPitchBendsToNoteEvents, outputToNotesPoly } = basicPitchMod; //

  if (!basicPitchInstance) {
    basicPitchInstance = new BasicPitch(BASIC_PITCH_MODEL_URL); //
  }

  const frames = [];
  const onsets = [];
  const contours = [];

  setStatus(`MP3をAI解析中（長さ: ${durationSec.toFixed(1)}秒）...`);
  await basicPitchInstance.evaluateModel(
    monoChannelData,
    (f, o, c) => {
      if (f && f.length) frames.push(...f);
      if (o && o.length) onsets.push(...o);
      if (c && c.length) contours.push(...c);
    },
    (progress) => {
      const pct = Math.min(100, Math.round((progress || 0) * 100));
      setStatus(`MP3をAI解析中（${durationSec.toFixed(1)}秒）... ${pct}%`);
    }
  ); //

  if (frames.length === 0 || onsets.length === 0) {
    throw new Error('AIモデルからフレーム／オンセット出力が得られませんでした。');
  }

  const rawNotes = outputToNotesPoly(frames, onsets, 0.45, 0.3, 5); //
  const noteArray = Array.isArray(rawNotes)
    ? rawNotes
    : rawNotes && Array.isArray(rawNotes.noteEvents)
      ? rawNotes.noteEvents
      : [];

  const pitchedNotes =
    typeof addPitchBendsToNoteEvents === 'function'
      ? addPitchBendsToNoteEvents(contours, noteArray)
      : noteArray;

  const timedNotes =
    typeof noteFramesToTime === 'function'
      ? noteFramesToTime(pitchedNotes)
      : pitchedNotes;

  const finalNoteList = Array.isArray(timedNotes) ? timedNotes : pitchedNotes;

  currentNotes = finalNoteList
    .filter((n) => {
      const dur = n.durationSeconds ?? n.duration ?? 0;
      const amp = n.amplitude ?? n.velocity ?? 0.5;
      return dur >= 0.08 && amp >= 0.2;
    })
    .map((n) => ({
      midi: n.pitchMidi ?? n.midi ?? 60,
      startSec: n.startTimeSeconds ?? n.startTime ?? 0,
      durationSec: n.durationSeconds ?? n.duration ?? 0.2,
      velocity: n.amplitude ?? n.velocity ?? 0.7
    }));

  detectedBpm = 120;
  timeSigNumerator = 4;
  timeSigDenominator = 4;

  setStatus(
    `MP3採譜完了: ${fileName}\n抽出音符数: ${currentNotes.length}（音源長: ${durationSec.toFixed(1)}秒）`
  );
}

// --------------------------------------------------
// 4. MIDIノート番号 → VexFlow音名変換
// --------------------------------------------------
const PITCH_NAMES = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'];

function midiNumberToVexKey(midiNum) {
  const clamped = Math.max(21, Math.min(108, Math.round(midiNum)));
  const octave = Math.floor(clamped / 12) - 1;
  const pitchClass = PITCH_NAMES[clamped % 12];
  return {
    key: `${pitchClass}/${octave}`,
    accidental: pitchClass.includes('#') ? '#' : null
  };
}

// --------------------------------------------------
// 5. クオンタイズと小節・左右パート分割
// --------------------------------------------------
function getEffectiveBpm() {
  const val = bpmInputSelect.value;
  if (val === 'auto') return detectedBpm || 120;
  return parseInt(val, 10) || 120;
}

function buildMeasuresData(notes, splitPitch, gridDivision, maxMeasures, bpm) {
  const numerator = timeSigNumerator;
  const denominator = timeSigDenominator;
  const secondsPerBeat = 60 / bpm;
  const secondsPerMeasure = secondsPerBeat * (numerator * (4 / denominator));
  const gridSeconds = (secondsPerBeat * 4) / gridDivision;

  let maxEndSec = 0;
  notes.forEach((n) => {
    if (n.startSec + n.durationSec > maxEndSec) {
      maxEndSec = n.startSec + n.durationSec;
    }
  });

  const totalMeasures = Math.min(
    Math.max(1, Math.ceil(maxEndSec / secondsPerMeasure)),
    maxMeasures
  );

  const measures = [];
  const stepsPerMeasure = Math.max(1, Math.round(secondsPerMeasure / gridSeconds));

  for (let m = 0; m < totalMeasures; m++) {
    const measureStartSec = m * secondsPerMeasure;
    const measureEndSec = (m + 1) * secondsPerMeasure;

    const trebleSteps = Array.from({ length: stepsPerMeasure }, () => []);
    const bassSteps = Array.from({ length: stepsPerMeasure }, () => []);

    notes.forEach((note) => {
      const quantizedStartSec = Math.round(note.startSec / gridSeconds) * gridSeconds;
      if (quantizedStartSec >= measureStartSec && quantizedStartSec < measureEndSec) {
        const stepIndex = Math.floor((quantizedStartSec - measureStartSec) / gridSeconds);
        if (stepIndex >= 0 && stepIndex < stepsPerMeasure) {
          const durationSteps = Math.max(1, Math.round(note.durationSec / gridSeconds));
          const target = note.midi >= splitPitch ? trebleSteps : bassSteps;

          if (!target[stepIndex].some((item) => item.midi === note.midi)) {
            target[stepIndex].push({
              midi: note.midi,
              durationSteps
            });
          }
        }
      }
    });

    measures.push({
      trebleSteps,
      bassSteps,
      stepsPerMeasure,
      gridDivision,
      numerator,
      denominator
    });
  }

  return measures;
}

// --------------------------------------------------
// 6. ステップ配列をVexFlowのStaveNote配列に変換
// --------------------------------------------------
function stepsToVexNotes(steps, clef, gridDivision) {
  const vexNotes = [];
  const totalSteps = steps.length;

  let i = 0;
  while (i < totalSteps) {
    const chord = steps[i];

    if (chord.length === 0) {
      let restCount = 1;
      while (
        i + restCount < totalSteps &&
        steps[i + restCount].length === 0 &&
        canMergeDuration(i, restCount + 1)
      ) {
        restCount++;
      }

      const durStr = stepsToVexDuration(restCount, gridDivision) + 'r';
      const restKey = clef === 'treble' ? 'b/4' : 'd/3';
      vexNotes.push(
        new StaveNote({
          clef,
          keys: [restKey],
          duration: durStr
        })
      );
      i += restCount;
    } else {
      chord.sort((a, b) => a.midi - b.midi);

      const rawSteps = Math.max(...chord.map((c) => c.durationSteps));
      let allowedSteps = 1;
      while (
        allowedSteps < rawSteps &&
        i + allowedSteps < totalSteps &&
        steps[i + allowedSteps].length === 0 &&
        canMergeDuration(i, allowedSteps + 1)
      ) {
        allowedSteps++;
      }

      const durStr = stepsToVexDuration(allowedSteps, gridDivision);
      const keys = [];
      const accidentals = [];

      chord.forEach((noteObj, idx) => {
        const converted = midiNumberToVexKey(noteObj.midi);
        keys.push(converted.key);
        if (converted.accidental) {
          accidentals.push({ index: idx, type: converted.accidental });
        }
      });

      const staveNote = new StaveNote({
        clef,
        keys,
        duration: durStr,
        auto_stem: true
      });

      accidentals.forEach((acc) => {
        staveNote.addModifier(new Accidental(acc.type), acc.index);
      });

      vexNotes.push(staveNote);
      i += allowedSteps;
    }
  }

  return vexNotes;
}

function canMergeDuration(startIndex, length) {
  if ((length & (length - 1)) !== 0) return false;
  return startIndex % length === 0;
}

function stepsToVexDuration(stepCount, gridDivision) {
  const ratio = gridDivision / stepCount;
  if (ratio === 1) return 'w';
  if (ratio === 2) return 'h';
  if (ratio === 4) return 'q';
  if (ratio >= 8) return String(Math.min(16, ratio));
  return 'q';
}

// --------------------------------------------------
// 7. Canvasへの大譜表レンダリング
// --------------------------------------------------
function renderScore() {
  if (currentNotes.length === 0) return;

  const splitPitch = parseInt(splitPitchSelect.value, 10);
  const gridDivision = parseInt(quantizeGridSelect.value, 10);
  const measuresPerLine = parseInt(measuresPerLineSelect.value, 10);
  const maxMeasures = parseInt(maxMeasuresSelect.value, 10);
  const title = scoreTitleInput.value.trim() || 'Piano Transcription';
  const bpm = getEffectiveBpm();

  const measures = buildMeasuresData(currentNotes, splitPitch, gridDivision, maxMeasures, bpm);

  const totalLines = Math.ceil(measures.length / measuresPerLine);
  const marginX = 40;
  const headerHeight = 80;
  const lineHeight = 230;
  const canvasWidth = 1040;
  const canvasHeight = headerHeight + totalLines * lineHeight + 40;

  const scale = 2;
  canvas.width = canvasWidth * scale;
  canvas.height = canvasHeight * scale;
  canvas.style.width = `${canvasWidth}px`;
  canvas.style.height = `${canvasHeight}px`;

  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  ctx.fillStyle = '#111111';
  ctx.font = 'bold 24px "Times New Roman", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, canvasWidth / 2, 42);

  ctx.font = '14px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Tempo: ♩ = ${bpm}`, marginX, 68);

  const renderer = new Renderer(canvas, Renderer.Backends.CANVAS);
  const vfContext = renderer.getContext();
  vfContext.scale(scale, scale);

  const availableWidth = canvasWidth - marginX * 2;
  const clefWidth = 75;

  measures.forEach((mData, idx) => {
    const lineIndex = Math.floor(idx / measuresPerLine);
    const posInLine = idx % measuresPerLine;
    const isFirstInLine = posInLine === 0;
    const isFirstMeasure = idx === 0;

    const baseMeasureWidth = (availableWidth - clefWidth) / measuresPerLine;
    const staveWidth = isFirstInLine ? baseMeasureWidth + clefWidth : baseMeasureWidth;
    const staveX = isFirstInLine
      ? marginX
      : marginX + clefWidth + posInLine * baseMeasureWidth;

    const trebleY = headerHeight + lineIndex * lineHeight;
    const bassY = trebleY + 95;

    const trebleStave = new Stave(staveX, trebleY, staveWidth);
    const bassStave = new Stave(staveX, bassY, staveWidth);

    if (isFirstInLine) {
      trebleStave.addClef('treble');
      bassStave.addClef('bass');
    }

    if (isFirstMeasure) {
      const timeSig = `${mData.numerator}/${mData.denominator}`;
      trebleStave.addTimeSignature(timeSig);
      bassStave.addTimeSignature(timeSig);
    }

    if (isFirstInLine) {
      trebleStave.setMeasure(idx + 1);
    }

    trebleStave.setContext(vfContext).draw();
    bassStave.setContext(vfContext).draw();

    if (isFirstInLine) {
      const brace = new StaveConnector(trebleStave, bassStave);
      brace.setType(StaveConnector.type.BRACE);
      brace.setContext(vfContext).draw();

      const lineLeft = new StaveConnector(trebleStave, bassStave);
      lineLeft.setType(StaveConnector.type.SINGLE_LEFT);
      lineLeft.setContext(vfContext).draw();
    }

    const lineRight = new StaveConnector(trebleStave, bassStave);
    lineRight.setType(
      idx === measures.length - 1
        ? StaveConnector.type.BOLD_DOUBLE_RIGHT
        : StaveConnector.type.SINGLE_RIGHT
    );
    lineRight.setContext(vfContext).draw();

    const trebleNotes = stepsToVexNotes(mData.trebleSteps, 'treble', mData.gridDivision);
    const bassNotes = stepsToVexNotes(mData.bassSteps, 'bass', mData.gridDivision);

    const trebleVoice = new Voice({
      num_beats: mData.numerator,
      beat_value: mData.denominator
    }).setStrict(false);
    trebleVoice.addTickables(trebleNotes);

    const bassVoice = new Voice({
      num_beats: mData.numerator,
      beat_value: mData.denominator
    }).setStrict(false);
    bassVoice.addTickables(bassNotes);

    const noteStartX = Math.max(trebleStave.getNoteStartX(), bassStave.getNoteStartX());
    const formatWidth = Math.max(50, staveX + staveWidth - noteStartX - 15);

    new Formatter()
      .joinVoices([trebleVoice])
      .joinVoices([bassVoice])
      .format([trebleVoice, bassVoice], formatWidth);

    trebleVoice.draw(vfContext, trebleStave);
    bassVoice.draw(vfContext, bassStave);
  });
}

// --------------------------------------------------
// 8. PNG画像としてのダウンロード処理
// --------------------------------------------------
downloadBtn.addEventListener('click', () => {
  if (currentNotes.length === 0) return;

  const link = document.createElement('a');
  const safeName = (scoreTitleInput.value.trim() || currentFileName).replace(/[\\/:*?"<>|]/g, '_');
  link.download = `${safeName}_score.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
});