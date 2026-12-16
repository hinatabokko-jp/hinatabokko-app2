// ==========================================
// FamilyChat インライン管理画面の制御
// ==========================================
(function () {
  const panelEl = document.getElementById("familyChatInlinePanel");
  const closeBtn = document.getElementById("fcBtnCloseAdmin");
  const connStatusEl = document.getElementById("fcConnectionStatus");
  const roomLockToggle = document.getElementById("fcRoomLockToggle");
  const newPasscodeInput = document.getElementById("fcNewPasscodeInput");
  const updatePasscodeBtn = document.getElementById("fcUpdatePasscodeBtn");
  const userCountBadge = document.getElementById("fcUserCountBadge");
  const userListEl = document.getElementById("fcAdminUserList");

  if (!panelEl) return;

  const PROJECT_ID = "family-chat";
  const CONFIG =
    window.FAMILYCHAT_FIREBASE_CONFIG ||
    (Array.isArray(window.TARGET_PROJECTS)
      ? (window.TARGET_PROJECTS.find((p) => p.id === PROJECT_ID) || {}).config
      : null);

  let fcApp = null;
  let fcDb = null;
  let usersRef = null;
  let roomConfigRef = null;
  let passcodeRef = null;
  let isListenersAttached = false;
  let registeredUsers = [];

  function setStatus(text, isError = false) {
    if (!connStatusEl) return;
    connStatusEl.textContent = text;
    connStatusEl.style.color = isError ? "#f87171" : "";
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
    if (!CONFIG || typeof firebase === "undefined") {
      throw new Error("FamilyChat の Firebase 設定または SDK が見つかりません。");
    }
    const existing = firebase.apps.find((app) => app.name === PROJECT_ID);
    fcApp = existing || firebase.initializeApp(CONFIG, PROJECT_ID);
    fcDb = fcApp.database();
    return fcDb;
  }

  function renderUsers() {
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
            <button type="button" class="memo-adm-btn" data-action="rename" data-id="${escapeHtml(user.id)}" data-name="${escapeHtml(nickname)}">
              名前変更
            </button>
          </div>
          <div class="memo-adm-sub">UID: <code>${escapeHtml(uid)}</code></div>
          <div class="memo-adm-sub">入室時刻: ${escapeHtml(timeStr)}</div>
        </div>
        <div style="display: flex; align-items: center; gap: 12px; flex-shrink: 0;">
          <label style="display: inline-flex; align-items: center; gap: 6px; font-size: 0.85rem; cursor: pointer;">
            <span>アクセス拒否</span>
            <input type="checkbox" data-action="deny" data-id="${escapeHtml(user.id)}" ${isDenied ? "checked" : ""}>
          </label>
          <button type="button" class="memo-adm-btn" data-action="delete" data-id="${escapeHtml(user.id)}" data-name="${escapeHtml(nickname)}">
            削除
          </button>
        </div>
      `;

      const renameBtn = row.querySelector('[data-action="rename"]');
      if (renameBtn) {
        renameBtn.addEventListener("click", async () => {
          const nextName = prompt("新しい名前を入力してください:", nickname);
          if (nextName && nextName.trim() !== "" && fcDb) {
            await fcDb.ref(`users/${user.id}`).update({ nickname: nextName.trim() });
          }
        });
      }

      const denyCheckbox = row.querySelector('[data-action="deny"]');
      if (denyCheckbox) {
        denyCheckbox.addEventListener("change", async (e) => {
          if (!fcDb) return;
          await fcDb.ref(`users/${user.id}`).update({ accessDenied: !!e.target.checked });
        });
      }

      const deleteBtn = row.querySelector('[data-action="delete"]');
      if (deleteBtn) {
        deleteBtn.addEventListener("click", async () => {
          if (!fcDb) return;
          if (confirm(`ユーザー「${nickname}」を削除しますか？`)) {
            await fcDb.ref(`users/${user.id}`).remove();
          }
        });
      }

      userListEl.appendChild(row);
    });
  }

  function attachListeners() {
    if (isListenersAttached) return;
    const db = getOrInitFamilyChatDb();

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
    panelEl.hidden = false;
    setStatus("FamilyChat データベースに接続中...");
    try {
      attachListeners();
    } catch (err) {
      console.error(err);
      setStatus(err.message, true);
    }
  }

  function hidePanel() {
    panelEl.hidden = true;
  }

  if (roomLockToggle) {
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

  if (updatePasscodeBtn && newPasscodeInput) {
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

  if (closeBtn) {
    closeBtn.addEventListener("click", () => {
      hidePanel();
    });
  }

  window.addEventListener("master:projectSelected", (e) => {
    const project = e.detail && e.detail.project;
    if (project && project.id === PROJECT_ID) {
      showPanel();
    } else {
      hidePanel();
    }
  });

  window.addEventListener("master:logoutReset", () => {
    hidePanel();
    detachListeners();
  });

  window.FamilyChatAdmin = {
    open: showPanel,
    close: hidePanel,
    destroy: detachListeners
  };
})();