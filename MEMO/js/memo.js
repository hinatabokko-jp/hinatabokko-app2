import { ref, push, onValue, remove, update } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";
import { db, messagesRef, stampHistoryRef, waitForFirebaseAuth } from "./config.js";

const chatBox = document.getElementById('chat-box');
const messageInput = document.getElementById('message-input');
const sendBtn = document.getElementById('send-btn');
const fileInput = document.getElementById('file-input');

const hamburgerBtn = document.getElementById('hamburger-btn');
const sidebar = document.getElementById('sidebar');
const overlay = document.getElementById('overlay');

const modalOpenBtn = document.getElementById('modal-open-btn');
const footerStampHistoryBtn = document.getElementById('footer-stamp-history-btn');
const commentModalOverlay = document.getElementById('comment-modal-overlay');
const modalCloseX = document.getElementById('modal-close-x');
const modalCloseBtn = document.getElementById('modal-close-btn');
const modalSubmitBtn = document.getElementById('modal-submit-btn');
const modalClearBtn = document.getElementById('modal-clear-btn');
const modalTextInput = document.getElementById('modal-text-input');
const emojiPalette = document.getElementById('emoji-palette');
const kaimojiPalette = document.getElementById('kaimoji-palette');

const historyModalOverlay = document.getElementById('history-modal-overlay');
const historyModalCloseX = document.getElementById('history-modal-close-x');
const historyModalCloseBtn = document.getElementById('history-modal-close-btn');
const historyGrid = document.getElementById('history-grid');
const stampUploadInput = document.getElementById('stamp-upload-input');

let cachedMessages = {};
let cachedStampHistory = {};
let draggedMemoKey = null;

const emojis = ['✨', '👑', '💘', '❤', '🔥', '😊', '😍', '👏', '🎉', '🙌', '🌟', '👍', '💐', '🥰', '💯'];
const kaimojis = ['( ﾟДﾟ)', '( *´艸｀)', '( ;∀;)', '(^^)ﾉｼ'];

function insertAtCursor(field, text) {
  const startPos = field.selectionStart;
  const endPos = field.selectionEnd;
  field.value = field.value.substring(0, startPos) + text + field.value.substring(endPos);
  field.focus();
  field.setSelectionRange(startPos + text.length, startPos + text.length);
}

emojis.forEach(emoji => {
  const btn = document.createElement('button');
  btn.className = 'palette-btn';
  btn.textContent = emoji;
  btn.type = 'button';
  btn.addEventListener('click', () => insertAtCursor(modalTextInput, emoji));
  emojiPalette.appendChild(btn);
});

kaimojis.forEach(kaimoji => {
  const btn = document.createElement('button');
  btn.className = 'palette-btn kaimoji-btn';
  btn.textContent = kaimoji;
  btn.type = 'button';
  btn.addEventListener('click', () => insertAtCursor(modalTextInput, kaimoji));
  kaimojiPalette.appendChild(btn);
});

modalOpenBtn.addEventListener('click', () => {
  modalTextInput.value = messageInput.value;
  commentModalOverlay.classList.add('active');
  setTimeout(() => modalTextInput.focus(), 50);
});
const closeModal = () => commentModalOverlay.classList.remove('active');
modalCloseX.addEventListener('click', closeModal);
modalCloseBtn.addEventListener('click', closeModal);
modalClearBtn.addEventListener('click', () => { modalTextInput.value = ''; modalTextInput.focus(); });

modalSubmitBtn.addEventListener('click', async () => {
  const text = modalTextInput.value.trim();
  if (text) {
    await waitForFirebaseAuth();
    push(messagesRef, { text: text, timestamp: Date.now() });
    modalTextInput.value = '';
    messageInput.value = '';
    messageInput.style.height = '42px';
  }
  closeModal();
});

footerStampHistoryBtn.addEventListener('click', () => {
  renderStampHistory();
  historyModalOverlay.classList.add('active');
});

stampUploadInput.addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  await waitForFirebaseAuth();
  const reader = new FileReader();
  reader.onload = (event) => {
    push(stampHistoryRef, { dataUrl: event.target.result, timestamp: Date.now() });
    stampUploadInput.value = '';
  };
  reader.readAsDataURL(file);
});

function renderStampHistory() {
  historyGrid.innerHTML = '';
  const keys = Object.keys(cachedStampHistory);
  if (keys.length === 0) {
    historyGrid.innerHTML = '<div style="color:var(--text-muted); font-size:0.85rem; grid-column:1/-1; text-align:center; padding: 20px;">履歴はありません</div>';
    return;
  }
  keys.reverse().forEach(key => {
    const item = cachedStampHistory[key];
    const card = document.createElement('div');
    card.className = 'history-card';
    card.innerHTML = `
      <div class="history-img-wrapper"><img src="${item.dataUrl}" class="history-img"></div>
      <div class="history-actions">
        <button class="history-action-btn send" data-key="${key}">💬 追加</button>
        <button class="history-action-btn del" data-key="${key}">🗑 削除</button>
      </div>
    `;
    card.querySelector('.send').addEventListener('click', async () => {
      await waitForFirebaseAuth();
      push(messagesRef, { text: '', fileData: item.dataUrl, fileName: `stamp_${Date.now()}.png`, isStamp: true, timestamp: Date.now() });
      historyModalOverlay.classList.remove('active');
    });
    card.querySelector('.del').addEventListener('click', async () => {
      if (confirm('削除しますか？')) {
        await waitForFirebaseAuth();
        remove(ref(db, `stamp_history/${key}`));
      }
    });
    historyGrid.appendChild(card);
  });
}

historyModalCloseX.addEventListener('click', () => historyModalOverlay.classList.remove('active'));
historyModalCloseBtn.addEventListener('click', () => historyModalOverlay.classList.remove('active'));

hamburgerBtn.addEventListener('click', () => { sidebar.classList.toggle('open'); overlay.classList.toggle('active'); });
overlay.addEventListener('click', () => { sidebar.classList.remove('open'); overlay.classList.remove('active'); });

async function sendMessage() {
  const text = messageInput.value.trim();
  if (!text) return;
  await waitForFirebaseAuth();
  push(messagesRef, { text: text, timestamp: Date.now() });
  messageInput.value = '';
  messageInput.style.height = '42px';
}

fileInput.addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  await waitForFirebaseAuth();

  if (file.type.startsWith('image/')) {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        const MAX_WIDTH = 800, MAX_HEIGHT = 800;
        if (width > height) {
          if (width > MAX_WIDTH) { height *= MAX_WIDTH / width; width = MAX_WIDTH; }
        } else {
          if (height > MAX_HEIGHT) { width *= MAX_HEIGHT / height; height = MAX_HEIGHT; }
        }
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const resizedDataUrl = canvas.toDataURL('image/jpeg', 0.8);
        push(messagesRef, { text: '', fileData: resizedDataUrl, fileName: file.name, fileType: 'image/jpeg', isImage: true, timestamp: Date.now() });
        fileInput.value = '';
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  } else {
    const reader = new FileReader();
    reader.onload = (event) => {
      push(messagesRef, { text: '', fileData: event.target.result, fileName: file.name, fileType: file.type, isImage: false, timestamp: Date.now() });
      fileInput.value = '';
    };
    reader.readAsDataURL(file);
  }
});

async function deleteMessage(key) {
  if (confirm('削除しますか？')) {
    await waitForFirebaseAuth();
    remove(ref(db, `memos/${key}`));
  }
}

async function updateMessage(key, newText) {
  if (!newText.trim()) return;
  await waitForFirebaseAuth();
  update(ref(db, `memos/${key}`), { text: newText.trim() });
}

function renderFormattedText(container, text) {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  let lastIndex = 0, match;
  while ((match = urlRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      container.appendChild(document.createTextNode(text.substring(lastIndex, match.index)));
    }
    const link = document.createElement('a');
    link.href = match[0];
    link.textContent = match[0];
    link.className = 'chat-link';
    link.target = '_blank';
    container.appendChild(link);
    lastIndex = urlRegex.lastIndex;
  }
  if (lastIndex < text.length) {
    container.appendChild(document.createTextNode(text.substring(lastIndex)));
  }
}

function getSortedKeys(rawKeys) {
  const mode = window.MemoSortHelper ? window.MemoSortHelper.getMode() : 'oldest';
  let customOrder = window.MemoSortHelper ? window.MemoSortHelper.getCustomOrder() : [];

  // 新しく追加されたキーや削除されたキーを customOrder に同期
  const syncedOrder = customOrder.filter(k => rawKeys.includes(k));
  rawKeys.forEach(k => {
    if (!syncedOrder.includes(k)) {
      syncedOrder.push(k);
    }
  });
  if (window.MemoSortHelper) {
    window.MemoSortHelper.setCustomOrder(syncedOrder);
  }

  if (mode === 'newest') {
    return [...rawKeys].sort((a, b) => {
      const ta = cachedMessages[a]?.timestamp || 0;
      const tb = cachedMessages[b]?.timestamp || 0;
      return tb - ta;
    });
  }

  if (mode === 'custom') {
    return [...rawKeys].sort((a, b) => {
      const ia = syncedOrder.indexOf(a);
      const ib = syncedOrder.indexOf(b);
      if (ia === -1 && ib === -1) return 0;
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
  }

  // デフォルト: 古い順（作成順）
  return [...rawKeys].sort((a, b) => {
    const ta = cachedMessages[a]?.timestamp || 0;
    const tb = cachedMessages[b]?.timestamp || 0;
    return ta - tb;
  });
}

window.refreshMemoOrder = function() {
  renderMessages({ shouldScroll: false });
};

export function scrollToBottom() {
  requestAnimationFrame(() => {
    chatBox.scrollTop = chatBox.scrollHeight;
  });
}

export function renderMessages(options = {}) {
  const { shouldScroll = true } = options;
  chatBox.innerHTML = '';

  const rawKeys = Object.keys(cachedMessages);
  const sortedKeys = getSortedKeys(rawKeys);

  sortedKeys.forEach((key, index) => {
    const msg = cachedMessages[key];
    const msgDiv = document.createElement('div');
    msgDiv.className = 'message';
    msgDiv.dataset.memoKey = key;

    msgDiv.addEventListener('dragover', (e) => {
      if (!draggedMemoKey || draggedMemoKey === key) return;
      e.preventDefault();
      msgDiv.classList.add('drag-over');
    });

    msgDiv.addEventListener('dragleave', () => {
      msgDiv.classList.remove('drag-over');
    });

    msgDiv.addEventListener('drop', (e) => {
      e.preventDefault();
      msgDiv.classList.remove('drag-over');
      if (!draggedMemoKey || draggedMemoKey === key) return;

      const currentOrder = window.MemoSortHelper
        ? window.MemoSortHelper.getCustomOrder()
        : [...sortedKeys];
      const nextOrder = window.MemoSortHelper
        ? window.MemoSortHelper.moveKeyToTarget(currentOrder, draggedMemoKey, key)
        : currentOrder;

      if (window.MemoSortHelper) {
        window.MemoSortHelper.setCustomOrder(nextOrder);
      }
      draggedMemoKey = null;
      renderMessages({ shouldScroll: false });
    });

    const bubble = document.createElement('div');
    bubble.className = `bubble ${msg.isStamp ? 'stamp-bubble' : ''}`;

    if (msg.fileData) {
      if (msg.isStamp) {
        const img = document.createElement('img'); img.src = msg.fileData; img.className = 'chat-stamp';
        bubble.appendChild(img);
      } else if (msg.isImage) {
        const img = document.createElement('img'); img.src = msg.fileData; img.className = 'chat-image';
        bubble.appendChild(img);
      } else {
        const fa = document.createElement('div'); fa.className = 'file-attachment';
        fa.innerHTML = `📄 <span class="file-name">${msg.fileName}</span>`;
        bubble.appendChild(fa);
      }
    }
    if (msg.text) {
      const tn = document.createElement('div');
      renderFormattedText(tn, msg.text);
      bubble.appendChild(tn);
    }

    const metaInfo = document.createElement('div');
    metaInfo.className = 'meta-info';
    const timestamp = document.createElement('span');
    timestamp.className = 'timestamp';
    const d = new Date(msg.timestamp);
    timestamp.textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    metaInfo.appendChild(timestamp);

    if (msg.text && !msg.fileData) {
      const copyBtn = document.createElement('button');
      copyBtn.className = 'copy-btn';
      copyBtn.textContent = 'コピー';
      copyBtn.addEventListener('click', () => {
        navigator.clipboard.writeText(msg.text).then(() => {
          copyBtn.textContent = 'コピー完了';
          setTimeout(() => { copyBtn.textContent = 'コピー'; }, 1500);
        });
      });
      metaInfo.appendChild(copyBtn);

      const editBtn = document.createElement('button');
      editBtn.className = 'edit-btn'; editBtn.textContent = '編集';
      editBtn.addEventListener('click', () => {
        bubble.innerHTML = '';
        const editContainer = document.createElement('div');
        editContainer.className = 'edit-container';
        const editTextArea = document.createElement('textarea');
        editTextArea.className = 'edit-textarea';
        editTextArea.value = msg.text;
        editContainer.appendChild(editTextArea);

        const editActions = document.createElement('div');
        editActions.className = 'edit-actions';
        const saveBtn = document.createElement('button');
        saveBtn.className = 'edit-save-btn'; saveBtn.textContent = '保存';
        const cancelBtn = document.createElement('button');
        cancelBtn.className = 'edit-cancel-btn'; cancelBtn.textContent = 'キャンセル';

        editActions.appendChild(cancelBtn);
        editActions.appendChild(saveBtn);
        editContainer.appendChild(editActions);
        bubble.appendChild(editContainer);
        editTextArea.focus();

        saveBtn.addEventListener('click', () => updateMessage(key, editTextArea.value));
        cancelBtn.addEventListener('click', () => renderMessages({ shouldScroll: false }));
      });
      metaInfo.appendChild(editBtn);
    }

    if (msg.fileData) {
      const dlBtn = document.createElement('button');
      dlBtn.className = 'delete-btn'; dlBtn.textContent = 'ダウンロード';
      dlBtn.addEventListener('click', () => {
        const a = document.createElement('a'); a.href = msg.fileData; a.download = msg.fileName || 'download'; a.click();
      });
      metaInfo.appendChild(dlBtn);
    }

    const delBtn = document.createElement('button');
    delBtn.className = 'delete-btn'; delBtn.textContent = '削除';
    delBtn.addEventListener('click', () => deleteMessage(key));
    metaInfo.appendChild(delBtn);

    // 並び替え用（ドラッグ・上へ移動・下へ移動）
    const dragBtn = document.createElement('button');
    dragBtn.type = 'button';
    dragBtn.className = 'drag-handle-btn';
    dragBtn.title = 'ドラッグして並び替え';
    dragBtn.textContent = '⠿';
    dragBtn.draggable = true;
    dragBtn.addEventListener('dragstart', (e) => {
      draggedMemoKey = key;
      msgDiv.classList.add('dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', key);
      }
    });
    dragBtn.addEventListener('dragend', () => {
      msgDiv.classList.remove('dragging');
      chatBox.querySelectorAll('.message.drag-over').forEach(el => el.classList.remove('drag-over'));
      draggedMemoKey = null;
    });
    metaInfo.appendChild(dragBtn);

    const upBtn = document.createElement('button');
    upBtn.type = 'button';
    upBtn.className = 'move-up-btn';
    upBtn.title = '上へ移動';
    upBtn.textContent = '↑';
    upBtn.disabled = index === 0;
    upBtn.addEventListener('click', () => {
      if (!window.MemoSortHelper) return;
      const currentOrder = window.MemoSortHelper.getCustomOrder();
      const nextOrder = window.MemoSortHelper.moveKey(currentOrder, key, -1);
      window.MemoSortHelper.setCustomOrder(nextOrder);
      renderMessages({ shouldScroll: false });
    });
    metaInfo.appendChild(upBtn);

    const downBtn = document.createElement('button');
    downBtn.type = 'button';
    downBtn.className = 'move-down-btn';
    downBtn.title = '下へ移動';
    downBtn.textContent = '↓';
    downBtn.disabled = index === sortedKeys.length - 1;
    downBtn.addEventListener('click', () => {
      if (!window.MemoSortHelper) return;
      const currentOrder = window.MemoSortHelper.getCustomOrder();
      const nextOrder = window.MemoSortHelper.moveKey(currentOrder, key, 1);
      window.MemoSortHelper.setCustomOrder(nextOrder);
      renderMessages({ shouldScroll: false });
    });
    metaInfo.appendChild(downBtn);

    msgDiv.appendChild(bubble);
    msgDiv.appendChild(metaInfo);
    chatBox.appendChild(msgDiv);
  });

  if (shouldScroll) {
    scrollToBottom();
  }
}

async function initChat() {
  sendBtn.addEventListener('click', sendMessage);
  messageInput.addEventListener('keydown', (e) => {
    if (!e.isComposing && e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });
  messageInput.addEventListener('input', () => {
    messageInput.style.height = 'auto';
    messageInput.style.height = Math.min(messageInput.scrollHeight, 120) + 'px';
  });

  await waitForFirebaseAuth();

  onValue(messagesRef, (snapshot) => {
    cachedMessages = snapshot.val() || {};
    renderMessages();
  });

  onValue(stampHistoryRef, (snapshot) => {
    cachedStampHistory = snapshot.val() || {};
    if (historyModalOverlay.classList.contains('active')) renderStampHistory();
  });
}

initChat();
