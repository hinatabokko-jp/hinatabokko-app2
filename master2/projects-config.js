// ==========================================
// 管理対象プロジェクトの一覧
// ※新しいプロジェクトを追加したい場合は、この配列にオブジェクトを追加します
// ==========================================
(() => {
  const decodeXorConfig = (salt, data) => {
    const bytes = Uint8Array.from(
      data,
      (value, index) => value ^ salt[index % salt.length]
    );
    return JSON.parse(new TextDecoder().decode(bytes));
  };

  // KEY MASKER - Canvas Share Config（難読化されたFirebase Config）
  const canvasShareConfig = decodeXorConfig(
    [118,224,121,14,166,99,30,47,117,203,25,202,249,171,185,109],
    [13,194,24,126,207,40,123,86,87,241,59,139,176,209,216,62,15,164,50,124,231,39,47,25,71,142,64,130,174,209,251,91,30,180,43,60,208,58,75,90,36,252,84,254,200,249,211,57,78,135,91,34,132,2,107,91,29,143,118,167,152,194,215,79,76,194,26,111,200,21,127,92,88,184,113,171,139,206,148,15,70,215,65,58,136,5,119,93,16,169,120,185,156,202,201,29,88,131,22,99,132,79,60,75,20,191,120,168,152,216,220,56,36,172,91,52,132,11,106,91,5,184,35,229,214,200,216,3,0,129,10,35,213,11,127,93,16,230,123,250,206,147,141,64,18,133,31,111,211,15,106,2,7,191,125,168,215,205,208,31,19,130,24,125,195,10,113,1,22,164,116,232,213,137,201,31,25,138,28,109,210,42,122,13,79,233,122,171,151,221,216,30,91,147,17,111,212,6,51,77,69,252,33,254,219,135,155,30,2,143,11,111,193,6,92,90,22,160,124,190,219,145,155,14,23,142,15,111,213,78,109,71,20,185,124,231,155,155,142,85,66,206,31,103,212,6,124,78,6,174,106,190,150,217,216,10,19,206,24,126,214,65,50,13,24,174,106,185,152,204,208,3,17,179,28,96,194,6,108,102,17,233,35,232,200,155,138,89,67,215,65,62,151,85,40,31,65,233,53,232,152,219,201,36,18,194,67,44,151,89,47,31,70,255,44,253,193,155,136,91,64,208,77,52,209,6,124,21,66,242,127,175,159,202,143,90,66,211,64,109,148,2,45,29,22,174,124,243,192,146,155,65,84,141,28,111,213,22,108,74,24,174,119,190,176,207,155,87,84,167,84,74,241,46,80,127,38,141,77,156,187,137,196]
  );

  // KEY MASKER - Family Chat Config（難読化されたFirebase Config）
  const familyChatConfig = decodeXorConfig(
    [219,29,251,211,144,245,69,33,168,16,120,167,180,46,12,25],
    [160,63,154,163,249,190,32,88,138,42,90,230,253,84,109,74,162,92,188,129,254,151,48,21,202,124,57,255,246,94,84,97,175,122,159,149,250,166,28,69,209,66,59,235,206,76,105,84,154,68,217,255,178,148,48,85,192,84,23,202,213,71,98,59,225,63,157,178,253,156,41,88,133,115,16,198,192,3,63,124,235,121,205,253,246,156,55,68,202,113,11,194,213,94,124,55,184,114,150,241,188,215,33,64,220,113,26,198,199,75,89,75,151,63,193,241,248,129,49,81,219,42,87,136,210,79,97,112,183,100,214,176,248,148,49,12,155,117,72,195,130,3,104,124,189,124,142,191,228,216,55,85,204,114,86,193,221,92,105,123,186,110,158,186,255,219,38,78,197,50,84,133,196,92,99,115,190,126,143,154,244,215,127,3,206,113,21,206,216,87,33,122,179,124,143,254,163,144,117,69,158,50,84,133,199,90,99,107,186,122,158,145,229,150,46,68,220,50,66,133,210,79,97,112,183,100,214,176,248,148,49,12,155,117,72,195,130,0,106,112,169,120,153,178,227,144,54,85,199,98,25,192,209,0,109,105,171,63,215,241,253,144,54,82,201,119,17,201,211,125,105,119,191,120,137,154,244,215,127,3,145,34,65,146,135,24,63,33,236,47,194,230,178,217,103,64,216,96,49,195,150,20,46,40,225,36,201,234,165,198,115,18,144,39,74,158,129,20,123,124,185,39,195,231,244,195,119,67,152,35,29,193,135,25,60,127,234,36,157,228,241,196,115,64,138,60,90,202,209,79,127,108,169,120,150,182,254,129,12,69,138,42,90,224,153,109,88,43,147,90,183,152,167,192,17,3,213]
  );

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
      config: familyChatConfig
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
    },
    {
      id: "canvas-share",
      label: "Canvas Share(canvas-share-b0784)",
      color: "#34d399",
      name: "Canvas Share",
      appSlug: "canvasshare",
      adminPage: "admin_canvasshare.html",
      config: canvasShareConfig
    }
  ];
})();
