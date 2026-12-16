/**
 * memo-admin.js
 * master.html の画面内専用スペース（#memoInlinePanel）に
 * MEMO の管理画面（あいことば変更・新規ロック・ユーザー管理）を表示するスクリプト
 */
(function () {
  "use strict";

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
  // スタイル注入（画面内カード表示用）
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
        padding: 7px 12px;
        border-radius: 8px;
        font-size: 0.76rem;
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
  // MEMO プロジェクト設定の解決（配列・オブジェクト両対応）
  // =========================================================
  function resolveMemoProjectConfig() {
    const rawProjects = window.FIREBASE_PROJECTS || window.PROJECTS_CONFIG || window.projects;
    const list = Array.isArray(rawProjects)
      ? rawProjects
      : rawProjects && typeof rawProjects === "object"
        ? Object.entries(rawProjects).map(([k, v]) => ({ id: k, ...v }))
        : [];

    const found = list.find((p) => {
      const idStr = String(p.id || p.key || "").toLowerCase();
      const nameStr = String(p.name || p.title || p.label || "").toLowerCase();
      return idStr.includes("memo") || nameStr.includes("memo");
    });

    if (found) {
      const cfg = found.config || found.firebaseConfig || found;
      return {
        config: cfg,
        passcodePath: found.passcodePath || "passcode",
        lockPath: found.lockPath || "system/roomLock",
        usersPath: found.usersPath || "users"
      };
    }

    return {
      config: DEFAULT_MEMO_CONFIG,
      passcodePath: "passcode",
      lockPath: "system/roomLock",
      usersPath: "users"
    };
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
          "MEMO の databaseURL が見つかりません（projects-config.js または memo-admin.js の DEFAULT_MEMO_CONFIG を確認してください）";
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

    // #project-tabs 内のクリック検知（文字・dataset・属性すべて判定）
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

    // ヘッダーの選択中プロジェクトバッジの変化も監視して連動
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
