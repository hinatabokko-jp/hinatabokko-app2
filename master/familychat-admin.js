// ==========================================
// FamilyChat インライン管理画面の制御
// ==========================================
(function () {
  "use strict";

  const PROJECT_ID = "family-chat";

  const DEFAULT_FAMILYCHAT_CONFIG = {
    apiKey: "AIzaSyCR0rsl3c8LdY2t0F95qZXrr3fr_iMFg74",
    authDomain: "family-chat-3e0d6.firebaseapp.com",
    databaseURL: "https://family-chat-3e0d6-default-rtdb.firebaseio.com",
    projectId: "family-chat-3e0d6",
    storageBucket: "family-chat-3e0d6.firebasestorage.app",
    messagingSenderId: "929536387295",
    appId: "1:929536387295:web:84d62b03ef370f19f7a16a",
    measurementId: "G-CT2HGLK75T"
  };

  let fcApp = null;
  let fcDb = null;
  let usersRef = null;
  let roomConfigRef = null;
  let passcodeRef = null;
  let isListenersAttached = false;
  let registeredUsers = [];

  function getElements() {
    return {
      panelEl: document.getElementById("familyChatInlinePanel"),
      closeBtn: document.getElementById("fcBtnCloseAdmin"),
      connStatusEl: document.getElementById("fcConnectionStatus"),
      roomLockToggle: document.getElementById("fcRoomLockToggle"),
      newPasscodeInput: document.getElementById("fcNewPasscodeInput"),
      updatePasscodeBtn: document.getElementById("fcUpdatePasscodeBtn"),
      userCountBadge: document.getElementById("fcUserCountBadge"),
      userListEl: document.getElementById("fcAdminUserList")
    };
  }

  function resolveConfig() {
    if (window.FAMILYCHAT_FIREBASE_CONFIG) {
      return window.FAMILYCHAT_FIREBASE_CONFIG;
    }
    if (Array.isArray(window.TARGET_PROJECTS)) {
      const found = window.TARGET_PROJECTS.find(
        (p) => p && (p.id === PROJECT_ID || p.adminType === PROJECT_ID)
      );
      if (found && found.config) {
        return found.config;
      }
    }
    return DEFAULT_FAMILYCHAT_CONFIG;
  }

  function setStatus(text, isError = false) {
    const { connStatusEl } = getElements();
    if (!connStatusEl) return;
    connStatusEl.textContent = text;
    connStatusEl.style.color = isError ? "#f87171" : "#6ee7b7";
  }

  function formatDateTime(ts) {
    if (!ts) return "不明";
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return "不明";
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

  function getOrInitFamilyChatDb() {
    if (fcDb) return fcDb;
    const config = resolveConfig();
    if (!config || typeof firebase === "undefined") {
      throw new Error("FamilyChat の Firebase 設定または SDK が見つかりません。");
    }
    const existing = firebase.apps.find((app) => app.name === PROJECT_ID);
    fcApp = existing || firebase.initializeApp(config, PROJECT_ID);
    fcDb = fcApp.database();
    return fcDb;
  }

  function renderUsers() {
    const { userListEl, userCountBadge } = getElements();
    if (!userListEl) return;

    if (userCountBadge) {
      userCountBadge.textContent = `${registeredUsers.length}名`;
    }

    if (registeredUsers.length === 0) {
      userListEl.innerHTML =
        '<div class="memo-adm-sub" style="padding: 12px 0;">ユーザーデータがありません</div>';
      return;
    }

    userListEl.innerHTML = "";
    registeredUsers.forEach((user) => {
      const row = document.createElement("div");
      row.className = "memo-adm-card memo-adm-row-between";

      const nickname = user.nickname || "名無し";
      const uid = user.userId || user.id;
      const timeStr = formatDateTime(user.lastLoginAt);
      const isDenied = !!user.accessDenied;

      row.innerHTML = `
        <div style="min-width: 0; flex: 1;">
          <div class="memo-adm-label" style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
            <span>${escapeHtml(nickname)}</span>
            <button type="button" class="memo-adm-btn" data-action="rename">名前変更</button>
          </div>
          <div class="memo-adm-sub">UID: <code>${escapeHtml(uid)}</code></div>
          <div class="memo-adm-sub">入室時刻: ${escapeHtml(timeStr)}</div>
        </div>
        <div style="display: flex; align-items: center; gap: 12px; flex-shrink: 0;">
          <label style="display: inline-flex; align-items: center; gap: 6px; font-size: 0.85rem; cursor: pointer;">
            <span>アクセス拒否</span>
            <input type="checkbox" data-action="deny" ${isDenied ? "checked" : ""}>
          </label>
          <button type="button" class="memo-adm-btn" data-action="delete">削除</button>
        </div>
      `;

      const renameBtn = row.querySelector('[data-action="rename"]');
      if (renameBtn) {
        renameBtn.addEventListener("click", async () => {
          const nextName = prompt("新しい名前を入力してください:", nickname);
          if (nextName && nextName.trim() !== "") {
            try {
              const db = getOrInitFamilyChatDb();
              await db.ref(`users/${user.id}`).update({ nickname: nextName.trim() });
              setStatus("名前を更新しました");
            } catch (err) {
              setStatus(`名前変更エラー: ${err.message}`, true);
            }
          }
        });
      }

      const denyCheckbox = row.querySelector('[data-action="deny"]');
      if (denyCheckbox) {
        denyCheckbox.addEventListener("change", async (e) => {
          try {
            const db = getOrInitFamilyChatDb();
            await db.ref(`users/${user.id}`).update({ accessDenied: !!e.target.checked });
            setStatus("アクセス権限を更新しました");
          } catch (err) {
            setStatus(`権限更新エラー: ${err.message}`, true);
          }
        });
      }

      const deleteBtn = row.querySelector('[data-action="delete"]');
      if (deleteBtn) {
        deleteBtn.addEventListener("click", async () => {
          if (confirm(`ユーザー「${nickname}」を削除しますか？`)) {
            try {
              const db = getOrInitFamilyChatDb();
              await db.ref(`users/${user.id}`).remove();
              setStatus("ユーザーを削除しました");
            } catch (err) {
              setStatus(`削除エラー: ${err.message}`, true);
            }
          }
        });
      }

      userListEl.appendChild(row);
    });
  }

  function attachListeners() {
    if (isListenersAttached) return;
    const db = getOrInitFamilyChatDb();
    const { roomLockToggle } = getElements();

    usersRef = db.ref("users");
    roomConfigRef = db.ref("settings/roomConfig");
    passcodeRef = db.ref("settings/passcode");

    roomConfigRef.on(
      "value",
      (snap) => {
        const val = snap.val() || {};
        if (roomLockToggle) {
          roomLockToggle.checked = !!val.roomLocked;
        }
        setStatus("FamilyChat データベースに接続済み");
      },
      (err) => {
        console.error("FamilyChat roomConfig error:", err);
        setStatus(`接続エラー: ${err.message}`, true);
      }
    );

    usersRef.on(
      "value",
      (snap) => {
        const val = snap.val() || {};
        registeredUsers = Object.keys(val).map((key) => ({
          id: key,
          ...val[key]
        }));
        renderUsers();
        setStatus("FamilyChat データベースに接続済み");
      },
      (err) => {
        console.error("FamilyChat users error:", err);
        setStatus(`ユーザー読込エラー: ${err.message}`, true);
      }
    );

    isListenersAttached = true;
  }

  function detachListeners() {
    if (usersRef) {
      usersRef.off();
      usersRef = null;
    }
    if (roomConfigRef) {
      roomConfigRef.off();
      roomConfigRef = null;
    }
    if (passcodeRef) {
      passcodeRef.off();
      passcodeRef = null;
    }
    isListenersAttached = false;
  }

  function showPanel() {
    const { panelEl } = getElements();
    if (!panelEl) return;
    panelEl.hidden = false;
    panelEl.style.display = "flex";
    setStatus("FamilyChat データベースに接続中...");
    try {
      attachListeners();
      renderUsers();
    } catch (err) {
      console.error(err);
      setStatus(err.message, true);
    }
  }

  function hidePanel() {
    const { panelEl } = getElements();
    if (!panelEl) return;
    panelEl.hidden = true;
    panelEl.style.display = "none";
  }

  function bindControls() {
    const { closeBtn, roomLockToggle, newPasscodeInput, updatePasscodeBtn } = getElements();

    if (roomLockToggle && !roomLockToggle.dataset.fcBound) {
      roomLockToggle.dataset.fcBound = "true";
      roomLockToggle.addEventListener("change", async (e) => {
        try {
          const db = getOrInitFamilyChatDb();
          await db.ref("settings/roomConfig").set({ roomLocked: !!e.target.checked });
          setStatus("ルームロック設定を更新しました");
        } catch (err) {
          console.error(err);
          setStatus(`ルームロック更新エラー: ${err.message}`, true);
        }
      });
    }

    if (updatePasscodeBtn && newPasscodeInput && !updatePasscodeBtn.dataset.fcBound) {
      updatePasscodeBtn.dataset.fcBound = "true";
      updatePasscodeBtn.addEventListener("click", async () => {
        const nextPass = newPasscodeInput.value.trim();
        if (!nextPass) {
          alert("新しいあいことばを入力してください");
          return;
        }
        try {
          const db = getOrInitFamilyChatDb();
          await db.ref("settings/passcode").set(nextPass);
          newPasscodeInput.value = "";
          setStatus("あいことばを変更しました");
        } catch (err) {
          console.error(err);
          setStatus(`あいことば変更エラー: ${err.message}`, true);
        }
      });
    }

    if (closeBtn && !closeBtn.dataset.fcBound) {
      closeBtn.dataset.fcBound = "true";
      closeBtn.addEventListener("click", () => {
        hidePanel();
      });
    }
  }

  function isFamilyChatTarget(projectOrEl) {
    if (!projectOrEl) return false;
    const id = String(projectOrEl.id || projectOrEl.dataset?.projectId || "").toLowerCase();
    const adminType = String(projectOrEl.adminType || "").toLowerCase();
    const text = String(projectOrEl.label || projectOrEl.textContent || "").toLowerCase();
    return id === PROJECT_ID || adminType === PROJECT_ID || text.includes("family chat");
  }

  window.addEventListener("master:projectSelected", (e) => {
    bindControls();
    const project = e.detail && e.detail.project;
    if (isFamilyChatTarget(project)) {
      showPanel();
    } else {
      hidePanel();
    }
  });

  window.addEventListener("master:logoutReset", () => {
    hidePanel();
    detachListeners();
  });

  document.addEventListener("DOMContentLoaded", () => {
    bindControls();
    const projectTabs = document.getElementById("project-tabs");
    if (projectTabs) {
      projectTabs.addEventListener("click", (e) => {
        const btn = e.target.closest("button");
        if (!btn) return;
        if (isFamilyChatTarget(btn)) {
          showPanel();
        } else {
          hidePanel();
        }
      });
    }
  });

  window.FamilyChatAdmin = {
    open: showPanel,
    close: hidePanel,
    destroy: detachListeners
  };
})();
