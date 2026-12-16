// ==========================================
// 管理対象プロジェクトの一覧
// ※新しいプロジェクトを追加したい場合は、この配列にオブジェクトを追加します
// ==========================================
window.TARGET_PROJECTS = [
  {
    id: "master-main",
    label: "Master (master-a2ed7)",
    color: "#38bdf8",
    defaultPath: "/",
    config: window.MASTER_FIREBASE_CONFIG
  }
  // 追加例（2つ目以降のプロジェクトがある場合）：
  // {
  //   id: "project-b",
  //   label: "プロジェクトB",
  //   color: "#34d399",
  //   defaultPath: "/",
  //   config: {
  //     apiKey: "...",
  //     authDomain: "...",
  //     databaseURL: "https://....firebaseio.com",
  //     projectId: "..."
  //   }
  // }
];