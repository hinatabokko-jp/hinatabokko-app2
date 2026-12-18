// ==========================================
// 管理対象プロジェクトの一覧
// ※新しいプロジェクトを追加したい場合は、この配列にオブジェクトを追加します
// ==========================================
window.TARGET_PROJECTS = [
  {
    id: "master-main",
    label: "Master (master-a2ed7)",
    color: "#38bdf8",
    appSlug: null,
    adminPage: null,
    config: window.MASTER_FIREBASE_CONFIG
  },
  {
    id: "meetingup",
    label: "MeetingUp (meetingupapp-99624)",
    color: "#34d399",
    name: "MeetingUp",
    appSlug: "meetingup",
    adminPage: "admin_meetingup.html",
    config: {
      apiKey: "AIzaSyD7zMaJys6IGRN1gV0cPEQveVO6Oq7hNlM",
      authDomain: "meetingupapp-99624.firebaseapp.com",
      databaseURL: "https://meetingupapp-99624-default-rtdb.firebaseio.com",
      projectId: "meetingupapp-99624",
      storageBucket: "meetingupapp-99624.firebasestorage.app",
      messagingSenderId: "675238703207",
      appId: "1:675238703207:web:64a2d64c1e33340e47e4c2",
      measurementId: "G-7Q2KK5ZDB1"
    }
  },
  {
    id: "MEMO",
    label: "MEMO(memo-32979)",
    color: "#34d399",
    appSlug: "memo",
    adminPage: "admin_memo.html",
    config: {
      apiKey: "AIzaSyCPkZxnMh79D1OxIxYZbBbLLBi2wlyaa8Y",
      authDomain: "memo-32979.firebaseapp.com",
      databaseURL: "https://memo-32979-default-rtdb.firebaseio.com",
      projectId: "memo-32979",
      storageBucket: "memo-32979.firebasestorage.app",
      messagingSenderId: "798457900857",
      appId: "1:798457900857:web:8b5ac2812aee8c3c8402e8",
      measurementId: "G-7ZFJFTTHNW"
    }
  },
  {
    id: "family-chat",
    label: "Family Chat(family-chat-3e0d6)",
    color: "#34d399",
    appSlug: "familychat",
    adminPage: "admin_familychat.html",
    config: window.FAMILYCHAT_FIREBASE_CONFIG || {
      apiKey: "AIzaSyCR0rsl3c8LdY2t0F95qZXrr3fr_iMFg74",
      authDomain: "family-chat-3e0d6.firebaseapp.com",
      databaseURL: "https://family-chat-3e0d6-default-rtdb.firebaseio.com",
      projectId: "family-chat-3e0d6",
      storageBucket: "family-chat-3e0d6.firebasestorage.app",
      messagingSenderId: "929536387295",
      appId: "1:929536387295:web:84d62b03ef370f19f7a16a",
      measurementId: "G-CT2HGLK75T"
    }
  },
  {
    id: "family-chat-2",
    label: "Family Chat 2(family-chat-2-bca6e)",
    color: "#34d399",
    appSlug: "familychat2",
    adminPage: "admin_familychat2.html",
    config: {
      apiKey: "AIzaSyCfHE4gy8EFE3TxHQkw4jtiuMD9D3BrX6M",
      authDomain: "family-chat-2-bca6e.firebaseapp.com",
      databaseURL: "https://family-chat-2-bca6e-default-rtdb.firebaseio.com",
      projectId: "family-chat-2-bca6e"
    }
  },
  {
    id: "Air Message",
    label: "Air Message(airmessage-d58fa)",
    color: "#34d399",
    appSlug: "airmessage",
    adminPage: "admin_airmessage.html",
    config: {
      apiKey: "AIzaSyBJ3QpsZ-EQZ6sDMreL2oBe35I3THbk-oc",
      authDomain: "airmessage-d58fa.firebaseapp.com",
      databaseURL: "https://airmessage-d58fa-default-rtdb.firebaseio.com",
      projectId: "airmessage-d58fa"
    }
  }
];
```[cite: 4]

<FollowUp label="db-viewer.js も確認して iframe 表示や不要処理の整理をしますか？" query="db-viewer.js の中身も確認して、不要な処理の削除や iframe 表示に合わせた調整が必要か教えてください。"/>