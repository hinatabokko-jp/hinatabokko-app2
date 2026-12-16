(function () {
  const APP_NAME = "familyChat2AdminApp";
  const PANEL_ID = "familyChat2InlinePanel";

  let fc2App = null;
  let fc2Db = null;
  let listenersAttached = false;
  let registeredUsers = [];

  const el = (id) => document.getElementById(id);

  function showToast(message) {
    const toast = el("muToast");
    const msgEl = el("muToastMessage");
    if (!toast || !msgEl) return;
    msgEl.textContent = message;
    toast.hidden = false;
    clearTimeout(window.__fc2ToastTimer);
    window.__fc2ToastTimer = setTimeout(() => {
      toast.hidden = true;
    }, 2800);
  }

  function setStatus(text, isError = false) {
    const statusEl = el("fc2ConnectionStatus");
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.style.color = isError ? "#fda4af" : "";
  }

  function initFc2Database() {
    if (fc2Db) return fc2Db;

    const config = window.FAMILYCHAT2_FIREBASE_CONFIG;
    if (!config || typeof firebase === "undefined") {
      setStatus("Firebase 設定または SDK が読み込まれていません", true);
      return null;
    }

    const existing = firebase.apps.find((a) => a.name === APP_NAME);
    fc2App = existing || firebase.initializeApp(config, APP_NAME);
    fc2Db = fc2App.database();
    return fc2Db;
  }

  function formatTimestamp(ts) {
    if (!ts) return "-";
    const d = new Date(Number(ts));
    if (Number.isNaN(d.getTime())) return "-";
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function renderUserList() {
    const listEl = el("fc2AdminUserList");
    const badgeEl = el("fc2UserCountBadge");
    if (!listEl) return;

    if (badgeEl) {
      badgeEl.textContent = `${registeredUsers.length}名`;
    }

    if (registeredUsers.length === 0) {
      listEl.innerHTML = '<div style="text-align:center; padding:12px; opacity:0.7;">登録ユーザーデータはありません</div>';
      return;
    }

    const now = Date.now();
    listEl.innerHTML = "";

    registeredUsers.forEach((user) => {
      const lastActivity = Math.max(Number(user.lastLoginAt || 0), Number(user.lastAdminOpenAt || 0));
      const isActiveRecently = lastActivity > 0 && now - lastActivity < 180000;
      const isDenied = Boolean(user.accessDenied);
      const uidText = user.userId || user.id;
      const nickname = user.nickname || "不明なユーザー";
      const role = user.selectedRole || "";

      const row = document.createElement("div");
      row.className = "user-list-item";
      row.innerHTML = `
        <div>
          <div style="font-weight:600; font-size:0.9rem; display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <span>${escapeHtml(nickname)}</span>
            ${role ? `<span style="font-size:0.75rem; opacity:0.75;">(${escapeHtml(role)})</span>` : ""}
            ${isActiveRecently ? '<span style="font-size:0.7rem; padding:2px 8px; border-radius:999px; background:rgba(16,185,129,0.2); color:#34d399;">最近アクセス</span>' : ""}
          </div>
          <div style="font-size:0.75rem; opacity:0.75; margin-top:2px; font-family:monospace;">UID: ${escapeHtml(uidText)}</div>
          <div style="font-size:0.7rem; opacity:0.65; margin-top:2px;">最終ログイン: ${formatTimestamp(user.lastLoginAt)}</div>
        </div>
        <div style="display:flex; align-items:center; gap:12px;">
          <label class="memo-adm-switch" title="アクセス拒否">
            <input type="checkbox" class="fc2-deny-toggle" data-uid="${escapeHtml(user.id)}" ${isDenied ? "checked" : ""}>
            <span class="memo-adm-slider"></span>
          </label>
          <button type="button" class="memo-adm-btn fc2-del-user-btn" data-uid="${escapeHtml(user.id)}" data-name="${escapeHtml(nickname)}">
            削除
          </button>
        </div>
      `;

      const denyToggle = row.querySelector(".fc2-deny-toggle");
      denyToggle.addEventListener("change", async (e) => {
        const db = initFc2Database();
        if (!db) return;
        try {
          await db.ref(`users/${user.id}`).update({ accessDenied: e.target.checked });
          showToast(e.target.checked ? `${nickname} のアクセスを制限しました` : `${nickname} のアクセス制限を解除しました`);
        } catch (err) {
          console.error(err);
          e.target.checked = !e.target.checked;
          showToast("アクセス制限の更新に失敗しました");
        }
      });

      const delBtn = row.querySelector(".fc2-del-user-btn");
      delBtn.addEventListener("click", async () => {
        if (!confirm(`「${nickname}」のユーザーデータを削除しますか？`)) return;
        const db = initFc2Database();
        if (!db) return;
        try {
          await db.ref(`users/${user.id}`).remove();
          showToast(`「${nickname}」を削除しました`);
        } catch (err) {
          console.error(err);
          showToast("ユーザー削除に失敗しました");
        }
      });

      listEl.appendChild(row);
    });
  }

  function attachRealtimeListeners() {
    if (listenersAttached) return;
    const db = initFc2Database();
    if (!db) return;
    listenersAttached = true;

    const connectedRef = db.ref(".info/connected");
    connectedRef.on("value", (snap) => {
      if (snap.val() === true) {
        setStatus("FamilyChat2 データベースに接続済み");
      } else {
        setStatus("FamilyChat2 データベースとの接続を確認中...", true);
      }
    });

    // ルームロック状態（settings/roomConfig.roomLocked）の監視
    db.ref("settings/roomConfig").on("value", (snap) => {
      const cfg = snap.val() || {};
      const toggle = el("fc2RoomLockToggle");
      if (toggle) toggle.checked = Boolean(cfg.roomLocked);
    });

    // 現在のあいことば（settings/passcode）の取得（プレースホルダー反映用）
    db.ref("settings/passcode").on("value", (snap) => {
      const passInput = el("fc2NewPasscodeInput");
      if (passInput && snap.exists()) {
        passInput.placeholder = `現在のあいことば: ${snap.val()}`;
      }
    });

    // ユーザー一覧（users）の監視
    db.ref("users").on("value", (snap) => {
      const val = snap.val() || {};
      registeredUsers = Object.keys(val).map((key) => ({ id: key, ...val[key] }));
      renderUserList();
    });
  }

  function openPanel() {
    document.querySelectorAll(".inline-workspace-panel").forEach((panel) => {
      panel.hidden = panel.id !== PANEL_ID;
    });
    const panel = el(PANEL_ID);
    if (panel) panel.hidden = false;

    initFc2Database();
    attachRealtimeListeners();
  }

  function closePanel() {
    const panel = el(PANEL_ID);
    if (panel) panel.hidden = true;
  }

  function bindUiEvents() {
    const closeBtn = el("fc2BtnCloseAdmin");
    if (closeBtn) {
      closeBtn.addEventListener("click", closePanel);
    }

    const roomLockToggle = el("fc2RoomLockToggle");
    if (roomLockToggle) {
      roomLockToggle.addEventListener("change", async (e) => {
        const db = initFc2Database();
        if (!db) return;
        const nextLocked = e.target.checked;
        try {
          await db.ref("settings/roomConfig").update({ roomLocked: nextLocked });
          showToast(nextLocked ? "新規入室を制限（ルームロックON）しました" : "新規入室の制限を解除（ルームロックOFF）しました");
        } catch (err) {
          console.error(err);
          e.target.checked = !nextLocked;
          showToast("ルームロック設定の保存に失敗しました");
        }
      });
    }

    const updatePassBtn = el("fc2UpdatePasscodeBtn");
    const passInput = el("fc2NewPasscodeInput");
    if (updatePassBtn && passInput) {
      updatePassBtn.addEventListener("click", async () => {
        const newPass = passInput.value.trim();
        if (!newPass) {
          showToast("新しいあいことばを入力してください");
          passInput.focus();
          return;
        }
        const db = initFc2Database();
        if (!db) return;
        try {
          await db.ref("settings/passcode").set(newPass);
          passInput.value = "";
          showToast("あいことばを変更しました");
        } catch (err) {
          console.error(err);
          showToast("あいことばの変更に失敗しました");
        }
      });
    }

    // #project-tabs 内の FamilyChat2 / FamilyChat ボタンを検知して表示
    document.addEventListener("click", (e) => {
      const targetBtn = e.target.closest("#project-tabs button, #project-tabs [role='tab'], [data-project]");
      if (!targetBtn) return;

      const projectAttr = (targetBtn.getAttribute("data-project") || "").toLowerCase();
      const labelText = (targetBtn.textContent || "").toLowerCase();

      if (
        projectAttr.includes("familychat2") ||
        projectAttr.includes("family-chat-2") ||
        labelText.includes("familychat2") ||
        labelText.includes("family chat 2")
      ) {
        openPanel();
      } else if (targetBtn.closest("#project-tabs")) {
        closePanel();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", bindUiEvents);
})();