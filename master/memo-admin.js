/**
 * memo-admin.js
 * master.html の画面内専用スペース（#memoInlinePanel）に
 * MEMO の管理画面（あいことば変更・新規ロック・ユーザー管理）を表示するスクリプト
 */
(function () {
  "use strict";

  // localStorage の保存キー名（ここは変更しない）
  const STORAGE_KEY_URL = "memo_admin_custom_db_url_v1";
  const STORAGE_KEY_USERS_PATH = "memo_admin_users_path_v1";
  const STORAGE_KEY_PASS_PATH = "memo_admin_pass_path_v1";
  const STORAGE_KEY_LOCK_PATH = "memo_admin_lock_path_v1";

  // MEMO プロジェクトの Firebase 設定
  const MEMO_FIREBASE_CONFIG = {
    apiKey: "AIzaSyCPkZxnMh79D1OxIxYZbBbLLBi2wlyaa8Y",
    authDomain: "memo-32979.firebaseapp.com",
    databaseURL: "https://memo-32979-default-rtdb.firebaseio.com",
    projectId: "memo-32979",
    storageBucket: "memo-32979.firebasestorage.app",
    messagingSenderId: "798457900857",
    appId: "1:798457900857:web:8b5ac2812aee8c3c8402e8",
    measurementId: "G-7ZFJFTTHNW"
  };

  // MEMO 側の Realtime Database パス（必要に応じて変更）
  const MEMO_DEFAULT_PATHS = {
    usersPath: "users",
    passcodePath: "passcode",
    lockPath: "system/roomLock"
  };

  const MEMO_STATE = {
    app: null,
    auth: null,
    db: null,
    initialized: false,
    listenersAttached: false,
    connectedUrl: "",
    passcodePath: localStorage.getItem(STORAGE_KEY_PASS_PATH) || MEMO_DEFAULT_PATHS.passcodePath,
    lockPath: localStorage.getItem(STORAGE_KEY_LOCK_PATH) || MEMO_DEFAULT_PATHS.lockPath,
    usersPath: localStorage.getItem(STORAGE_KEY_USERS_PATH) || MEMO_DEFAULT_PATHS.usersPath,
    users: []
  };

  // =========================================================
  // スタイル注入
  // =========================================================
  function injectMemoAdminStyles() {
    if (document.getElementById("memo-admin-styles")) return;
    const style = document.createElement("style");
    style.id = "memo-admin-styles";
    style.textContent = `
      .inline-workspaces {
        margin: 14px 0;
      }
      .memo-adm-inline-box {
        background: rgba(19, 27, 46, 0.85);
        border: 1px solid rgba(168, 85, 247, 0.35);
        border-radius: 16px;
        overflow: hidden;
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.35);
        color: #f1f5f9;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Zen Maru Gothic", sans-serif;
        padding-bottom: 16px;
      }
      .memo-adm-inline-box[hidden] {
        display: none !important;
      }
      .memo-adm-header {
        padding: 14px 18px;
        background: rgba(26, 35, 58, 0.95);
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .memo-adm-title {
        margin: 0;
        font-size: 1.05rem;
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
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.12);
        color: #94a3b8;
        width: 30px;
        height: 30px;
        border-radius: 50%;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        transition: all 0.2s;
      }
      .memo-adm-close-btn:hover {
        background: rgba(255, 255, 255, 0.14);
        color: #ffffff;
      }
      .memo-adm-conn {
        margin: 12px 18px 0;
        padding: 8px 12px;
        border-radius: 8px;
        font-size: 0.76rem;
        background: rgba(11, 15, 25, 0.75);
        border: 1px solid rgba(255, 255, 255, 0.08);
        color: #c4b5fd;
        word-break: break-all;
      }
      .memo-adm-conn.is-connected {
        color: #6ee7b7;
        border-color: rgba(16, 185, 129, 0.35);
      }
      .memo-adm-conn.is-error {
        color: #fda4af;
        border-color: rgba(244, 63, 94, 0.4);
      }
      .memo-adm-manual-box {
        margin: 10px 18px 0;
        padding: 12px;
        border-radius: 10px;
        background: rgba(15, 23, 42, 0.75);
        border: 1px dashed rgba(168, 85, 247, 0.45);
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .memo-adm-manual-grid {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
        align-items: center;
      }
      .memo-adm-url-input {
        flex: 1;
        min-width: 220px;
        padding: 8px 12px;
        background: #292930;
        color: #ffffff;
        border: 1px solid rgba(255, 255, 255, 0.14);
        border-radius: 8px;
        font-size: 0.82rem;
        outline: none;
      }
      .memo-adm-path-input {
        width: 130px;
        padding: 8px 10px;
        background: #292930;
        color: #ffffff;
        border: 1px solid rgba(255, 255, 255, 0.14);
        border-radius: 8px;
        font-size: 0.82rem;
        outline: none;
      }
      .memo-adm-card {
        margin: 12px 18px 0;
        background: rgba(255, 255, 255, 0.03);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 10px;
        padding: 13px 15px;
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
        border: 1px solid rgba(255, 255, 255, 0.14);
        border-radius: 8px;
        outline: none;
        font-size: 0.88rem;
        width: 160px;
      }
      .memo-adm-input:focus,
      .memo-adm-url-input:focus,
      .memo-adm-path-input:focus {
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
        padding: 14px 18px 0;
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
        max-height: 240px;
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
        padding: 12px 0;
      }
    `;
    document.head.appendChild(style);
  }

  // =========================================================
  // 設定解決
  // =========================================================
  function resolveMemoConfig() {
    const savedUrl = (localStorage.getItem(STORAGE_KEY_URL) || "").trim();
    const finalUrl = savedUrl || MEMO_FIREBASE_CONFIG.databaseURL;

    return {
      config: {
        ...MEMO_FIREBASE_CONFIG,
        databaseURL: finalUrl
      },
      passcodePath:
        (localStorage.getItem(STORAGE_KEY_PASS_PATH) || "").trim() ||
        MEMO_DEFAULT_PATHS.passcodePath,
      lockPath:
        (localStorage.getItem(STORAGE_KEY_LOCK_PATH) || "").trim() ||
        MEMO_DEFAULT_PATHS.lockPath,
      usersPath:
        (localStorage.getItem(STORAGE_KEY_USERS_PATH) || "").trim() ||
        MEMO_DEFAULT_PATHS.usersPath
    };
  }

  function ensureManualUrlBox() {
    const panel = document.getElementById("memoInlinePanel");
    const statusEl = document.getElementById("memoConnectionStatus");
    if (!panel || !statusEl || document.getElementById("memoManualConfigBox")) return;

    const box = document.createElement("div");
    box.id = "memoManualConfigBox";
    box.className = "memo-adm-manual-box";
    box.innerHTML = `
      <div class="memo-adm-sub">
        接続先URLとユーザー一覧のパス（必要に応じて変更）：
      </div>
      <div class="memo-adm-manual-grid">
        <input
          type="text"
          id="memoManualDbUrlInput"
          class="memo-adm-url-input"
          placeholder="https://...firebaseio.com"
          value="${escapeHtml(localStorage.getItem(STORAGE_KEY_URL) || MEMO_FIREBASE_CONFIG.databaseURL)}"
        />
        <input
          type="text"
          id="memoManualUsersPathInput"
          class="memo-adm-path-input"
          placeholder="usersパス"
          title="ユーザー一覧のRTDBパス"
          value="${escapeHtml(MEMO_STATE.usersPath)}"
        />
        <button type="button" id="memoSaveManualUrlBtn" class="memo-adm-btn memo-adm-btn-primary">
          接続・保存
        </button>
      </div>
    `;
    statusEl.insertAdjacentElement("afterend", box);

    document.getElementById("memoSaveManualUrlBtn")?.addEventListener("click", async () => {
      const urlInput = document.getElementById("memoManualDbUrlInput");
      const usersInput = document.getElementById("memoManualUsersPathInput");
      const rawUrl = (urlInput?.value || "").trim().replace(/\/+$/, "");
      const rawUsersPath = (usersInput?.value || "").trim().replace(/^\/+/, "") || MEMO_DEFAULT_PATHS.usersPath;

      if (!rawUrl || !rawUrl.startsWith("http")) {
        notify("有効な https://...firebaseio.com のURLを入力してください");
        return;
      }

      localStorage.setItem(STORAGE_KEY_URL, rawUrl);
      localStorage.setItem(STORAGE_KEY_USERS_PATH, rawUsersPath);

      const existing = firebase.apps.find((a) => a.name === "memoAdminApp");
      if (existing) {
        try {
          await existing.delete();
        } catch (_) {}
      }
      MEMO_STATE.app = null;
      MEMO_STATE.db = null;
      MEMO_STATE.auth = null;
      MEMO_STATE.initialized = false;
      MEMO_STATE.listenersAttached = false;
      MEMO_STATE.usersPath = rawUsersPath;

      const ok = await ensureMemoFirebase();
      if (ok) {
        notify("MEMO データベースに接続しました");
      }
    });
  }

  function notify(msg) {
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

  // =========================================================
  // Firebase 接続
  // =========================================================
  async function ensureMemoFirebase() {
    ensureManualUrlBox();
    if (MEMO_STATE.initialized && MEMO_STATE.db) return true;

    const statusEl = document.getElementById("memoConnectionStatus");
    const resolved = resolveMemoConfig();
    MEMO_STATE.passcodePath = resolved.passcodePath;
    MEMO_STATE.lockPath = resolved.lockPath;
    MEMO_STATE.usersPath = resolved.usersPath;

    const cfg = resolved.config;
    if (!cfg || !cfg.databaseURL) {
      if (statusEl) {
        statusEl.textContent = "MEMO の databaseURL が設定されていません。";
        statusEl.className = "memo-adm-conn is-error";
      }
      return false;
    }

    try {
      const existingApp = firebase.apps.find((a) => a.name === "memoAdminApp");
      MEMO_STATE.app = existingApp || firebase.initializeApp(cfg, "memoAdminApp");
      MEMO_STATE.auth = MEMO_STATE.app.auth();
      MEMO_STATE.db = MEMO_STATE.app.database();

      if (MEMO_STATE.auth && !MEMO_STATE.auth.currentUser) {
        try {
          await MEMO_STATE.auth.signInAnonymously();
        } catch (authErr) {
          console.warn("[MEMO Admin] 匿名認証スキップ:", authErr.message);
        }
      }

      MEMO_STATE.initialized = true;
      MEMO_STATE.connectedUrl = cfg.databaseURL;

      if (statusEl) {
        statusEl.textContent = `接続済み: ${cfg.databaseURL}（ユーザーパス: /${MEMO_STATE.usersPath}）`;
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

    MEMO_STATE.db.ref(MEMO_STATE.passcodePath).on("value", (snap) => {
      const currentPass = snap.val();
      const input = document.getElementById("memoNewPasscodeInput");
      if (input && typeof currentPass === "string" && currentPass.length > 0) {
        input.placeholder = `現在: ${currentPass}`;
      }
    });

    MEMO_STATE.db.ref(MEMO_STATE.lockPath).on("value", (snap) => {
      const locked = Boolean(snap.val());
      const toggle = document.getElementById("memoRoomLockToggle");
      if (toggle) toggle.checked = locked;
    });

    MEMO_STATE.db.ref(MEMO_STATE.usersPath).on(
      "value",
      (snap) => {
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
      },
      (err) => {
        console.error("[MEMO Admin] ユーザー読込エラー:", err);
        const container = document.getElementById("memoAdminUsersList");
        if (container) {
          container.innerHTML = `<div class="memo-adm-empty">ユーザー情報の読み込みに失敗しました: ${escapeHtml(err.message)}</div>`;
        }
      }
    );
  }

  // =========================================================
  // 描画と操作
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
  // 画面内パネルの開閉制御
  // =========================================================
  async function openMemoAdminPanel() {
    const panel = document.getElementById("memoInlinePanel");
    if (!panel) return;
    panel.hidden = false;

    const ok = await ensureMemoFirebase();
    if (ok) {
      renderMemoUsersList();
    }
  }

  function closeMemoAdminPanel() {
    const panel = document.getElementById("memoInlinePanel");
    if (panel) panel.hidden = true;
  }

  function checkActiveProjectBadge() {
    const badge = document.getElementById("active-project-badge");
    if (!badge) return;
    const label = (badge.textContent || "").trim().toLowerCase();
    if (label.includes("memo")) {
      openMemoAdminPanel();
    } else if (label.length > 0) {
      closeMemoAdminPanel();
    }
  }

  function bindMemoAdminEvents() {
    document.getElementById("memoBtnCloseAdmin")?.addEventListener("click", closeMemoAdminPanel);
    document.getElementById("memoUpdatePasscodeBtn")?.addEventListener("click", handleUpdatePasscode);
    document.getElementById("memoRoomLockToggle")?.addEventListener("change", handleToggleRoomLock);

    const projectTabs = document.getElementById("project-tabs");
    projectTabs?.addEventListener("click", (e) => {
      const target = e.target.closest("button, [role='tab'], .tab-btn, a");
      if (!target) return;
      const combined = [
        target.textContent,
        target.id,
        target.dataset.projectId,
        target.dataset.project,
        target.dataset.id,
        target.getAttribute("aria-label"),
        target.title
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      if (combined.includes("memo")) {
        openMemoAdminPanel();
      } else {
        closeMemoAdminPanel();
      }
    });

    const badge = document.getElementById("active-project-badge");
    if (badge) {
      const observer = new MutationObserver(() => checkActiveProjectBadge());
      observer.observe(badge, { childList: true, characterData: true, subtree: true });
      checkActiveProjectBadge();
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  window.openMemoAdminModal = openMemoAdminPanel;
  window.openMemoAdminPanel = openMemoAdminPanel;

  document.addEventListener("DOMContentLoaded", () => {
    injectMemoAdminStyles();
    bindMemoAdminEvents();
  });
})();
