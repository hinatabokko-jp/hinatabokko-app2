/**
 * meetingup-admin.js
 * master.html 上に MeetingUp の「管理者ダッシュボード」をインライン表示し、
 * MeetingUpApp の Realtime Database を直接操作するためのスクリプト
 */
(function () {
  "use strict";

  // MeetingUpApp の Firebase 設定（projects-config.js に定義があればそちらを優先）
  const DEFAULT_MEETINGUP_CONFIG = {
    apiKey: "AIzaSyD7zMaJys6IGRN1gV0cPEQveVO6Oq7hNlM",
    authDomain: "meetingupapp-99624.firebaseapp.com",
    databaseURL: "https://meetingupapp-99624-default-rtdb.firebaseio.com",
    projectId: "meetingupapp-99624",
    storageBucket: "meetingupapp-99624.firebasestorage.app",
    messagingSenderId: "675238703207",
    appId: "1:675238703207:web:64a2d64c1e33340e47e4c2",
    measurementId: "G-7Q2KK5ZDB1"
  };

  const MU_STATE = {
    app: null,
    auth: null,
    db: null,
    initialized: false,
    users: [],
    rooms: {},
    accessRestricted: false,
    listenersAttached: false
  };

  // =========================================================
  // スタイル定義の自動注入（MeetingUp インライン用 UI）
  // =========================================================
  function injectStyles() {
    if (document.getElementById("mu-admin-styles")) return;
    const style = document.createElement("style");
    style.id = "mu-admin-styles";
    style.textContent = `
      .mu-inline-box {
        background: rgba(30, 41, 59, 0.92);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        border: 1px solid rgba(148, 163, 184, 0.25);
        border-radius: 16px;
        width: 100%;
        padding: 20px;
        box-shadow: 0 16px 36px -12px rgba(0, 0, 0, 0.55);
        display: flex;
        flex-direction: column;
        gap: 16px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Zen Maru Gothic", sans-serif;
        color: #f8fafc;
      }
      .mu-inline-box[hidden] {
        display: none !important;
      }
      .mu-scroll-list::-webkit-scrollbar {
        display: none;
      }
      .mu-scroll-list {
        -ms-overflow-style: none;
        scrollbar-width: none;
      }
      .mu-modal-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-bottom: 1px solid #1e293b;
        padding-bottom: 12px;
      }
      .mu-modal-title {
        margin: 0;
        font-size: 1.125rem;
        font-weight: 800;
        color: #f1f5f9;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .mu-icon-amber {
        color: #fbbf24;
      }
      .mu-close-btn {
        background: transparent;
        border: none;
        color: #94a3b8;
        font-size: 1.25rem;
        cursor: pointer;
        padding: 4px 8px;
        border-radius: 8px;
        transition: color 0.15s, background 0.15s;
      }
      .mu-close-btn:hover {
        color: #f8fafc;
        background: rgba(255, 255, 255, 0.08);
      }
      .mu-conn-badge {
        font-size: 0.75rem;
        padding: 6px 10px;
        border-radius: 8px;
        background: rgba(15, 23, 42, 0.75);
        border: 1px solid #334155;
        color: #a5b4fc;
      }
      .mu-conn-badge.is-connected {
        color: #6ee7b7;
        border-color: rgba(16, 185, 129, 0.35);
      }
      .mu-conn-badge.is-error {
        color: #fca5a5;
        border-color: rgba(239, 68, 68, 0.4);
      }
      .mu-card {
        background: rgba(15, 23, 42, 0.65);
        border: 1px solid #1e293b;
        border-radius: 12px;
        padding: 14px;
      }
      .mu-toggle-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
      }
      .mu-label-main {
        display: block;
        font-weight: 700;
        font-size: 0.875rem;
        color: #e2e8f0;
      }
      .mu-label-sub {
        display: block;
        font-size: 0.75rem;
        color: #94a3b8;
        margin-top: 2px;
      }
      /* トグルスイッチ */
      .mu-switch {
        position: relative;
        display: inline-block;
        width: 44px;
        height: 24px;
        flex-shrink: 0;
        cursor: pointer;
      }
      .mu-switch input {
        opacity: 0;
        width: 0;
        height: 0;
      }
      .mu-slider {
        position: absolute;
        inset: 0;
        background-color: #334155;
        border-radius: 9999px;
        transition: 0.2s;
      }
      .mu-slider::before {
        content: "";
        position: absolute;
        height: 20px;
        width: 20px;
        left: 2px;
        top: 2px;
        background-color: #ffffff;
        border-radius: 50%;
        transition: 0.2s;
      }
      .mu-switch input:checked + .mu-slider {
        background-color: #9333ea;
      }
      .mu-switch input:checked + .mu-slider::before {
        transform: translateX(20px);
      }
      .mu-section {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .mu-section-divider {
        padding-top: 10px;
        border-top: 1px solid #1e293b;
      }
      .mu-section-title {
        margin: 0;
        font-size: 0.82rem;
        font-weight: 700;
        color: #94a3b8;
        letter-spacing: 0.05em;
      }
      .mu-scroll-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
        max-height: 220px;
        overflow-y: auto;
      }
      .mu-scroll-sm {
        max-height: 170px;
      }
      .mu-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        background: rgba(15, 23, 42, 0.72);
        border: 1px solid #1e293b;
        border-radius: 10px;
        padding: 10px;
        font-size: 0.875rem;
      }
      .mu-row-info {
        min-width: 0;
        flex: 1;
      }
      .mu-row-head {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
      }
      .mu-text-bold {
        font-weight: 700;
        color: #e2e8f0;
      }
      .mu-text-purple {
        font-weight: 700;
        color: #d8b4fe;
      }
      .mu-text-mono {
        display: block;
        font-size: 0.75rem;
        color: #64748b;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        margin-top: 2px;
        word-break: break-all;
      }
      .mu-text-msg {
        color: #e2e8f0;
        margin-top: 3px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .mu-badge-joined {
        background: rgba(168, 85, 247, 0.2);
        color: #d8b4fe;
        font-size: 0.7rem;
        padding: 2px 6px;
        border-radius: 4px;
        font-weight: 600;
      }
      .mu-btn-group {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-shrink: 0;
      }
      .mu-btn {
        border: none;
        border-radius: 6px;
        color: #ffffff;
        font-size: 0.75rem;
        font-weight: 700;
        padding: 5px 10px;
        cursor: pointer;
        transition: opacity 0.15s, background 0.15s;
      }
      .mu-btn-amber {
        background: #d97706;
      }
      .mu-btn-amber:hover {
        background: #b45309;
      }
      .mu-btn-rose {
        background: #e11d48;
      }
      .mu-btn-rose:hover {
        background: #be123c;
      }
      .mu-empty {
        text-align: center;
        color: #64748b;
        font-size: 0.85rem;
        padding: 12px 0;
      }
      .mu-toast {
        position: fixed;
        bottom: 24px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 10000;
        background: #1e293b;
        color: #f8fafc;
        border: 1px solid #a855f7;
        padding: 10px 18px;
        border-radius: 9999px;
        font-size: 0.85rem;
        font-weight: 600;
        box-shadow: 0 15px 30px rgba(0, 0, 0, 0.5);
      }
      .mu-toast[hidden] {
        display: none !important;
      }
    `;
    document.head.appendChild(style);
  }

  // =========================================================
  // MeetingUpApp 用 Firebase セカンダリアプリの初期化
  // =========================================================
  function resolveMeetingUpConfig() {
    const projectLists = [window.TARGET_PROJECTS, window.FIREBASE_PROJECTS];
    for (const list of projectLists) {
      if (Array.isArray(list)) {
        const found = list.find(
          (p) =>
            (p.id && p.id.toLowerCase().includes("meetingup")) ||
            (p.name && p.name.toLowerCase().includes("meetingup")) ||
            (p.config && p.config.projectId === "meetingupapp-99624")
        );
        if (found && found.config) return found.config;
      }
    }
    return DEFAULT_MEETINGUP_CONFIG;
  }

  async function ensureMeetingUpFirebase() {
    if (MU_STATE.initialized && MU_STATE.db) return true;

    const statusEl = document.getElementById("muConnectionStatus");
    try {
      const config = resolveMeetingUpConfig();
      const existingApp = firebase.apps.find((a) => a.name === "meetingupAdminApp");
      MU_STATE.app = existingApp || firebase.initializeApp(config, "meetingupAdminApp");
      MU_STATE.auth = MU_STATE.app.auth();
      MU_STATE.db = MU_STATE.app.database();

      // セカンダリアプリ側でも認証セッションを確保（匿名認証 or 既存ユーザー）
      if (!MU_STATE.auth.currentUser) {
        await MU_STATE.auth.signInAnonymously();
      }

      MU_STATE.initialized = true;
      if (statusEl) {
        statusEl.textContent = `接続済み: ${config.projectId} (${config.databaseURL})`;
        statusEl.className = "mu-conn-badge is-connected";
      }
      attachRealtimeListeners();
      return true;
    } catch (err) {
      console.error("[MeetingUp Admin] Firebase 接続エラー:", err);
      if (statusEl) {
        statusEl.textContent = `接続エラー: ${err.message}`;
        statusEl.className = "mu-conn-badge is-error";
      }
      return false;
    }
  }

  // =========================================================
  // Realtime Database リスナー登録（リアルタイム同期）
  // =========================================================
  function attachRealtimeListeners() {
    if (MU_STATE.listenersAttached || !MU_STATE.db) return;
    MU_STATE.listenersAttached = true;

    // 1. アクセス制限フラグ監視
    MU_STATE.db.ref("system/accessRestricted").on("value", (snapshot) => {
      MU_STATE.accessRestricted = Boolean(snapshot.val());
      const toggle = document.getElementById("muToggleAccessRestriction");
      if (toggle) toggle.checked = MU_STATE.accessRestricted;
    });

    // 2. 登録ユーザー監視
    MU_STATE.db.ref("users").on("value", (snapshot) => {
      const data = snapshot.val();
      if (data) {
        MU_STATE.users = Object.keys(data).map((uid) => ({ uid, ...data[uid] }));
      } else {
        MU_STATE.users = [];
      }
      renderAdminUsers();
    });

    // 3. ルーム一覧（および各ルーム内メッセージ）監視
    MU_STATE.db.ref("rooms").on("value", (snapshot) => {
      MU_STATE.rooms = snapshot.val() || {};
      renderAdminUsers(); // 入室中バッジ更新のため再描画
      renderAdminRooms();
      renderAdminMessages();
    });
  }

  // =========================================================
  // 描画処理：登録ユーザー管理
  // =========================================================
  function renderAdminUsers() {
    const container = document.getElementById("muAdminUserList");
    if (!container) return;
    container.innerHTML = "";

    if (MU_STATE.users.length === 0) {
      container.innerHTML = '<div class="mu-empty">登録ユーザーはいません</div>';
      return;
    }

    MU_STATE.users.forEach((u) => {
      // 全ルームから該当ユーザーが参加しているルームを検索
      const joinedRoomIds = Object.keys(MU_STATE.rooms).filter(
        (rId) => MU_STATE.rooms[rId]?.members && MU_STATE.rooms[rId].members[u.uid]
      );
      const isJoined = joinedRoomIds.length > 0;

      const row = document.createElement("div");
      row.className = "mu-row";
      row.innerHTML = `
        <div class="mu-row-info">
          <div class="mu-row-head">
            <span class="mu-text-bold">${escapeHtml(u.nickname || "名称未設定")}</span>
            ${
              isJoined
                ? `<span class="mu-badge-joined">入室中 (${joinedRoomIds.map(escapeHtml).join(", ")})</span>`
                : ""
            }
          </div>
          <span class="mu-text-mono">UID: ${escapeHtml(u.uid)}</span>
        </div>
        <div class="mu-btn-group">
          ${
            isJoined
              ? `<button type="button" class="mu-btn mu-btn-amber btn-kick-user">退室させる</button>`
              : ""
          }
          <button type="button" class="mu-btn mu-btn-rose btn-delete-user">削除</button>
        </div>
      `;

      if (isJoined) {
        row.querySelector(".btn-kick-user").addEventListener("click", () => {
          if (!confirm(`ユーザー「${u.nickname}」を参加中のルームから強制退室させますか？`)) return;
          const tasks = [];
          joinedRoomIds.forEach((rId) => {
            tasks.push(MU_STATE.db.ref(`rooms/${rId}/members/${u.uid}`).remove());
            tasks.push(MU_STATE.db.ref(`rooms/${rId}/locations/${u.uid}`).remove());
          });
          Promise.all(tasks).then(() => {
            showToast(`「${u.nickname}」を退室させました`);
          });
        });
      }

      row.querySelector(".btn-delete-user").addEventListener("click", () => {
        if (!confirm(`ユーザー「${u.nickname}」のデータを削除しますか？`)) return;
        const tasks = [MU_STATE.db.ref(`users/${u.uid}`).remove()];
        Object.keys(MU_STATE.rooms).forEach((rId) => {
          tasks.push(MU_STATE.db.ref(`rooms/${rId}/members/${u.uid}`).remove());
          tasks.push(MU_STATE.db.ref(`rooms/${rId}/locations/${u.uid}`).remove());
        });
        Promise.all(tasks).then(() => {
          showToast("ユーザーデータを削除しました");
        });
      });

      container.appendChild(row);
    });
  }

  // =========================================================
  // 描画処理：ルーム管理
  // =========================================================
  function renderAdminRooms() {
    const container = document.getElementById("muAdminRoomList");
    if (!container) return;
    container.innerHTML = "";

    const entries = Object.entries(MU_STATE.rooms);
    if (entries.length === 0) {
      container.innerHTML = '<div class="mu-empty">ルームはありません</div>';
      return;
    }

    entries.sort((a, b) => (b[1].createdAt || 0) - (a[1].createdAt || 0));

    entries.forEach(([roomId, room]) => {
      const memberCount = room.members ? Object.keys(room.members).length : 0;
      const row = document.createElement("div");
      row.className = "mu-row";
      row.innerHTML = `
        <div class="mu-row-info">
          <span class="mu-text-bold">${escapeHtml(room.name || "名称未設定")}</span>
          <span class="mu-text-mono">ID: ${escapeHtml(roomId)} / 参加: ${memberCount}/2名</span>
        </div>
        <div class="mu-btn-group">
          <button type="button" class="mu-btn mu-btn-rose btn-delete-room">削除</button>
        </div>
      `;

      row.querySelector(".btn-delete-room").addEventListener("click", () => {
        if (!confirm(`ルーム「${room.name}」（ID: ${roomId}）を削除しますか？`)) return;
        MU_STATE.db.ref(`rooms/${roomId}`).remove().then(() => {
          showToast("ルームを削除しました");
        });
      });

      container.appendChild(row);
    });
  }

  // =========================================================
  // 描画処理：メッセージ管理（全ルーム横断）
  // =========================================================
  function renderAdminMessages() {
    const container = document.getElementById("muAdminMessageList");
    if (!container) return;
    container.innerHTML = "";

    const allMessages = [];
    Object.entries(MU_STATE.rooms).forEach(([roomId, room]) => {
      if (!room.messages) return;
      Object.entries(room.messages).forEach(([msgKey, msg]) => {
        allMessages.push({
          roomId,
          roomName: room.name || roomId,
          msgKey,
          ...msg
        });
      });
    });

    if (allMessages.length === 0) {
      container.innerHTML = '<div class="mu-empty">メッセージ履歴はありません</div>';
      return;
    }

    // 新しい順に並び替え
    allMessages.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

    allMessages.forEach((item) => {
      const row = document.createElement("div");
      row.className = "mu-row";
      row.innerHTML = `
        <div class="mu-row-info">
          <div class="mu-row-head">
            <span class="mu-text-purple">${escapeHtml(item.sender || "不明")}</span>
            <span class="mu-badge-joined">${escapeHtml(item.roomName)}</span>
            <span class="mu-text-mono" style="display:inline;">${escapeHtml(item.time || "")}</span>
          </div>
          <div class="mu-text-msg" title="${escapeHtml(item.text || "")}">${escapeHtml(item.text || "")}</div>
        </div>
        <div class="mu-btn-group">
          <button type="button" class="mu-btn mu-btn-rose btn-delete-msg">削除</button>
        </div>
      `;

      row.querySelector(".btn-delete-msg").addEventListener("click", () => {
        if (!confirm("このメッセージを削除しますか？")) return;
        MU_STATE.db.ref(`rooms/${item.roomId}/messages/${item.msgKey}`).remove().then(() => {
          showToast("メッセージを削除しました");
        });
      });

      container.appendChild(row);
    });
  }

  // =========================================================
  // インラインパネル開閉 & イベントバインド
  // =========================================================
  function getInlinePanel() {
    return document.getElementById("muInlinePanel") || document.getElementById("muAdminModal");
  }

  async function openMeetingUpAdminInline() {
    const panel = getInlinePanel();
    if (!panel) return;
    panel.hidden = false;

    const ok = await ensureMeetingUpFirebase();
    if (ok) {
      renderAdminUsers();
      renderAdminRooms();
      renderAdminMessages();
    }
  }

  function closeMeetingUpAdminInline() {
    const panel = getInlinePanel();
    if (panel) panel.hidden = true;
  }

  function bindInlineEvents() {
    const closeBtn = document.getElementById("muBtnCloseAdmin");
    if (closeBtn) {
      closeBtn.addEventListener("click", closeMeetingUpAdminInline);
    }

    // アクセス制限トグル
    const toggle = document.getElementById("muToggleAccessRestriction");
    if (toggle) {
      toggle.addEventListener("change", async (e) => {
        const restricted = e.target.checked;
        const ok = await ensureMeetingUpFirebase();
        if (!ok) return;
        MU_STATE.db.ref("system/accessRestricted").set(restricted).then(() => {
          showToast(
            restricted
              ? "未認識端末からのアクセスを制限しました"
              : "アクセス制限を解除しました"
          );
        });
      });
    }

    // #project-tabs 内の「MeetingUp」ボタン押下を検知してインラインパネルを表示
    const projectTabs = document.getElementById("project-tabs");
    if (projectTabs) {
      projectTabs.addEventListener("click", (e) => {
        const btn = e.target.closest("button");
        if (!btn) return;
        const label = (btn.textContent || "").trim().toLowerCase();
        const projectId = (btn.dataset.projectId || btn.dataset.id || "").toLowerCase();
        if (label.includes("meetingup") || projectId.includes("meetingup")) {
          openMeetingUpAdminInline();
        } else {
          closeMeetingUpAdminInline();
        }
      });
    }

    // db-viewer.js のプロジェクト選択イベントと連動
    window.addEventListener("master:projectSelected", (e) => {
      const project = e.detail && e.detail.project;
      if (project && project.id === "meetingup") {
        openMeetingUpAdminInline();
      } else {
        closeMeetingUpAdminInline();
      }
    });

    window.addEventListener("master:logoutReset", () => {
      closeMeetingUpAdminInline();
    });
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  let toastTimer = null;
  function showToast(message) {
    const toast = document.getElementById("muToast");
    const msgEl = document.getElementById("muToastMessage");
    if (!toast || !msgEl) return;
    msgEl.textContent = message;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.hidden = true;
    }, 3000);
  }

  // 外部から直接呼び出せるようグローバル公開（旧関数名も互換維持）
  window.openMeetingUpAdminInline = openMeetingUpAdminInline;
  window.closeMeetingUpAdminInline = closeMeetingUpAdminInline;
  window.openMeetingUpAdminModal = openMeetingUpAdminInline;

  document.addEventListener("DOMContentLoaded", () => {
    injectStyles();
    bindInlineEvents();
  });
})();
