// ==========================================
// 複数プロジェクトの切り替えと Firebase 接続準備
// ==========================================
(function () {
  const tabContainer = document.getElementById("project-tabs");
  const activeBadge = document.getElementById("active-project-badge");

  if (!tabContainer || !window.TARGET_PROJECTS) return;

  let currentProject = null;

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
    if (!project.config) {
      return null;
    }
    return firebase.initializeApp(project.config, project.id);
  }

  async function ensureProjectAuth(project, app) {
    if (!app || project.id === "master-main") {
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

  async function prepareProjectConnection(project) {
    try {
      const app = getOrInitApp(project);
      await ensureProjectAuth(project, app);

      window.dispatchEvent(
        new CustomEvent("master:projectSelected", {
          detail: {
            project: project,
            app: app,
            db: app && app.database ? app.database() : null
          }
        })
      );
    } catch (err) {
      console.error("Project Connection Error:", err);
      window.dispatchEvent(
        new CustomEvent("master:projectConnectionError", {
          detail: {
            project: project,
            error: err
          }
        })
      );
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

    prepareProjectConnection(project);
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

  window.MasterDbViewer = {
    initOnce: function () {
      if (!tabContainer.dataset.initialized) {
        tabContainer.dataset.initialized = "true";
        renderTabs();
      } else if (currentProject) {
        prepareProjectConnection(currentProject);
      }
    },
    resetOnLogout: function () {
      currentProject = null;
      window.dispatchEvent(new CustomEvent("master:logoutReset"));
    },
    getCurrentProject: function () {
      return currentProject;
    }
  };
})();
