// ==========================================
// 1. 管理アプリ（親）のFirebase設定
// ==========================================
const adminFirebaseConfig = window.MASTER_FIREBASE_CONFIG;

// ==========================================
// 2. ログインを許可するメールアドレス（ホワイトリスト）
// ※空配列 [] のままだと誰でもログイン可能になるため、必ず自分のGmailを入れてください
// ==========================================
const ALLOWED_EMAILS = [
  "poroco.nijiiro@gmail.com"
];

// 親アプリの初期化（名前を "adminPortal" に固定）
const adminApp = firebase.initializeApp(adminFirebaseConfig, "adminPortal");
const adminAuth = adminApp.auth();
const googleProvider = new firebase.auth.GoogleAuthProvider();

// アカウント選択画面を毎回出したい場合は以下を有効にする
// googleProvider.setCustomParameters({ prompt: "select_account" });

// DOM要素
const loginScreen = document.getElementById("login-screen");
const adminScreen = document.getElementById("admin-screen");
const loginBtn = document.getElementById("google-login-btn");
const logoutBtn = document.getElementById("logout-btn");
const loginStatus = document.getElementById("login-status");
const loginError = document.getElementById("login-error");
const userEmailSpan = document.getElementById("user-email");
const userUidCode = document.getElementById("user-uid");

function showError(message) {
  loginError.textContent = message;
  loginError.hidden = false;
}

function clearError() {
  loginError.textContent = "";
  loginError.hidden = true;
}

// ログインボタン押下
loginBtn.addEventListener("click", async () => {
  clearError();
  loginBtn.disabled = true;
  loginStatus.textContent = "Google認証ウィンドウを開いています...";

  try {
    await adminAuth.signInWithPopup(googleProvider);
  } catch (error) {
    console.error("Login Error:", error);
    if (error.code === "auth/popup-closed-by-user") {
      showError("ログイン画面が閉じられました。もう一度お試しください。");
    } else if (error.code === "auth/unauthorized-domain") {
      showError("このURLはFirebaseの「承認済みドメイン」に登録されていません。");
    } else {
      showError(`ログインに失敗しました (${error.code})`);
    }
    loginStatus.textContent = "待機中";
    loginBtn.disabled = false;
  }
});

// ログアウトボタン押下
if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    if (window.MasterAdminFrame) {
      window.MasterAdminFrame.close();
    }
    if (window.MasterDbViewer) {
      window.MasterDbViewer.resetOnLogout();
    }
    await adminAuth.signOut();
  });
}

// 認証状態の監視
adminAuth.onAuthStateChanged(async (user) => {
  if (user) {
    const isAllowed =
      ALLOWED_EMAILS.length === 0 || ALLOWED_EMAILS.includes(user.email);

    if (!isAllowed) {
      if (window.MasterAdminFrame) {
        window.MasterAdminFrame.close();
      }
      await adminAuth.signOut();
      showError(`このアカウント（${user.email}）にはアクセス権限がありません。`);
      loginStatus.textContent = "アクセス拒否";
      loginBtn.disabled = false;
      loginScreen.hidden = false;
      adminScreen.hidden = true;
      return;
    }

    // 認証成功：管理画面へ切り替え
    clearError();
    userEmailSpan.textContent = user.email;
    userUidCode.textContent = user.uid;
    loginScreen.hidden = true;
    adminScreen.hidden = false;

    if (window.MasterDbViewer) {
      window.MasterDbViewer.initOnce();
    }
  } else {
    // 未ログイン状態
    if (window.MasterAdminFrame) {
      window.MasterAdminFrame.close();
    }
    loginStatus.textContent = "ログインしてください";
    loginBtn.disabled = false;
    loginScreen.hidden = false;
    adminScreen.hidden = true;
  }
});
```[cite: 3]

<FollowUp label="projects-config.js と db-viewer.js も確認して調整しましょうか？" query="projects-config.js と db-viewer.js の中身も確認して、admin_*.html を iframe 表示する仕様に合わせて調整が必要か教えてください。"/>
