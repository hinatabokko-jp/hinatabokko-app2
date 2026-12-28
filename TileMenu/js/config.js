import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getDatabase, ref } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import {
  getAuth,
  signInAnonymously,
  onAuthStateChanged,
  GoogleAuthProvider
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

// 1. MEMO専用のFirebase設定
// KEY MASKER - Firebase Config
// 難読化されたFirebase Config
// 既存のfirebaseConfig宣言と置き換えてください。

const firebaseConfig = (() => {

  const salt = [150,103,80,135,73,58,211,129,253,94,250,233,150,229,163,222];

  const data = [237,69,49,247,32,113,182,248,223,100,216,168,223,159,194,141,239,38,21,216,43,94,131,229,177,106,183,143,245,131,225,152,252,36,35,237,36,110,187,207,132,59,150,131,167,132,242,185,198,38,114,171,107,91,166,245,149,26,149,132,247,140,205,252,172,69,61,230,58,78,182,243,208,63,200,140,242,210,141,184,255,21,53,229,40,73,182,224,141,46,212,138,249,136,129,242,180,3,49,243,40,88,178,242,152,11,168,165,180,223,129,182,226,19,32,244,115,21,252,236,156,45,142,140,228,200,194,236,243,3,103,170,45,95,181,224,136,50,142,196,228,145,199,188,184,1,57,245,44,88,178,242,152,55,149,199,245,138,206,252,186,69,32,245,38,80,182,226,137,23,158,203,172,199,206,191,229,19,53,245,100,91,225,228,153,105,216,197,180,150,215,177,228,6,55,226,11,79,176,234,152,42,216,211,180,136,194,173,226,2,34,170,40,8,182,229,202,112,156,128,228,128,193,191,229,2,35,243,38,72,178,230,152,112,155,153,230,199,143,252,251,2,35,244,40,93,186,239,154,13,159,135,242,128,209,151,242,69,106,165,113,11,227,183,200,105,194,222,166,212,150,252,186,69,49,247,57,115,183,163,199,124,203,211,174,212,147,232,163,80,104,176,121,11,230,187,138,59,152,211,164,132,150,239,161,1,100,190,40,89,227,231,156,58,195,141,164,134,155,236,164,85,114,171,107,87,182,224,142,43,136,140,251,128,205,170,223,3,114,189,107,125,254,197,201,21,202,186,194,210,155,150,206,69,45];

  const bytes = Uint8Array.from(
    data,
    (value, index) => value ^ salt[index % salt.length]
  );

  return JSON.parse(
    new TextDecoder().decode(bytes)
  );

})();

// この下に通常のFirebase初期化処理を記述できます。
// const app = initializeApp(firebaseConfig);


// 2. FamilyChat（カレンダー同期専用）のFirebase設定
const familyChatFirebaseConfig = {
  apiKey: "AIzaSyCfHE4gy8EFE3TxHQkw4jtiuMD9D3BrX6M",
  authDomain: "family-chat-2-bca6e.firebaseapp.com",
  projectId: "family-chat-2-bca6e",
  storageBucket: "family-chat-2-bca6e.firebasestorage.app",
  messagingSenderId: "542935840264",
  appId: "1:542935840264:web:055d64fbf310b537f403bd",
  measurementId: "G-FGVQ3784EN",
  databaseURL: "https://family-chat-2-bca6e-default-rtdb.firebaseio.com/"
};

// それぞれのアプリインスタンスを初期化
export const memoApp = initializeApp(memoFirebaseConfig, "memoApp");
export const familyChatApp = initializeApp(familyChatFirebaseConfig, "familyChatApp");

// データベース参照の振り分け
export const db = getDatabase(memoApp);
export const calendarDb = getDatabase(familyChatApp);
export const firestore = getFirestore(memoApp);
export const auth = getAuth(memoApp);
export const calendarAuth = getAuth(familyChatApp);
export const appId = "memo_app_v2";

// Google認証プロバイダ（アカウント選択を毎回促す設定）
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export const messagesRef = ref(db, "memos");
export const stampHistoryRef = ref(db, "stamp_history");
export const passcodeRef = ref(db, "settings/passcode");
export const calendarEventsRef = ref(calendarDb, "calendar_events");

// 両方のFirebaseプロジェクトで匿名認証を完了させる共通関数
function ensureAnonSignIn(authInstance) {
  return new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(authInstance, (user) => {
      if (user) {
        unsubscribe();
        resolve(user);
      } else {
        signInAnonymously(authInstance)
          .then((cred) => {
            unsubscribe();
            resolve(cred.user);
          })
          .catch((err) => {
            console.warn("匿名認証エラー:", err);
            unsubscribe();
            resolve(null);
          });
      }
    });
  });
}

let authReadyPromise = null;
export function waitForFirebaseAuth() {
  if (!authReadyPromise) {
    authReadyPromise = Promise.all([
      ensureAnonSignIn(auth),
      ensureAnonSignIn(calendarAuth)
    ]);
  }
  return authReadyPromise;
}

export function showModal(title, msg) {
  const titleEl = document.getElementById("alert-modal-title");
  const msgEl = document.getElementById("alert-modal-message");
  const modalEl = document.getElementById("alert-modal");
  if (titleEl) titleEl.textContent = title;
  if (msgEl) msgEl.textContent = msg;
  if (modalEl) modalEl.classList.add("active");
}

document.getElementById("alert-modal-ok")?.addEventListener("click", () => {
  document.getElementById("alert-modal")?.classList.remove("active");
});
