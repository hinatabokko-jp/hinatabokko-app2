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
 // KEY MASKER - MEMO Object
// 外側のアプリ情報は平文、Firebase Configのみ難読化されています。
{
  id: "family-chat",
  label: "Family Chat(family-chat-3e0d6)",
  color: "#34d399",
  appSlug: "familychat",
  adminPage: "admin_familychat.html",
  config: (() => {
    const salt = [219,29,251,211,144,245,69,33,168,16,120,167,180,46,12,25];
    const data = [160,63,154,163,249,190,32,88,138,42,90,230,253,84,109,74,162,92,188,129,254,151,48,21,202,124,57,255,246,94,84,97,175,122,159,149,250,166,28,69,209,66,59,235,206,76,105,84,154,68,217,255,178,148,48,85,192,84,23,202,213,71,98,59,225,63,157,178,253,156,41,88,133,115,16,198,192,3,63,124,235,121,205,253,246,156,55,68,202,113,11,194,213,94,124,55,184,114,150,241,188,215,33,64,220,113,26,198,199,75,89,75,151,63,193,241,248,129,49,81,219,42,87,136,210,79,97,112,183,100,214,176,248,148,49,12,155,117,72,195,130,3,104,124,189,124,142,191,228,216,55,85,204,114,86,193,221,92,105,123,186,110,158,186,255,219,38,78,197,50,84,133,196,92,99,115,190,126,143,154,244,215,127,3,206,113,21,206,216,87,33,122,179,124,143,254,163,144,117,69,158,50,84,133,199,90,99,107,186,122,158,145,229,150,46,68,220,50,66,133,210,79,97,112,183,100,214,176,248,148,49,12,155,117,72,195,130,0,106,112,169,120,153,178,227,144,54,85,199,98,25,192,209,0,109,105,171,63,215,241,253,144,54,82,201,119,17,201,211,125,105,119,191,120,137,154,244,215,127,3,145,34,65,146,135,24,63,33,236,47,194,230,178,217,103,64,216,96,49,195,150,20,46,40,225,36,201,234,165,198,115,18,144,39,74,158,129,20,123,124,185,39,195,231,244,195,119,67,152,35,29,193,135,25,60,127,234,36,157,228,241,196,115,64,138,60,90,202,209,79,127,108,169,120,150,182,254,129,12,69,138,42,90,224,153,109,88,43,147,90,183,152,167,192,17,3,213];
    const bytes = Uint8Array.from(
      data,
      (value, index) => value ^ salt[index % salt.length]
    );
    return JSON.parse(new TextDecoder().decode(bytes));
  })()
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
