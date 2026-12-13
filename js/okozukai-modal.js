/**
 * おこづかい帳モーダルモジュール (okozukai-modal.js)
 * MEMO.html の Firebase Realtime Database (./js/config.js) と同期して保存します。
 * config.js から db を取得できない場合のみ localStorage にフォールバックします。
 */
(function (global) {
    'use strict';

    const STORAGE_KEY = 'smart_kakeibo_data_okozukai';
    const DB_PATH = 'okozukai_entries';
    const CATEGORY_PRESETS = ['食費', '雑費', '日用品'];
    const STORE_PRESETS = ['セブンイレブン', 'CAINZ', 'Enejet', 'ドラッグユタカ'];

    let state = {
        entries: [],
        selectedMonth: '',
        activeSheet: 'sheet1',
        selectedRowIds: new Set(),
        editingId: '',
        isFullscreen: false,
        useFirebase: false
    };

    let firebaseCtx = null; // { db, ref, onValue, set, remove, unsubscribe }
    let rootEl = null;
    let isInitialized = false;

    // --- ユーティリティ ---
    function getTodayString() {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    }

    function getTimestampString() {
        const now = new Date();
        const y = now.getFullYear();
        const m = String(now.getMonth() + 1).padStart(2, '0');
        const d = String(now.getDate()).padStart(2, '0');
        const hh = String(now.getHours()).padStart(2, '0');
        const mm = String(now.getMinutes()).padStart(2, '0');
        return `${y}${m}${d}${hh}${mm}`;
    }

    function formatJPY(amount) {
        return '¥' + Number(amount || 0).toLocaleString('ja-JP');
    }

    function formatNumber(amount) {
        return Number(amount || 0).toLocaleString('ja-JP');
    }

    function escapeHtml(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function loadLocalStorage() {
        try {
            const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
            if (saved && Array.isArray(saved.entries)) {
                state.entries = saved.entries;
            }
        } catch (e) {
            console.warn('ローカルデータの読み込みに失敗しました', e);
        }
    }

    function saveLocalStorage() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ entries: state.entries }));
        } catch (e) {
            console.warn('ローカル保存に失敗しました', e);
        }
    }

    // --- Firebase Realtime Database 連携 ---
    async function initFirebaseSync() {
        if (firebaseCtx && firebaseCtx.db) {
            state.useFirebase = true;
            return true;
        }
        try {
            const configMod = await import('./js/config.js');
            if (!configMod || !configMod.db) return false;

            // config.js と同じ Firebase SDK バージョンから RTDB 関数を取得
            let rtdbMod = null;
            for (const ver of ['10.14.1', '10.13.2', '10.12.5', '10.11.0', '10.8.0', '10.7.1']) {
                try {
                    rtdbMod = await import(`https://www.gstatic.com/firebasejs/${ver}/firebase-database.js`);
                    if (rtdbMod && rtdbMod.ref && rtdbMod.onValue) break;
                } catch (_) {
                    // 次の候補を試行
                }
            }
            if (!rtdbMod || !rtdbMod.ref || !rtdbMod.onValue) return false;

            const dbRef = rtdbMod.ref(configMod.db, DB_PATH);
            const unsubscribe = rtdbMod.onValue(
                dbRef,
                (snapshot) => {
                    const val = snapshot.val();
                    if (!val) {
                        state.entries = [];
                    } else if (Array.isArray(val)) {
                        state.entries = val.filter(Boolean);
                    } else {
                        state.entries = Object.entries(val).map(([key, item]) => ({
                            id: item.id || key,
                            ...item
                        }));
                    }
                    saveLocalStorage();
                    render();
                },
                (err) => {
                    console.warn('Realtime Database の読み取りに失敗しました:', err);
                    showToast('DB同期エラー（権限を確認してください）', 'error');
                }
            );

            firebaseCtx = {
                db: configMod.db,
                ref: rtdbMod.ref,
                set: rtdbMod.set,
                remove: rtdbMod.remove,
                unsubscribe
            };
            state.useFirebase = true;
            updateSyncBadge();
            return true;
        } catch (e) {
            console.warn('Firebase RTDB 初期化フォールバック:', e);
            state.useFirebase = false;
            updateSyncBadge();
            return false;
        }
    }

    function updateSyncBadge() {
        if (!rootEl) return;
        const subEl = rootEl.querySelector('.okz-sync-status');
        if (subEl) {
            subEl.textContent = state.useFirebase
                ? 'Firebase Realtime Database と同期中'
                : '入力内容はこの端末に自動保存されます';
        }
        const excelNote = rootEl.querySelector('.okz-excel-note');
        if (excelNote) {
            excelNote.textContent = state.useFirebase
                ? '※ データベースに自動保存'
                : '※ 端末内に自動保存';
        }
    }

    async function persistEntry(entry) {
        saveLocalStorage();
        if (state.useFirebase && firebaseCtx) {
            try {
                const entryRef = firebaseCtx.ref(firebaseCtx.db, `${DB_PATH}/${entry.id}`);
                await firebaseCtx.set(entryRef, entry);
            } catch (err) {
                console.error('DB保存エラー:', err);
                showToast('データベースへの保存に失敗しました', 'error');
            }
        }
    }

    async function deleteEntryById(id) {
        state.entries = state.entries.filter(item => item.id !== id);
        saveLocalStorage();
        if (state.useFirebase && firebaseCtx) {
            try {
                await firebaseCtx.remove(firebaseCtx.ref(firebaseCtx.db, `${DB_PATH}/${id}`));
            } catch (err) {
                console.error('DB削除エラー:', err);
                showToast('データベースからの削除に失敗しました', 'error');
            }
        }
    }

    async function replaceAllEntries(newEntries) {
        state.entries = newEntries;
        saveLocalStorage();
        if (state.useFirebase && firebaseCtx) {
            try {
                const rootRef = firebaseCtx.ref(firebaseCtx.db, DB_PATH);
                if (!newEntries.length) {
                    await firebaseCtx.remove(rootRef);
                } else {
                    const obj = {};
                    newEntries.forEach(item => {
                        obj[item.id] = item;
                    });
                    await firebaseCtx.set(rootRef, obj);
                }
            } catch (err) {
                console.error('DB一括更新エラー:', err);
                showToast('データベースの一括更新に失敗しました', 'error');
            }
        }
    }

    function showToast(message, type = 'success') {
        if (!rootEl) return;
        const container = rootEl.querySelector('.okz-toast-container');
        const toast = document.createElement('div');
        toast.className = `okz-toast ${type === 'error' ? 'okz-toast-error' : ''}`;
        toast.innerHTML = `<span class="okz-toast-dot"></span><span>${escapeHtml(message)}</span>`;
        container.appendChild(toast);
        setTimeout(() => {
            toast.style.opacity = '0';
            setTimeout(() => toast.remove(), 220);
        }, 2500);
    }

    // --- スタイル注入 ---
    function injectStyles() {
        if (document.getElementById('okozukai-modal-styles')) return;
        const style = document.createElement('style');
        style.id = 'okozukai-modal-styles';
        style.textContent = `
            .okz-overlay {
                position: fixed; inset: 0; z-index: 10005;
                background: rgba(0, 0, 0, 0.82); backdrop-filter: blur(10px);
                display: none; align-items: center; justify-content: center;
                padding: 12px; font-family: 'Inter', 'Noto Sans JP', sans-serif;
                color: #F4F4F6; box-sizing: border-box;
            }
            .okz-overlay.is-open { display: flex; }
            .okz-overlay *, .okz-overlay *::before, .okz-overlay *::after { box-sizing: border-box; }
            .okz-window {
                width: 100%; max-width: 1380px; height: 92vh; max-height: 92vh;
                background: #0D0D0F; border: 1px solid rgba(255, 255, 255, 0.14);
                border-radius: 18px; box-shadow: 0 25px 60px rgba(0, 0, 0, 0.75);
                display: flex; flex-direction: column; overflow: hidden;
            }
            .okz-header {
                background: rgba(24, 24, 29, 0.95); border-bottom: 1px solid rgba(255, 255, 255, 0.1);
                padding: 12px 18px; display: flex; flex-wrap: wrap; align-items: center;
                justify-content: space-between; gap: 10px; flex-shrink: 0;
            }
            .okz-title-wrap { display: flex; align-items: center; gap: 10px; }
            .okz-logo {
                width: 36px; height: 36px; border-radius: 10px; background: #65A30D;
                display: flex; align-items: center; justify-content: center; color: #fff; font-weight: 700;
            }
            .okz-title { font-size: 16px; font-weight: 700; margin: 0; color: #fff; }
            .okz-badge { font-size: 12px; color: #a3e635; font-weight: 500; margin-left: 6px; }
            .okz-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
            .okz-filter-box {
                display: flex; align-items: center; gap: 6px; background: #18181b;
                border: 1px solid rgba(255,255,255,0.1); border-radius: 10px; padding: 4px 10px;
                font-size: 12px; color: #a1a1aa;
            }
            .okz-filter-box input[type="month"] {
                background: transparent; border: none; color: #fff; font-size: 13px; font-weight: 600; outline: none;
            }
            .okz-btn {
                border: 1px solid rgba(255,255,255,0.12); background: #27272a; color: #e4e4e7;
                border-radius: 10px; padding: 6px 12px; font-size: 12px; font-weight: 600;
                cursor: pointer; transition: 0.15s; white-space: nowrap;
            }
            .okz-btn:hover { background: #3f3f46; }
            .okz-btn-lime { background: #65A30D; border-color: #65A30D; color: #fff; }
            .okz-btn-lime:hover { background: #4d7c0f; }
            .okz-btn-close {
                background: rgba(244, 63, 94, 0.15); border-color: rgba(244, 63, 94, 0.35);
                color: #fda4af; font-size: 13px; padding: 6px 12px;
            }
            .okz-btn-close:hover { background: rgba(244, 63, 94, 0.3); color: #fff; }

            .okz-body {
                flex: 1; overflow-y: auto; padding: 14px 18px;
                display: grid; grid-template-columns: 1.55fr 1fr; gap: 16px; align-items: start;
            }
            @media (max-width: 960px) {
                .okz-body { grid-template-columns: 1fr; }
            }

            .okz-summary-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 12px; }
            .okz-card {
                background: rgba(24, 24, 29, 0.9); border: 1px solid rgba(255, 255, 255, 0.08);
                border-radius: 14px; padding: 10px 14px;
            }
            .okz-card-label { font-size: 11px; color: #a1a1aa; margin-bottom: 2px; }
            .okz-card-val { font-size: 18px; font-weight: 700; font-variant-numeric: tabular-nums; }
            .okz-text-lime { color: #a3e635; }
            .okz-text-rose { color: #fb7185; }

            .okz-excel-card {
                border-radius: 14px; overflow: hidden; border: 1px solid rgba(255,255,255,0.15);
                background: #fff; color: #18181b; display: flex; flex-direction: column;
            }
            .okz-excel-card.is-fullscreen {
                position: fixed; inset: 14px; z-index: 10007; box-shadow: 0 25px 70px rgba(0,0,0,0.9);
            }
            .okz-excel-bar {
                background: #65A30D; color: #fff; padding: 8px 14px;
                display: flex; align-items: center; justify-content: space-between; gap: 8px;
            }
            .okz-excel-tag {
                background: rgba(255,255,255,0.2); padding: 2px 6px; border-radius: 4px;
                font-size: 10px; font-weight: 700; letter-spacing: 0.05em;
            }
            .okz-bulk-bar {
                background: #ecfccb; border-bottom: 1px solid #bef264; padding: 6px 12px;
                display: none; align-items: center; justify-content: space-between; font-size: 12px; color: #365314;
            }
            .okz-bulk-bar.is-visible { display: flex; }
            .okz-formula-bar {
                background: #f3f4f6; border-bottom: 1px solid #d1d5db; padding: 4px 10px;
                display: flex; align-items: center; gap: 8px; font-size: 11px;
            }
            .okz-cell-ref {
                background: #fff; border: 1px solid #d1d5db; padding: 2px 8px; border-radius: 4px;
                font-weight: 600; min-width: 48px; text-align: center;
            }
            .okz-formula-text {
                background: #fff; border: 1px solid #d1d5db; padding: 2px 8px; border-radius: 4px;
                flex: 1; font-family: monospace; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
            }
            .okz-sheet-scroll {
                height: 430px; overflow-y: auto; overflow-x: hidden; background: #fff;
            }
            .okz-excel-card.is-fullscreen .okz-sheet-scroll {
                flex: 1; height: auto;
            }
            .okz-grid {
                width: 100%; border-collapse: collapse; table-layout: fixed;
                font-size: 11px; font-variant-numeric: tabular-nums;
            }
            .okz-grid th, .okz-grid td {
                border: 1px solid #d1d5db; overflow-wrap: break-word; word-break: break-word;
            }
            .okz-col-head { background: #f3f4f6; color: #374151; font-size: 10px; text-align: center; padding: 2px; }
            .okz-row-num { background: #f3f4f6; color: #4b5563; font-size: 10px; text-align: center; width: 26px; }
            .okz-th { background: #65A30D; color: #fff; font-size: 10.5px; font-weight: 600; padding: 6px; }
            .okz-td { padding: 6px; color: #1f2937; cursor: cell; }
            .okz-row:hover { background: #f9fafb; }
            .okz-row.is-editing { background: #fef3c7; }
            .okz-row.is-checked { background: #f7fee7; }
            .okz-excel-footer {
                background: #e5e7eb; border-top: 1px solid #d1d5db; padding: 4px 12px;
                display: flex; align-items: center; justify-content: space-between; font-size: 11px;
            }
            .okz-sheet-tab {
                padding: 4px 10px; border: none; border-radius: 6px 6px 0 0; font-size: 11px;
                font-weight: 700; cursor: pointer; background: #e5e7eb; color: #4b5563;
            }
            .okz-sheet-tab.is-active { background: #fff; color: #65A30D; border-bottom: 2px solid #65A30D; }

            .okz-form-card {
                background: rgba(24, 24, 29, 0.9); border: 1px solid rgba(255, 255, 255, 0.08);
                border-radius: 16px; padding: 18px; display: flex; flex-direction: column; gap: 12px;
            }
            .okz-label { display: block; font-size: 11px; color: #a1a1aa; margin-bottom: 4px; font-weight: 500; }
            .okz-type-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; background: #09090b; padding: 4px; border-radius: 10px; }
            .okz-type-btn {
                padding: 8px; border-radius: 8px; border: 1px solid transparent; background: transparent;
                color: #a1a1aa; font-size: 13px; font-weight: 700; cursor: pointer;
            }
            .okz-type-btn.is-expense { background: rgba(244,63,94,0.18); color: #fb7185; border-color: rgba(244,63,94,0.35); }
            .okz-type-btn.is-income { background: rgba(132,204,22,0.18); color: #a3e635; border-color: rgba(132,204,22,0.35); }
            .okz-input {
                width: 100%; padding: 9px 12px; border-radius: 10px; background: #18181b;
                border: 1px solid rgba(255,255,255,0.12); color: #fff; font-size: 13px; outline: none;
            }
            .okz-input:focus { border-color: #84cc16; }
            .okz-presets { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
            .okz-preset-btn {
                font-size: 11px; padding: 5px 10px; border-radius: 8px; background: #27272a;
                border: 1px solid rgba(255,255,255,0.1); color: #d4d4d8; cursor: pointer;
            }
            .okz-preset-btn:hover { background: #3f3f46; color: #fff; }
            .okz-date-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
            .okz-mini-btn {
                padding: 2px 6px; font-size: 10px; border-radius: 4px; cursor: pointer; border: 1px solid;
            }
            .okz-edit-btn { background: #eef2ff; color: #4338ca; border-color: #c7d2fe; }
            .okz-del-btn { background: #fff1f2; color: #be123c; border-color: #fecdd3; }
            .okz-toast-container {
                position: fixed; bottom: 20px; right: 20px; z-index: 10010;
                display: flex; flex-direction: column; gap: 8px; pointer-events: none;
            }
            .okz-toast {
                background: #27272a; color: #fff; border: 1px solid rgba(255,255,255,0.15);
                padding: 10px 14px; border-radius: 10px; font-size: 12px; font-weight: 600;
                display: flex; align-items: center; gap: 8px; box-shadow: 0 10px 25px rgba(0,0,0,0.4);
                transition: opacity 0.2s;
            }
            .okz-toast-error { background: #e11d48; border-color: #fda4af; }
            .okz-toast-dot { width: 8px; height: 8px; border-radius: 50%; background: #a3e635; }
        `;
        document.head.appendChild(style);
    }

    // --- DOM生成 ---
    function buildDOM() {
        if (rootEl) return;
        const today = getTodayString();
        const [initY, initM, initD] = today.split('-');

        rootEl = document.createElement('div');
        rootEl.className = 'okz-overlay';
        rootEl.innerHTML = `
            <div class="okz-window" role="dialog" aria-modal="true" aria-label="おこづかい帳">
                <div class="okz-header">
                    <div class="okz-title-wrap">
                        <div class="okz-logo">¥</div>
                        <div>
                            <h2 class="okz-title">スマート家計簿 <span class="okz-badge">おこづかい帳</span></h2>
                            <div class="okz-sync-status" style="font-size:11px;color:#a1a1aa;">入力内容はこの端末に自動保存されます</div>
                        </div>
                    </div>
                    <div class="okz-toolbar">
                        <div class="okz-filter-box">
                            <span>対象月:</span>
                            <input type="month" class="okz-month-filter">
                            <button type="button" class="okz-btn okz-btn-lime okz-all-months-btn">全期間</button>
                        </div>
                        <button type="button" class="okz-btn okz-load-btn">読み込み</button>
                        <input type="file" class="okz-file-input" accept=".json,.csv" style="display:none;">
                        <button type="button" class="okz-btn okz-csv-btn">CSV保存</button>
                        <button type="button" class="okz-btn okz-btn-lime okz-xlsx-btn">Excel出力 (.xlsx)</button>
                        <button type="button" class="okz-btn okz-btn-close okz-close-modal-btn">✕ 閉じる</button>
                    </div>
                </div>

                <div class="okz-body">
                    <div>
                        <div class="okz-summary-grid">
                            <div class="okz-card">
                                <div class="okz-card-label">収入合計 (<span class="okz-period-label">全期間</span>)</div>
                                <div class="okz-card-val okz-text-lime okz-total-income">¥0</div>
                            </div>
                            <div class="okz-card">
                                <div class="okz-card-label">支出合計 (<span class="okz-period-label">全期間</span>)</div>
                                <div class="okz-card-val okz-text-rose okz-total-expense">¥0</div>
                            </div>
                            <div class="okz-card">
                                <div class="okz-card-label">収支差額 (<span class="okz-period-label">全期間</span>)</div>
                                <div class="okz-card-val okz-balance">¥0</div>
                            </div>
                        </div>

                        <div class="okz-excel-card">
                            <div class="okz-excel-bar">
                                <div style="display:flex;align-items:center;gap:8px;">
                                    <span class="okz-excel-tag">EXCEL PREVIEW</span>
                                    <span class="okz-filename" style="font-size:12px;font-weight:700;">おこづかい帳_全期間.xlsx</span>
                                </div>
                                <div style="display:flex;align-items:center;gap:8px;">
                                    <span class="okz-excel-note" style="font-size:11px;">※ 端末内に自動保存</span>
                                    <button type="button" class="okz-btn okz-fullscreen-btn" style="background:rgba(0,0,0,0.25);color:#fff;padding:4px 10px;">全画面表示</button>
                                </div>
                            </div>

                            <div class="okz-bulk-bar">
                                <div>選択中: <strong class="okz-sel-count">0</strong>件 | 合計: <strong class="okz-sel-sum">¥0</strong></div>
                                <button type="button" class="okz-btn okz-bulk-del-btn" style="background:#e11d48;color:#fff;border:none;">選択項目を一括削除</button>
                            </div>

                            <div class="okz-formula-bar">
                                <div class="okz-cell-ref">A1</div>
                                <span style="color:#9ca3af;font-style:italic;font-weight:700;">fx</span>
                                <div class="okz-formula-text">=SUM(E2:E2)</div>
                            </div>

                            <div class="okz-sheet-scroll okz-sheet1">
                                <table class="okz-grid">
                                    <thead>
                                        <tr>
                                            <th class="okz-row-num"><input type="checkbox" class="okz-select-all"></th>
                                            <th class="okz-col-head" style="width:32px;">A</th>
                                            <th class="okz-col-head" style="width:82px;">B</th>
                                            <th class="okz-col-head" style="width:74px;">C</th>
                                            <th class="okz-col-head">D</th>
                                            <th class="okz-col-head" style="width:72px;">E</th>
                                            <th class="okz-col-head" style="width:72px;">F</th>
                                            <th class="okz-col-head" style="width:96px;">G</th>
                                            <th class="okz-col-head" style="width:76px;">操作</th>
                                        </tr>
                                        <tr>
                                            <td class="okz-row-num">☑</td>
                                            <th class="okz-th" style="text-align:center;">No</th>
                                            <th class="okz-th" style="text-align:left;">日付</th>
                                            <th class="okz-th" style="text-align:left;">分類</th>
                                            <th class="okz-th" style="text-align:left;">店名</th>
                                            <th class="okz-th" style="text-align:right;">収入 (円)</th>
                                            <th class="okz-th" style="text-align:right;">支出 (円)</th>
                                            <th class="okz-th" style="text-align:left;">メモ</th>
                                            <th class="okz-th" style="text-align:center;">編集/削除</th>
                                        </tr>
                                    </thead>
                                    <tbody class="okz-tbody1"></tbody>
                                    <tfoot class="okz-tfoot1"></tfoot>
                                </table>
                            </div>

                            <div class="okz-sheet-scroll okz-sheet2" style="display:none;">
                                <table class="okz-grid">
                                    <thead>
                                        <tr>
                                            <th class="okz-row-num"></th>
                                            <th class="okz-col-head" style="width:80px;">A</th>
                                            <th class="okz-col-head">B</th>
                                            <th class="okz-col-head" style="width:68px;">C</th>
                                            <th class="okz-col-head" style="width:96px;">D</th>
                                            <th class="okz-col-head" style="width:72px;">E</th>
                                        </tr>
                                        <tr>
                                            <td class="okz-row-num">1</td>
                                            <th class="okz-th" style="text-align:center;">区分</th>
                                            <th class="okz-th" style="text-align:left;">店名</th>
                                            <th class="okz-th" style="text-align:right;">件数</th>
                                            <th class="okz-th" style="text-align:right;">合計金額 (円)</th>
                                            <th class="okz-th" style="text-align:right;">構成比</th>
                                        </tr>
                                    </thead>
                                    <tbody class="okz-tbody2"></tbody>
                                </table>
                            </div>

                            <div class="okz-excel-footer">
                                <div style="display:flex;gap:4px;">
                                    <button type="button" class="okz-sheet-tab is-active" data-sheet="sheet1">シート1: 収支明細</button>
                                    <button type="button" class="okz-sheet-tab" data-sheet="sheet2">シート2: 月次・店名集計</button>
                                </div>
                                <div class="okz-status-info" style="color:#4b5563;">表示件数: 0件</div>
                            </div>
                        </div>
                    </div>

                    <form class="okz-form-card">
                        <div style="display:flex;align-items:center;justify-content:space-between;">
                            <div class="okz-form-title" style="font-size:15px;font-weight:700;display:flex;align-items:center;gap:8px;">
                                <span style="width:5px;height:18px;border-radius:4px;background:#65A30D;"></span>
                                <span>収支の入力</span>
                            </div>
                            <button type="button" class="okz-btn okz-cancel-edit-btn" style="display:none;font-size:11px;">編集キャンセル</button>
                        </div>

                        <div>
                            <label class="okz-label">区分</label>
                            <div class="okz-type-grid">
                                <button type="button" class="okz-type-btn is-expense" data-type="支出">支出</button>
                                <button type="button" class="okz-type-btn" data-type="収入">収入</button>
                            </div>
                            <input type="hidden" class="okz-type-val" value="支出">
                        </div>

                        <div>
                            <label class="okz-label">分類</label>
                            <input type="text" class="okz-input okz-cat-input" value="食費" required>
                            <div class="okz-presets">
                                ${CATEGORY_PRESETS.map(c => `<button type="button" class="okz-preset-btn okz-cat-preset" data-val="${c}">${c}</button>`).join('')}
                            </div>
                        </div>

                        <div>
                            <label class="okz-label">日付</label>
                            <div class="okz-date-grid">
                                <div>
                                    <div style="font-size:10px;color:#71717a;margin-bottom:2px;">年（西暦）</div>
                                    <input type="text" class="okz-input okz-year-input" inputmode="numeric" maxlength="4" value="${initY}" required>
                                </div>
                                <div>
                                    <div style="font-size:10px;color:#71717a;margin-bottom:2px;">月日（4桁）</div>
                                    <input type="text" class="okz-input okz-md-input" inputmode="numeric" maxlength="4" value="${initM}${initD}" required>
                                </div>
                            </div>
                        </div>

                        <div>
                            <label class="okz-label">店名</label>
                            <input type="text" class="okz-input okz-store-input" value="セブンイレブン" placeholder="例: セブンイレブン" required>
                            <div class="okz-presets">
                                ${STORE_PRESETS.map(s => `<button type="button" class="okz-preset-btn okz-store-preset" data-val="${s}">${s}</button>`).join('')}
                            </div>
                        </div>

                        <div>
                            <div style="display:flex;justify-content:space-between;align-items:center;">
                                <label class="okz-label">金額 (円)</label>
                                <button type="button" class="okz-clear-amt" style="background:none;border:none;color:#71717a;font-size:11px;cursor:pointer;">クリア</button>
                            </div>
                            <input type="text" class="okz-input okz-amt-input" inputmode="numeric" placeholder="0" style="font-size:16px;font-weight:700;" required>
                        </div>

                        <div>
                            <label class="okz-label">メモ・内容</label>
                            <input type="text" class="okz-input okz-memo-input" placeholder="例: お菓子・飲み物">
                        </div>

                        <button type="submit" class="okz-btn okz-btn-lime okz-submit-btn" style="padding:11px;font-size:13px;">＋ Excelシートに追加・保存</button>

                        <div style="border-top:1px solid rgba(255,255,255,0.08);padding-top:10px;display:flex;justify-content:space-between;align-items:center;">
                            <span style="font-size:11px;color:#71717a;">データベース同期 (おこづかい帳)</span>
                            <button type="button" class="okz-btn okz-clear-all-btn" style="background:rgba(244,63,94,0.12);color:#fb7185;border-color:rgba(244,63,94,0.25);font-size:11px;">全削除</button>
                        </div>
                    </form>
                </div>
                <div class="okz-toast-container"></div>
            </div>
        `;
        document.body.appendChild(rootEl);
    }

    // --- データフィルタ＆集計 ---
    function getFilteredEntries() {
        return state.entries
            .filter(item => !state.selectedMonth || (item.date && item.date.startsWith(state.selectedMonth)))
            .sort((a, b) => a.date !== b.date ? String(a.date).localeCompare(String(b.date)) : (a.createdAt || 0) - (b.createdAt || 0));
    }

    function buildSummary(entries) {
        let totalIncome = 0;
        let totalExpense = 0;
        const map = {};

        entries.forEach(item => {
            const amt = Number(item.amount) || 0;
            const isInc = item.type === '収入';
            if (isInc) totalIncome += amt;
            else totalExpense += amt;

            const store = (item.store || '未指定').trim();
            const key = `${item.type}__${store}`;
            if (!map[key]) {
                map[key] = { type: item.type, store, count: 0, amount: 0, isIncome: isInc };
            }
            map[key].count += 1;
            map[key].amount += amt;
        });

        const rows = Object.values(map)
            .sort((a, b) => (a.isIncome !== b.isIncome ? (a.isIncome ? -1 : 1) : b.amount - a.amount))
            .map(row => {
                const base = row.isIncome ? totalIncome : totalExpense;
                const ratio = base > 0 ? ((row.amount / base) * 100).toFixed(1) + '%' : '0.0%';
                return { ...row, ratio };
            });

        return { rows, totalIncome, totalExpense, balance: totalIncome - totalExpense };
    }

    // --- 描画 ---
    function render() {
        if (!rootEl) return;
        const filtered = getFilteredEntries();
        const summary = buildSummary(filtered);
        const periodText = state.selectedMonth ? `${state.selectedMonth.replace('-', '年')}月` : '全期間';

        rootEl.querySelectorAll('.okz-period-label').forEach(el => el.textContent = periodText);
        rootEl.querySelector('.okz-filename').textContent = `おこづかい帳_${state.selectedMonth || '全期間'}.xlsx`;
        rootEl.querySelector('.okz-total-income').textContent = formatJPY(summary.totalIncome);
        rootEl.querySelector('.okz-total-expense').textContent = formatJPY(summary.totalExpense);

        const balEl = rootEl.querySelector('.okz-balance');
        balEl.textContent = (summary.balance < 0 ? '-' : '') + formatJPY(Math.abs(summary.balance));
        balEl.style.color = summary.balance > 0 ? '#a3e635' : summary.balance < 0 ? '#fb7185' : '#fff';

        const tbody1 = rootEl.querySelector('.okz-tbody1');
        const tfoot1 = rootEl.querySelector('.okz-tfoot1');
        if (filtered.length === 0) {
            tbody1.innerHTML = `<tr><td class="okz-row-num"></td><td colspan="8" style="padding:24px;text-align:center;color:#9ca3af;">データがありません。右側から入力してください。</td></tr>`;
            tfoot1.innerHTML = `<tr style="background:#f3f4f6;font-weight:700;"><td class="okz-row-num"></td><td colspan="4" style="padding:6px;text-align:right;">合計</td><td style="padding:6px;text-align:right;color:#15803d;">0</td><td style="padding:6px;text-align:right;color:#be123c;">0</td><td colspan="2"></td></tr>`;
        } else {
            tbody1.innerHTML = filtered.map((item, idx) => {
                const no = idx + 1;
                const rowNum = idx + 2;
                const isInc = item.type === '収入';
                const checked = state.selectedRowIds.has(item.id);
                const editing = state.editingId === item.id;
                return `
                    <tr class="okz-row ${editing ? 'is-editing' : checked ? 'is-checked' : ''}">
                        <td class="okz-row-num"><input type="checkbox" class="okz-row-chk" data-id="${item.id}" ${checked ? 'checked' : ''}></td>
                        <td class="okz-td okz-inspect" data-ref="A${rowNum}" data-val="${no}" style="text-align:center;color:#6b7280;">${no}</td>
                        <td class="okz-td okz-inspect" data-ref="B${rowNum}" data-val="${escapeHtml(item.date)}">${escapeHtml(item.date)}</td>
                        <td class="okz-td okz-inspect" data-ref="C${rowNum}" data-val="${escapeHtml(item.category || '食費')}">${escapeHtml(item.category || '食費')}</td>
                        <td class="okz-td okz-inspect" data-ref="D${rowNum}" data-val="${escapeHtml(item.store || '')}">${escapeHtml(item.store || '')}</td>
                        <td class="okz-td okz-inspect" data-ref="E${rowNum}" data-val="${isInc ? item.amount : ''}" style="text-align:right;font-weight:700;color:#15803d;">${isInc ? formatNumber(item.amount) : ''}</td>
                        <td class="okz-td okz-inspect" data-ref="F${rowNum}" data-val="${!isInc ? item.amount : ''}" style="text-align:right;font-weight:700;">${!isInc ? formatNumber(item.amount) : ''}</td>
                        <td class="okz-td okz-inspect" data-ref="G${rowNum}" data-val="${escapeHtml(item.memo || '')}" style="color:#4b5563;">${escapeHtml(item.memo || '')}</td>
                        <td style="padding:4px;text-align:center;background:#f9fafb;">
                            <button type="button" class="okz-mini-btn okz-edit-btn" data-id="${item.id}">編集</button>
                            <button type="button" class="okz-mini-btn okz-del-btn" data-id="${item.id}">削除</button>
                        </td>
                    </tr>
                `;
            }).join('');

            tfoot1.innerHTML = `
                <tr style="background:#f3f4f6;font-weight:700;border-top:2px solid #d1d5db;">
                    <td class="okz-row-num"></td>
                    <td colspan="4" style="padding:6px;text-align:right;color:#65A30D;">合計</td>
                    <td style="padding:6px;text-align:right;color:#166534;">${formatNumber(summary.totalIncome)}</td>
                    <td style="padding:6px;text-align:right;color:#be123c;">${formatNumber(summary.totalExpense)}</td>
                    <td colspan="2" style="padding:6px;font-size:10.5px;color:#4b5563;">差額: ${summary.balance < 0 ? '-' : ''}${formatNumber(Math.abs(summary.balance))}円</td>
                </tr>
            `;
        }

        const tbody2 = rootEl.querySelector('.okz-tbody2');
        if (summary.rows.length === 0) {
            tbody2.innerHTML = `<tr><td class="okz-row-num">2</td><td colspan="5" style="padding:24px;text-align:center;color:#9ca3af;">データがありません</td></tr>`;
        } else {
            tbody2.innerHTML = summary.rows.map((r, i) => `
                <tr class="okz-row">
                    <td class="okz-row-num">${i + 2}</td>
                    <td class="okz-td" style="text-align:center;font-weight:700;color:${r.isIncome ? '#15803d' : '#be123c'};">${escapeHtml(r.type)}</td>
                    <td class="okz-td" style="font-weight:600;">${escapeHtml(r.store)}</td>
                    <td class="okz-td" style="text-align:right;">${r.count}件</td>
                    <td class="okz-td" style="text-align:right;font-weight:700;">${formatNumber(r.amount)}</td>
                    <td class="okz-td" style="text-align:right;">${r.ratio}</td>
                </tr>
            `).join('');
        }

        const selectedVisible = filtered.filter(item => state.selectedRowIds.has(item.id));
        const selectAllChk = rootEl.querySelector('.okz-select-all');
        selectAllChk.checked = filtered.length > 0 && selectedVisible.length === filtered.length;

        const bulkBar = rootEl.querySelector('.okz-bulk-bar');
        if (selectedVisible.length > 0) {
            const sum = selectedVisible.reduce((acc, item) => acc + (Number(item.amount) || 0), 0);
            rootEl.querySelector('.okz-sel-count').textContent = String(selectedVisible.length);
            rootEl.querySelector('.okz-sel-sum').textContent = formatJPY(sum);
            bulkBar.classList.add('is-visible');
        } else {
            bulkBar.classList.remove('is-visible');
        }

        rootEl.querySelector('.okz-status-info').textContent =
            `表示件数: ${filtered.length}件 | 収入: ${formatJPY(summary.totalIncome)} | 支出: ${formatJPY(summary.totalExpense)}`;
    }

    // --- フォーム制御 ---
    function setFormType(type) {
        rootEl.querySelector('.okz-type-val').value = type;
        rootEl.querySelectorAll('.okz-type-btn').forEach(btn => {
            btn.className = 'okz-type-btn';
            if (btn.dataset.type === type) {
                btn.classList.add(type === '支出' ? 'is-expense' : 'is-income');
            }
        });
    }

    function resetForm() {
        state.editingId = '';
        setFormType('支出');
        const [y, m, d] = getTodayString().split('-');
        rootEl.querySelector('.okz-year-input').value = y;
        rootEl.querySelector('.okz-md-input').value = `${m}${d}`;
        rootEl.querySelector('.okz-cat-input').value = '食費';
        rootEl.querySelector('.okz-store-input').value = 'セブンイレブン';
        rootEl.querySelector('.okz-amt-input').value = '';
        rootEl.querySelector('.okz-memo-input').value = '';
        rootEl.querySelector('.okz-form-title span:last-child').textContent = '収支の入力';
        rootEl.querySelector('.okz-submit-btn').textContent = '＋ Excelシートに追加・保存';
        rootEl.querySelector('.okz-cancel-edit-btn').style.display = 'none';
    }

    function parseValidDate() {
        const y = rootEl.querySelector('.okz-year-input').value.trim();
        const md = rootEl.querySelector('.okz-md-input').value.trim();
        if (!/^\d{4}$/.test(y) || !/^\d{4}$/.test(md)) return '';
        const m = Number(md.slice(0, 2));
        const d = Number(md.slice(2, 4));
        const dt = new Date(Number(y), m - 1, d);
        if (m < 1 || m > 12 || d < 1 || dt.getFullYear() !== Number(y) || dt.getMonth() !== m - 1 || dt.getDate() !== d) return '';
        return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }

    // --- イベントバインド ---
    function bindEvents() {
        rootEl.querySelector('.okz-close-modal-btn').addEventListener('click', closeModal);
        rootEl.addEventListener('click', (e) => {
            if (e.target === rootEl) closeModal();
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && rootEl.classList.contains('is-open')) {
                if (state.isFullscreen) {
                    toggleFullscreen(false);
                } else {
                    closeModal();
                }
            }
        });

        rootEl.querySelector('.okz-fullscreen-btn').addEventListener('click', () => {
            toggleFullscreen(!state.isFullscreen);
        });

        const monthInput = rootEl.querySelector('.okz-month-filter');
        monthInput.addEventListener('change', (e) => {
            state.selectedMonth = e.target.value;
            render();
        });
        rootEl.querySelector('.okz-all-months-btn').addEventListener('click', () => {
            state.selectedMonth = '';
            monthInput.value = '';
            render();
        });

        rootEl.querySelectorAll('.okz-sheet-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                state.activeSheet = tab.dataset.sheet;
                rootEl.querySelectorAll('.okz-sheet-tab').forEach(t => t.classList.toggle('is-active', t === tab));
                rootEl.querySelector('.okz-sheet1').style.display = state.activeSheet === 'sheet1' ? 'block' : 'none';
                rootEl.querySelector('.okz-sheet2').style.display = state.activeSheet === 'sheet2' ? 'block' : 'none';
            });
        });

        rootEl.querySelectorAll('.okz-type-btn').forEach(btn => {
            btn.addEventListener('click', () => setFormType(btn.dataset.type));
        });

        rootEl.querySelectorAll('.okz-cat-preset').forEach(btn => {
            btn.addEventListener('click', () => {
                rootEl.querySelector('.okz-cat-input').value = btn.dataset.val;
            });
        });
        rootEl.querySelectorAll('.okz-store-preset').forEach(btn => {
            btn.addEventListener('click', () => {
                rootEl.querySelector('.okz-store-input').value = btn.dataset.val;
                const amt = rootEl.querySelector('.okz-amt-input');
                amt.focus();
                amt.select();
            });
        });

        rootEl.querySelector('.okz-clear-amt').addEventListener('click', () => {
            const amt = rootEl.querySelector('.okz-amt-input');
            amt.value = '';
            amt.focus();
        });

        rootEl.querySelector('.okz-cancel-edit-btn').addEventListener('click', () => {
            resetForm();
            render();
        });

        rootEl.querySelector('.okz-form-card').addEventListener('submit', async (e) => {
            e.preventDefault();
            const dateVal = parseValidDate();
            const typeVal = rootEl.querySelector('.okz-type-val').value;
            const catVal = rootEl.querySelector('.okz-cat-input').value.trim();
            const storeVal = rootEl.querySelector('.okz-store-input').value.trim();
            const amtVal = parseInt(rootEl.querySelector('.okz-amt-input').value.replace(/\D/g, ''), 10);
            const memoVal = rootEl.querySelector('.okz-memo-input').value.trim();

            if (!dateVal || !catVal || !storeVal || isNaN(amtVal) || amtVal <= 0) {
                showToast('日付、分類、店名、金額を正しく入力してください', 'error');
                return;
            }

            let targetEntry;
            if (state.editingId) {
                const idx = state.entries.findIndex(item => item.id === state.editingId);
                if (idx !== -1) {
                    targetEntry = { ...state.entries[idx], date: dateVal, type: typeVal, category: catVal, store: storeVal, amount: amtVal, memo: memoVal };
                    state.entries[idx] = targetEntry;
                }
                showToast('明細を更新しました');
            } else {
                targetEntry = {
                    id: `okz_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
                    date: dateVal,
                    type: typeVal,
                    category: catVal,
                    store: storeVal,
                    amount: amtVal,
                    memo: memoVal,
                    createdAt: Date.now()
                };
                state.entries.push(targetEntry);
                showToast('明細を追加しました');
            }

            if (targetEntry) {
                await persistEntry(targetEntry);
            }
            resetForm();
            render();
            rootEl.querySelector('.okz-md-input').focus();
        });

        rootEl.querySelector('.okz-tbody1').addEventListener('click', async (e) => {
            const editBtn = e.target.closest('.okz-edit-btn');
            if (editBtn) {
                const item = state.entries.find(entry => entry.id === editBtn.dataset.id);
                if (!item) return;
                state.editingId = item.id;
                setFormType(item.type);
                const [y, m, d] = String(item.date || '').split('-');
                rootEl.querySelector('.okz-year-input').value = y || '';
                rootEl.querySelector('.okz-md-input').value = (m && d) ? `${m}${d}` : '';
                rootEl.querySelector('.okz-cat-input').value = item.category || '食費';
                rootEl.querySelector('.okz-store-input').value = item.store || '';
                rootEl.querySelector('.okz-amt-input').value = item.amount;
                rootEl.querySelector('.okz-memo-input').value = item.memo || '';
                rootEl.querySelector('.okz-form-title span:last-child').textContent = '明細の編集';
                rootEl.querySelector('.okz-submit-btn').textContent = '変更をExcelに反映する';
                rootEl.querySelector('.okz-cancel-edit-btn').style.display = 'inline-block';
                render();
                return;
            }

            const delBtn = e.target.closest('.okz-del-btn');
            if (delBtn) {
                if (!confirm('この明細を削除しますか？')) return;
                const id = delBtn.dataset.id;
                state.selectedRowIds.delete(id);
                if (state.editingId === id) resetForm();
                await deleteEntryById(id);
                render();
                showToast('明細を削除しました');
                return;
            }

            const cell = e.target.closest('.okz-inspect');
            if (cell) {
                rootEl.querySelector('.okz-cell-ref').textContent = cell.dataset.ref;
                rootEl.querySelector('.okz-formula-text').textContent = cell.dataset.val;
            }
        });

        rootEl.querySelector('.okz-tbody1').addEventListener('change', (e) => {
            if (e.target.classList.contains('okz-row-chk')) {
                const id = e.target.dataset.id;
                if (e.target.checked) state.selectedRowIds.add(id);
                else state.selectedRowIds.delete(id);
                render();
            }
        });

        rootEl.querySelector('.okz-select-all').addEventListener('change', (e) => {
            const filtered = getFilteredEntries();
            if (e.target.checked) filtered.forEach(item => state.selectedRowIds.add(item.id));
            else filtered.forEach(item => state.selectedRowIds.delete(item.id));
            render();
        });

        rootEl.querySelector('.okz-bulk-del-btn').addEventListener('click', async () => {
            const count = state.selectedRowIds.size;
            if (!count || !confirm(`選択された${count}件を削除しますか？`)) return;
            const remaining = state.entries.filter(item => !state.selectedRowIds.has(item.id));
            if (state.selectedRowIds.has(state.editingId)) resetForm();
            state.selectedRowIds.clear();
            await replaceAllEntries(remaining);
            render();
            showToast('選択項目を一括削除しました');
        });

        rootEl.querySelector('.okz-clear-all-btn').addEventListener('click', async () => {
            if (!confirm('おこづかい帳のデータをすべて削除しますか？')) return;
            state.selectedRowIds.clear();
            resetForm();
            await replaceAllEntries([]);
            render();
            showToast('すべてのデータを削除しました');
        });

        rootEl.querySelector('.okz-csv-btn').addEventListener('click', exportCsv);
        rootEl.querySelector('.okz-xlsx-btn').addEventListener('click', exportExcel);

        const fileInput = rootEl.querySelector('.okz-file-input');
        rootEl.querySelector('.okz-load-btn').addEventListener('click', () => fileInput.click());
        fileInput.addEventListener('change', async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            try {
                const text = await file.text();
                let imported = [];
                if (file.name.toLowerCase().endsWith('.json')) {
                    const parsed = JSON.parse(text);
                    imported = Array.isArray(parsed) ? parsed : (parsed.entries || []);
                } else {
                    const lines = text.split(/\r?\n/).filter(Boolean).slice(1);
                    imported = lines.map(line => {
                        const cols = line.split(',').map(c => c.replace(/^"|"$/g, ''));
                        return {
                            id: `imp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
                            date: cols[1] || '',
                            category: cols[2] || '食費',
                            store: cols[3] || '',
                            type: cols[4] === '収入' ? '収入' : '支出',
                            amount: Math.abs(Number(cols[5]) || 0),
                            memo: cols[6] || '',
                            createdAt: Date.now()
                        };
                    }).filter(item => item.date && item.store && item.amount > 0);
                }
                if (!confirm(`現在のデータをファイル内の${imported.length}件で置き換えますか？`)) return;
                state.selectedRowIds.clear();
                resetForm();
                await replaceAllEntries(imported);
                render();
                showToast('データを読み込みました');
            } catch (err) {
                showToast('ファイルの読み込みに失敗しました', 'error');
            } finally {
                e.target.value = '';
            }
        });
    }

    function exportCsv() {
        const filtered = getFilteredEntries();
        if (!filtered.length) return showToast('データがありません', 'error');
        const csv = 'No,日付,分類,店名,種類,金額,メモ\n' +
            filtered.map((e, i) => `${i + 1},${e.date},${e.category || '食費'},"${e.store || ''}",${e.type},${e.amount},"${e.memo || ''}"`).join('\n');
        const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csv], { type: 'text/csv;charset=utf-8;' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `おこづかい帳_${getTimestampString()}.csv`;
        a.click();
    }

    function exportExcel() {
        const filtered = getFilteredEntries();
        if (!filtered.length) return showToast('データがありません', 'error');
        if (typeof global.XLSX === 'undefined') {
            showToast('SheetJS未読込のためCSVで保存します');
            return exportCsv();
        }
        const rows = filtered.map((item, idx) => ({
            '№': idx + 1,
            '日付': item.date,
            '分類': item.category || '食費',
            '店名': item.store || '',
            '収入（円）': item.type === '収入' ? Number(item.amount) : '',
            '支出（円）': item.type !== '収入' ? Number(item.amount) : '',
            'メモ': item.memo || ''
        }));
        const ws = global.XLSX.utils.json_to_sheet(rows);
        const wb = global.XLSX.utils.book_new();
        global.XLSX.utils.book_append_sheet(wb, ws, 'おこづかい帳');
        global.XLSX.writeFile(wb, `おこづかい帳_${getTimestampString()}.xlsx`);
    }

    function toggleFullscreen(flag) {
        state.isFullscreen = flag;
        const card = rootEl.querySelector('.okz-excel-card');
        const btn = rootEl.querySelector('.okz-fullscreen-btn');
        card.classList.toggle('is-fullscreen', flag);
        btn.textContent = flag ? '閉じる' : '全画面表示';
    }

    // --- 公開API ---
    async function init() {
        if (isInitialized) return;
        injectStyles();
        buildDOM();
        loadLocalStorage();
        bindEvents();
        render();
        isInitialized = true;
        await initFirebaseSync();
    }

    async function openModal() {
        await init();
        if (!state.useFirebase) {
            loadLocalStorage();
            render();
        }
        rootEl.classList.add('is-open');
    }

    function closeModal() {
        if (!rootEl) return;
        if (state.isFullscreen) toggleFullscreen(false);
        rootEl.classList.remove('is-open');
    }

    document.addEventListener('click', (e) => {
        if (e.target.closest('[data-open-okozukai]')) {
            openModal();
        }
    });

    // ページ読み込み時にバックグラウンドでDBリスナーを準備
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => { init(); });
    } else {
        init();
    }

    global.OkozukaiModal = {
        open: openModal,
        close: closeModal
    };
})(window);
