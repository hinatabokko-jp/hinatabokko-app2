// ==========================================
// 複数プロジェクトの切り替えと Realtime Database 閲覧
// ==========================================
(function () {
  const tabContainer = document.getElementById("project-tabs");
  const activeBadge = document.getElementById("active-project-badge");
  const pathInput = document.getElementById("db-path-input");
  const loadBtn = document.getElementById("load-db-btn");
  const statusEl = document.getElementById("db-status");
  const outputEl = document.getElementById("db-json-output");

  if (!tabContainer || !window.TARGET_PROJECTS) return;

  let currentProject = null;
  let currentRef = null;

  function getOrInitApp(project) {
    if (project.id === "master-main") {
      const adminExisting = firebase.apps.find((app) => app.name === "adminPortal");
      if (adminExisting) {
        return adminExisting;
      }
    }
    const existing = firebase.apps.find((app) => app.name === project.id);
    if (existing) {
      return existing;
    }
    return firebase.initializeApp(project.config, project.id);
  }

  function detachCurrentListener() {
    if (currentRef) {
      currentRef.off();
      currentRef = null;
    }
  }

  async function ensureProjectAuth(project, app) {
    if (project.id === "master-main") {
      return;
    }
    if (!app.auth) {
      return;
    }
    const authInstance = app.auth();
    if (!authInstance.currentUser) {
      await authInstance.signInAnonymously();
    }
  }

  async function fetchDatabaseData(project, rawPath) {
    detachCurrentListener();

    const cleanPath = (rawPath || "/").trim() || "/";
    const normalizedPath = cleanPath.startsWith("/") ? cleanPath : `/${cleanPath}`;
    pathInput.value = normalizedPath;

    statusEl.textContent = `${project.label} の ${normalizedPath} を読み込み中...`;
    outputEl.textContent = "";

    try {
      const app = getOrInitApp(project);
      await ensureProjectAuth(project, app);

      const db = app.database();
      currentRef = db.ref(normalizedPath);

      currentRef.on(
        "value",
        (snapshot) => {
          const val = snapshot.val();
          statusEl.textContent = `取得完了（${project.label} / ${normalizedPath}）`;
          outputEl.textContent =
            val === null || val === undefined
              ? "(データがありません / null)"
              : JSON.stringify(val, null, 2);
        },
        (error) => {
          console.error("DB Read Error:", error);
          statusEl.textContent = `読み込みエラー: ${error.message}`;
        }
      );
    } catch (err) {
      console.error("Init/Ref Error:", err);
      statusEl.textContent = `接続エラー: ${err.message}`;
    }
  }

  function selectProject(project) {
    currentProject = project;

    // バッジ更新（要素が存在する場合のみ更新）
    if (activeBadge) {
      activeBadge.textContent = project.label;
      if (project.color) {
        activeBadge.style.borderColor = project.color;
        activeBadge.style.color = project.color;
      }
    }

    // タブの選択状態を更新
    if (tabContainer) {
      const buttons = tabContainer.querySelectorAll("button[data-project-id]");
      buttons.forEach((btn) => {
        const isSelected = btn.dataset.projectId === project.id;
        btn.classList.toggle("is-active", isSelected);
      });
    }

    fetchDatabaseData(project, project.defaultPath || "/");
  }

  function renderTabs() {
    if (!tabContainer || !Array.isArray(window.TARGET_PROJECTS)) return;

    tabContainer.innerHTML = "";
    window.TARGET_PROJECTS.forEach((project, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "project-tab";
      btn.dataset.projectId = project.id;
      btn.textContent = project.label;
      btn.style.setProperty("--proj-color", project.color || "#38bdf8");
      btn.addEventListener("click", () => selectProject(project));
      tabContainer.appendChild(btn);

      if (index === 0) {
        selectProject(project);
      }
    });
  }

  loadBtn.addEventListener("click", () => {
    if (!currentProject) return;
    fetchDatabaseData(currentProject, pathInput.value);
  });

  pathInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && currentProject) {
      fetchDatabaseData(currentProject, pathInput.value);
    }
  });

  // ログイン画面が開いている間は監視を止めておきたい場合は、
  // ログアウトボタン押下時にリスナーを解除できるように公開
  window.MasterDbViewer = {
    initOnce: function () {
      if (!tabContainer.dataset.initialized) {
        tabContainer.dataset.initialized = "true";
        renderTabs();
      } else if (currentProject) {
        fetchDatabaseData(currentProject, pathInput.value);
      }
    },
    resetOnLogout: function () {
      detachCurrentListener();
      outputEl.textContent = "";
      statusEl.textContent = "";
    }
  };
})();
