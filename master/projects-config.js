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
  {
    id: "MeetingUp",
    label: "MeetingUp(meetingupapp-99624)",
    color: "#34d399",
    defaultPath: "/",
    config: 
apiKey: "AIzaSyD7zMaJys6IGRN1gV0cPEQveVO6Oq7hNlM",
authDomain: "meetingupapp-99624.firebaseapp.com",
databaseURL: "https://meetingupapp-99624-default-rtdb.firebaseio.com",
projectId: "meetingupapp-99624",
  }
  {
    id: "MEMO",
    label: "MEMO(memo-32979)",
    color: "#34d399",
    defaultPath: "/",
    config: 
  apiKey: "AIzaSyCPkZxnMh79D1OxIxYZbBbLLBi2wlyaa8Y",
  authDomain: "memo-32979.firebaseapp.com",
  databaseURL: "https://memo-32979-default-rtdb.firebaseio.com",
  projectId: "memo-32979",
  }
  {
    id: "family-chat",
    label: "Family Chat(family-chat-3e0d6)",
    color: "#34d399",
    defaultPath: "/",
    config: 
  apiKey: "AIzaSyCR0rsl3c8LdY2t0F95qZXrr3fr_iMFg74",
  authDomain: "family-chat-3e0d6.firebaseapp.com",
  databaseURL: "https://family-chat-3e0d6-default-rtdb.firebaseio.com",
  projectId: "family-chat-3e0d6",
  }
  {
    id: "family-chat-2",
    label: "Family Chat 2(family-chat-2-bca6e)",
    color: "#34d399",
    defaultPath: "/",
    config: 
  apiKey: "AIzaSyCfHE4gy8EFE3TxHQkw4jtiuMD9D3BrX6M",
  authDomain: "family-chat-2-bca6e.firebaseapp.com",
  databaseURL: "https://family-chat-2-bca6e-default-rtdb.firebaseio.com",
  projectId: "family-chat-2-bca6e",
  }
  {
    id: "Air Message",
    label: "Air Message(airmessage-d58fa)",
    color: "#34d399",
    defaultPath: "/",
    config: 
  apiKey: "AIzaSyBJ3QpsZ-EQZ6sDMreL2oBe35I3THbk-oc",
  authDomain: "airmessage-d58fa.firebaseapp.com",
  databaseURL: "https://airmessage-d58fa-default-rtdb.firebaseio.com",
  projectId: "airmessage-d58fa",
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
