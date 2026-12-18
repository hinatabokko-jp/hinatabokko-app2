// ==========================================
// プロジェクトタブの切り替えとインラインフレーム連携
// ==========================================
(function () {
  const tabContainer = document.getElementById("project-tabs");// ==========================================
// プロジェクトタブの切り替えとインラインフレーム連携
// ==========================================
(function () {
  const tabContainer = document.getElementById("project-tabs");
  const activeBadge = document.getElementById("active-project-badge");

  if (!tabContainer || !Array.isArray(window.TARGET_PROJECTS)) return;

  let currentProject = null;

  function updateBadge(project) {
    if (!activeBadge) return;
    if (!project) {
      activeBadge.textContent = "";
      activeBadge.style.borderColor = "";
      activeBadge.style.color = "";
      return;
    }
    activeBadge.textContent = project.label;
    if (project.color) {
      activeBadge.style.borderColor = project.color;
      activeBadge.style.color = project.color;
    }
  }

  function updateActiveTab(projectId) {
    const buttons = tabContainer.querySelectorAll("button[data-project-id]");
    buttons.forEach((btn) => {
      const isSelected = btn.dataset.projectId === projectId;
      btn.classList.toggle("is-active", isSelected);
    });
  }

  function selectProject(project) {
    currentProject = project;
    updateBadge(project);
    updateActiveTab(project.id);

    if (window.MasterAdminFrame) {
      if (project.adminPage && project.appSlug) {
        window.MasterAdminFrame.open(project.appSlug);
      } else {
        window.MasterAdminFrame.close();
      }
    }
  }

  function renderTabs() {
    tabContainer.innerHTML = "";
    window.TARGET_PROJECTS.forEach((project, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "project-tab";
      btn.dataset.projectId = project.id;
      if (project.appSlug) {
        btn.dataset.app = project.appSlug;
      }
      if (project.adminPage) {
        btn.dataset.adminPage = project.adminPage;
      }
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
        selectProject(currentProject);
      }
    },
    resetOnLogout: function () {
      currentProject = null;
      updateBadge(null);
      updateActiveTab("");
      if (window.MasterAdminFrame) {
        window.MasterAdminFrame.close();
      }
    },
    getCurrentProject: function () {
      return currentProject;
    }
  };
})();
```[cite: 5]

これで `master.html`・`style.css`・`auth.js`・`projects-config.js`・`db-viewer.js` の 5 ファイルすべてが、各 `admin_*.html` をインラインフレームで表示するシンプルな構成に揃いました。なお、タブクリックが `db-viewer.js` と `master.html` 側のリスナーの両方で反応するため、動作は問題ありませんが、`master.html` 側で `openAdminFrame` を呼ぶ際も同じ `src` なら再読み込みされないようガード済みです。
  const activeBadge = document.getElementById("active-project-badge");

  if (!tabContainer || !Array.isArray(window.TARGET_PROJECTS)) return;

  let currentProject = null;

  function updateBadge(project) {
    if (!activeBadge) return;
    if (!project) {
      activeBadge.textContent = "";
      activeBadge.style.borderColor = "";
      activeBadge.style.color = "";
      return;
    }
    activeBadge.textContent = project.label;
    if (project.color) {
      activeBadge.style.borderColor = project.color;
      activeBadge.style.color = project.color;
    }
  }

  function updateActiveTab(projectId) {
    const buttons = tabContainer.querySelectorAll("button[data-project-id]");
    buttons.forEach((btn) => {
      const isSelected = btn.dataset.projectId === projectId;
      btn.classList.toggle("is-active", isSelected);
    });
  }

  function selectProject(project) {
    currentProject = project;
    updateBadge(project);
    updateActiveTab(project.id);

    if (window.MasterAdminFrame) {
      if (project.adminPage && project.appSlug) {
        window.MasterAdminFrame.open(project.appSlug);
      } else {
        window.MasterAdminFrame.close();
      }
    }
  }

  function renderTabs() {
    tabContainer.innerHTML = "";
    window.TARGET_PROJECTS.forEach((project, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "project-tab";
      btn.dataset.projectId = project.id;
      if (project.appSlug) {
        btn.dataset.app = project.appSlug;
      }
      if (project.adminPage) {
        btn.dataset.adminPage = project.adminPage;
      }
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
        selectProject(currentProject);
      }
    },
    resetOnLogout: function () {
      currentProject = null;
      updateBadge(null);
      updateActiveTab("");
      if (window.MasterAdminFrame) {
        window.MasterAdminFrame.close();
      }
    },
    getCurrentProject: function () {
      return currentProject;
    }
  };
})();
