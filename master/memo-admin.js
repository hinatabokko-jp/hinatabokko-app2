```javascript
/**
 * memo-admin.js
 * master.html 上に MEMO の「管理画面」モーダルを再現し、
 * MEMO の Realtime Database（あいことば・ルームロック・ユーザー管理）を操作するスクリプト
 */
(function () {
  "use strict";

  // フォールバック用設定（projects-config.js に MEMO プロジェクトがあればそちらを優先）
  const DEFAULT_MEMO_CONFIG = {
    apiKey: "",
    authDomain: "",
    databaseURL: "",
    projectId: "",
    storageBucket: "",
    messagingSenderId: "",
    appId: "",
    measurementId: ""
  };

  const MEMO_STATE = {
    app: null,
    auth: null,
    db: null,
    initialized: false,
    listenersAttached: false,
    passcodePath: "passcode",
    lockPath: "system/roomLock",
    usersPath: "users",
    users: []
  };

  // =========================================================
  // スタイル注入（MEMO のダークグラス調モーダル）
  // =========================================================
  function injectMemoAdminStyles() {
    if (document.getElementById("memo-admin-styles")) return;
    const style = document.createElement("style");
    style.id = "memo-admin-styles";
    style.textContent = `
      .memo-adm-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(0, 0, 0, 0.78);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        z-index: 9999;
        padding: 16px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Zen Maru Gothic", sans-serif;
        color: #f1f5f9;
      }
      .memo-adm-backdrop[hidden] {
        display: none !important;
      }
      .memo-adm-panel {
        background: #131b2e;
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 20px;
        width: 100%;
        max-width: 560px;
        max-height: 88vh;
        overflow-y: auto;
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.65), 0 0 24px rgba(168, 85, 247, 0.12);
        display: flex;
        flex-direction: column;
      }
      .memo-adm-header {
        padding: 16px 20px;
        background: #1a233a;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .memo-adm-title {
        margin: 0;
        font-size: 1.08rem;
        font-weight: 700;
        background: linear-gradient(135deg, #a855f7 0%, #ec4899 50%, #3b82f6 100%);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .memo-adm-icon {
        -webkit-text-fill-color: #c084fc;
      }
      .memo-adm-close-btn {
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.1);
        color: #94a3b8;
        width: 32px;
        height: 32px;
        border-radius: 50%;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        transition: all 0.2s;
      }
      .memo-adm-close-btn:hover {
        background: rgba(255, 255, 255, 0.12);
        color: #ffffff;
      }
      .memo-adm-conn {
        margin: 14px 20px 0;
        padding: 7px 12px;
        border-radius: 8px;
        font-size: 0.75rem;
        background: rgba(11, 15, 25, 0.75);
        border: 1px solid rgba(255, 255, 255, 0.08);
        color: #c4b5fd;
      }
      .memo-adm-conn.is-connected {
        color: #6ee7b7;
        border-color: rgba(16, 185, 129, 0.35);
      }
      .memo-adm-conn.is-error {
        color: #fda4af;
        border-color: rgba(244, 63, 94, 0.4);
      }
      .memo-adm-card {
        margin: 14px 20px 0;
        background: rgba(255, 255, 255, 0.03);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 10px;
        padding: 14px 16px;
      }
      .memo-adm-row-between {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
      }
      .memo-adm-label {
        font-weight: 700;
        font-size: 0.92rem;
        color: #f1f5f9;
      }
      .memo-adm-sub {
        font-size: 0.75rem;
        color: #94a3b8;
        margin-top: 2px;
      }
      .memo-adm-pass-group {
        display: flex;
        gap: 8px;
        align-items: center;
      }
      .memo-adm-input {
        padding: 8px 12px;
        background: #292930;
        color: #ffffff;
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 8px;
        outline: none;
        font-size: 0.88rem;
        width: 148px;
      }
      .memo-adm-input:focus {
        border-color: #a855f7;
      }
      .memo-adm-switch {
        position: relative;
        display: inline-flex;
        align-items: center;
        cursor: pointer;
        flex-shrink: 0;
      }
      .memo-adm-switch input {
        position: absolute;
        opacity: 0;
        width: 0;
        height: 0;
      }
      .memo-adm-slider {
        width: 42px;
        height: 22px;
        background: #292930;
        border-radius: 999px;
        position: relative;
        transition: background-color 0.2s;
      }
      .memo-adm-slider::after {
        content: "";
        position: absolute;
        top: 2px;
        left: 2px;
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: #ffffff;
        transition: transform 0.2s;
      }
      .memo-adm-switch input:checked + .memo-adm-slider {
        background: #9333ea;
      }
      .memo-adm-switch input:checked + .memo-adm-slider::after {
        transform: translateX(20px);
      }
      .memo-adm-section {
        padding: 16px 20px 4px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .memo-adm-section-title {
        font-size: 0.8rem;
        font-weight: 700;
        color: #94a3b8;
        letter-spacing: 0.05em;
      }
      .memo-adm-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
        max-height: 220px;
        overflow-y: auto;
      }
      .memo-adm-user-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        padding: 10px 12px;
        background: rgba(255, 255, 255, 0.03);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 10px;
        font-size: 0.85rem;
      }
      .memo-adm-user-meta {
        min-width: 0;
        flex: 1;
      }
      .memo-adm-user-name {
        font-weight: 700;
        color: #f1f5f9;
        display: block;
      }
      .memo-adm-user-sub {
        font-size: 0.72rem;
        color: #94a3b8;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        word-break: break-all;
      }
      .memo-adm-btn {
        border: none;
        border-radius: 8px;
        font-size: 0.8rem;
        font-weight: 700;
        padding: 8px 14px;
        cursor: pointer;
        transition: all 0.2s;
      }
      .memo-adm-btn-primary {
        background: linear-gradient(135deg, #a855f7 0%, #ec4899 50%, #3b82f6 100%);
        color: #ffffff;
        height: 36px;
        display: inline-flex;
        align-items: center;
      }
      .memo-adm-btn-secondary {
        background: rgba(255, 255, 255, 0.06);
        color: #f1f5f9;
        border: 1px solid rgba(255, 255, 255, 0.1);
      }
      .memo-adm-btn-secondary:hover {
        background: rgba(255, 255, 255, 0.12);
      }
      .memo-adm-btn-danger {
        background: rgba(244, 63, 94, 0.18);
        color: #fda4af;
        border: 1px solid rgba(244, 63, 94, 0.35);
        padding: 5px 10px;
        font-size: 0.75rem;
      }
      .memo-adm-btn-danger:hover {
        background: rgba(244, 63, 94, 0.3);
      }
      .memo-adm-empty {
        text-align: center;
        color: #64748b;
        font-size: 0.85rem;
        padding: 14px 0;
      }
      .memo-adm-footer {
        padding: 14px 20px;
        margin-top: 12px;
        border-top: 1px solid rgba(255, 255, 255, 0.08);
        display: flex;
        justify-content: flex-end;
      }
    `;
    document.head.appendChild(style);
  }

  // =========================================================
  // MEMO プロジェクト設定の解決と Firebase 接続
  // =========================================================
  function resolveMemoProjectConfig() {
    if (Array.isArray(window.FIREBASE_PROJECTS)) {
      const found = window.FIREBASE_PROJECTS.find((p) => {
        const idStr = String(p.id || "").toLowerCase();
        const nameStr = String(p.name || "").toLowerCase();
        return idStr === "memo" || idStr.includes("memo") || nameStr === "memo";
      });
      if (found && found.config) {
        return {
          config: found.config,
          passcodePath: found.passcodePath || "passcode",
          lockPath: found.lockPath || "system/roomLock",
          usersPath: found.usersPath || "users"
        };
      }
    }
    return {
      config: DEFAULT_MEMO_CONFIG,
      passcodePath: "passcode",
      lockPath: "system/roomLock",
      usersPath: "users"
    };
  }

  function notify(msg) {
    if (typeof window.showMuToast === "function") {
      window.showMuToast(msg);
      return;
    }
    const toast = document.getElementById("muToast");
    const msgEl = document.getElementById("muToastMessage");
    if (toast && msgEl) {
      msgEl.textContent = msg;
      toast.hidden = false;
      clearTimeout(window.__memoToastTimer);
      window.__memoToastTimer = setTimeout(() => {
        toast.hidden = true;
      }, 3000);
    } else {
      alert(msg);
    }
  }

  async function ensureMemoFirebase() {
    if (MEMO_STATE.initialized && MEMO_STATE.db) return true;

    const statusEl = document.getElementById("memoConnectionStatus");
    const resolved = resolveMemoProjectConfig();
    MEMO_STATE.passcodePath = resolved.passcodePath;
    MEMO_STATE.lockPath = resolved.lockPath;
    MEMO_STATE.usersPath = resolved.usersPath;

    const cfg = resolved.config;
    if (!cfg || !cfg.databaseURL) {
      if (statusEl) {
        statusEl.textContent =
          "MEMO の databaseURL が未設定です（projects-config.js または memo-admin.js の設定を確認してください）";
        statusEl.className = "memo-adm-conn is-error";
      }
      return false;
    }

    try {
      const existingApp = firebase.apps.find((a) => a.name === "memoAdminApp");
      MEMO_STATE.app = existingApp || firebase.initializeApp(cfg, "memoAdminApp");
      MEMO_STATE.auth = MEMO_STATE.app.auth();
      MEMO_STATE.db = MEMO_STATE.app.database();

      if (!MEMO_STATE.auth.currentUser) {
        await MEMO_STATE.auth.signInAnonymously();
      }

      MEMO_STATE.initialized = true;
      if (statusEl) {
        statusEl.textContent = `接続済み: ${cfg.projectId || cfg.databaseURL}`;
        statusEl.className = "memo-adm-conn is-connected";
      }
      attachMemoListeners();
      return true;
    } catch (err) {
      console.error("[MEMO Admin] Firebase 接続エラー:", err);
      if (statusEl) {
        statusEl.textContent = `接続エラー: ${err.message}`;
        statusEl.className = "memo-adm-conn is-error";
      }
      return false;
    }
  }

  // =========================================================
  // Realtime Database 監視
  // =========================================================
  function attachMemoListeners() {
    if (MEMO_STATE.listenersAttached || !MEMO_STATE.db) return;
    MEMO_STATE.listenersAttached = true;

    // 現在のあいことば（入力欄のプレースホルダー等に反映）
    MEMO_STATE.db.ref(MEMO_STATE.passcodePath).on("value", (snap) => {
      const currentPass = snap.val();
      const input = document.getElementById("memoNewPasscodeInput");
      if (input && typeof currentPass === "string" && currentPass.length > 0) {
        input.placeholder = `現在: ${currentPass}`;
      }
    });

    // 新規ロック（ルームロック）状態監視
    MEMO_STATE.db.ref(MEMO_STATE.lockPath).on("value", (snap) => {
      const locked = Boolean(snap.val());
      const toggle = document.getElementById("memoRoomLockToggle");
      if (toggle) toggle.checked = locked;
    });

    // ユーザー一覧監視
    MEMO_STATE.db.ref(MEMO_STATE.usersPath).on("value", (snap) => {
      const raw = snap.val();
      if (!raw || typeof raw !== "object") {
        MEMO_STATE.users = [];
      } else {
        MEMO_STATE.users = Object.entries(raw).map(([key, val]) => {
          if (typeof val === "object" && val !== null) {
            return { id: key, ...val };
          }
          return { id: key, name: String(val) };
        });
      }
      renderMemoUsersList();
    });
  }

  // =========================================================
  // 描画と操作（あいことば変更・ルームロック・ユーザー削除）
  // =========================================================
  function renderMemoUsersList() {
    const container = document.getElementById("memoAdminUsersList");
    if (!container) return;
    container.innerHTML = "";

    if (!MEMO_STATE.users.length) {
      container.innerHTML = '<div class="memo-adm-empty">登録ユーザーはありません</div>';
      return;
    }

    MEMO_STATE.users.forEach((u) => {
      const displayName = u.nickname || u.name || u.email || u.id;
      const detailText = u.uid ? `UID: ${u.uid}` : `ID: ${u.id}`;
      const row = document.createElement("div");
      row.className = "memo-adm-user-row";
      row.innerHTML = `
        <div class="memo-adm-user-meta">
          <span class="memo-adm-user-name">${escapeHtml(displayName)}</span>
          <span class="memo-adm-user-sub">${escapeHtml(detailText)}</span>
        </div>
        <button type="button" class="memo-adm-btn memo-adm-btn-danger btn-del-memo-user">削除</button>
      `;

      row.querySelector(".btn-del-memo-user").addEventListener("click", async () => {
        if (!confirm(`ユーザー「${displayName}」を削除しますか？`)) return;
        const ok = await ensureMemoFirebase();
        if (!ok) return;
        MEMO_STATE.db
          .ref(`${MEMO_STATE.usersPath}/${u.id}`)
          .remove()
          .then(() => notify("ユーザーを削除しました"))
          .catch((err) => notify(`削除に失敗しました: ${err.message}`));
      });

      container.appendChild(row);
    });
  }

  async function handleUpdatePasscode() {
    const input = document.getElementById("memoNewPasscodeInput");
    if (!input) return;
    const nextPass = input.value.trim();
    if (!nextPass) {
      notify("新しいあいことばを入力してください");
      return;
    }

    const ok = await ensureMemoFirebase();
    if (!ok) return;

    MEMO_STATE.db
      .ref(MEMO_STATE.passcodePath)
      .set(nextPass)
      .then(() => {
        input.value = "";
        input.placeholder = `現在: ${nextPass}`;
        notify("あいことばを変更しました");
      })
      .catch((err) => notify(`変更に失敗しました: ${err.message}`));
  }

  async function handleToggleRoomLock(e) {
    const locked = Boolean(e.target.checked);
    const ok = await ensureMemoFirebase();
    if (!ok) return;

    MEMO_STATE.db
      .ref(MEMO_STATE.lockPath)
      .set(locked)
      .then(() => {
        notify(locked ? "新規ロック（ルームロック）を有効にしました" : "新規ロックを解除しました");
      })
      .catch((err) => notify(`更新に失敗しました: ${err.message}`));
  }

  // =========================================================
  // モーダル開閉と「MEMO」ボタン検知
  // =========================================================
  async function openMemoAdminModal() {
    const modal = document.getElementById("memoAdminModal");
    if (!modal) return;
    modal.hidden = false;

    const ok = await ensureMemoFirebase();
    if (ok) {
      renderMemoUsersList();
    }
  }

  function closeMemoAdminModal() {
    const modal = document.getElementById("memoAdminModal");
    if (modal) modal.hidden = true;
  }

  function bindMemoAdminEvents() {
    document.getElementById("memoBtnCloseAdmin")?.addEventListener("click", closeMemoAdminModal);
    document.getElementById("memoBtnCloseAdminFooter")?.addEventListener("click", closeMemoAdminModal);

    const modal = document.getElementById("memoAdminModal");
    modal?.addEventListener("click", (e) => {
      if (e.target === modal) closeMemoAdminModal();
    });

    document.getElementById("memoUpdatePasscodeBtn")?.addEventListener("click", handleUpdatePasscode);
    document.getElementById("memoRoomLockToggle")?.addEventListener("change", handleToggleRoomLock);

    // #project-tabs 内の「MEMO」ボタン押下を検知
    const projectTabs = document.getElementById("project-tabs");
    projectTabs?.addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      const rawText = (btn.textContent || "").trim();
      const lowerText = rawText.toLowerCase();
      const dataId = String(btn.dataset.projectId || btn.dataset.id || "").toLowerCase();

      // 「MeetingUp」等と誤爆しないよう、完全一致または "memo" ワードとして一致させる
      const isMemoButton =
        rawText === "MEMO" ||
        lowerText === "memo" ||
        dataId === "memo" ||
        /\bmemo\b/.test(lowerText);

      if (isMemoButton) {
        openMemoAdminModal();
      }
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

  window.openMemoAdminModal = openMemoAdminModal;

  document.addEventListener("DOMContentLoaded", () => {
    injectMemoAdminStyles();
    bindMemoAdminEvents();
  });
})();