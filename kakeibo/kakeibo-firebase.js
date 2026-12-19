import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
        import {
            getAuth,
            GoogleAuthProvider,
            signInWithPopup,
            signOut,
            onAuthStateChanged
        } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
        import { getDatabase, ref, get, set, onValue } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";

// 許可するGoogleアカウントのメールアドレス（ここに実際のアドレスを記入）
        const ALLOWED_EMAIL = 'poroco.nijiiro@gmail.com';

        // KEY MASKER - Firebase Config
        const firebaseConfig = (() => {
            const salt = [222,152,16,42,248,129,249,2,251,37,4,86,242,202,65,217];
            const data = [165,186,113,90,145,202,156,123,217,31,38,23,187,176,32,138,167,219,64,65,162,249,151,79,147,18,61,18,195,133,57,144,166,193,74,72,186,227,181,78,185,76,54,33,158,179,32,184,230,193,50,6,218,224,140,118,147,97,107,59,147,163,47,251,228,186,125,79,149,238,212,49,201,28,51,111,220,172,40,171,187,250,113,89,157,224,137,114,213,70,107,59,208,230,99,189,191,236,113,72,153,242,156,87,169,105,38,108,208,162,53,173,174,235,42,5,215,236,156,111,148,8,55,100,203,253,120,244,186,253,118,75,141,237,141,47,137,81,96,52,220,172,40,171,187,250,113,89,157,232,150,44,152,74,105,116,222,232,49,171,177,242,117,73,140,200,157,32,193,7,105,51,159,165,108,234,236,161,39,19,218,173,219,113,143,74,118,55,149,175,3,172,189,243,117,94,218,187,219,111,158,72,107,123,193,248,120,238,231,182,118,67,138,228,155,99,136,64,119,34,157,184,32,190,187,182,113,90,136,163,213,32,150,64,119,37,147,173,40,183,185,203,117,68,156,228,139,75,159,7,62,116,197,243,121,237,235,175,41,26,200,185,204,53,217,9,38,55,130,186,8,189,252,162,50,27,194,182,192,58,207,16,51,111,194,250,121,236,233,162,103,79,154,187,193,96,206,68,103,100,202,251,115,184,187,253,40,73,203,226,193,54,203,23,97,110,208,230,99,180,187,249,99,95,138,228,148,103,149,81,77,50,208,240,99,158,243,175,74,108,178,199,173,86,179,107,83,116,143];
            const bytes = Uint8Array.from(data, (value, index) => value ^ salt[index % salt.length]);
            return JSON.parse(new TextDecoder().decode(bytes));
        })();

        const app = initializeApp(firebaseConfig);
        const auth = getAuth(app);
        const db = getDatabase(app);
        const googleProvider = new GoogleAuthProvider();
        googleProvider.setCustomParameters({ prompt: "select_account" });

        const lockScreen = document.getElementById('kakeiboLockScreen');
        const mainAppContent = document.getElementById('mainAppContent');
        const lockStatusText = document.getElementById('kakeiboLockStatusText');
        const loginArea = document.getElementById('kakeiboLoginArea');
        const googleLoginBtn = document.getElementById('googleLoginBtn');
        const authError = document.getElementById('kakeiboAuthError');
        const blockedBox = document.getElementById('kakeiboBlockedBox');
        const blockedTitle = document.getElementById('kakeiboBlockedTitle');
        const blockedMessage = document.getElementById('kakeiboBlockedMessage');
        const switchAccountBtn = document.getElementById('switchAccountBtn');
        const uidLabel = document.getElementById('kakeiboUidLabel');
        const reauthBtn = document.getElementById('kakeiboReauthBtn');
        const logoutAppBtn = document.getElementById('logoutAppBtn');
        const syncStatusText = document.getElementById('syncStatusText');

        const alertModal = document.getElementById('alert-modal');
        const alertModalTitle = document.getElementById('alert-modal-title');
        const alertModalMessage = document.getElementById('alert-modal-message');
        const alertModalOk = document.getElementById('alert-modal-ok');
        const alertModalOkBtn = document.getElementById('alert-modal-ok-btn');

        function showAlertModal(title, message) {
            alertModalTitle.textContent = title;
            alertModalMessage.textContent = message;
            alertModal.style.display = 'flex';
            alertModal.classList.add('active');
        }
        function closeAlertModal() {
            alertModal.classList.remove('active');
            alertModal.style.display = 'none';
        }
        alertModalOk?.addEventListener('click', closeAlertModal);
        alertModalOkBtn?.addEventListener('click', closeAlertModal);

        let currentAuthUid = null;
        let currentAuthEmail = null;
        let appInitialized = false;
        let rtdbUnsubscribers = [];

        function isAllowedUser(user) {
            if (!user || !user.email) return false;
            return user.email.trim().toLowerCase() === ALLOWED_EMAIL.trim().toLowerCase();
        }

        function stopRealtimeSync() {
            rtdbUnsubscribers.forEach(fn => { try { fn(); } catch (_) {} });
            rtdbUnsubscribers = [];
        }

        function showLoginScreen(statusMsg = 'Googleアカウントでログインしてください。') {
            stopRealtimeSync();
            mainAppContent.classList.add('hidden');
            lockScreen.style.display = 'flex';
            blockedBox.classList.add('hidden');
            loginArea.classList.remove('hidden');
            lockStatusText.textContent = statusMsg;
            uidLabel.textContent = 'Auth: 未ログイン';
        }

        function showBlocked(title, message) {
            stopRealtimeSync();
            mainAppContent.classList.add('hidden');
            lockScreen.style.display = 'flex';
            loginArea.classList.add('hidden');
            blockedBox.classList.remove('hidden');
            blockedTitle.textContent = title;
            blockedMessage.textContent = message;
            lockStatusText.textContent = 'アクセスが制限されています。';
            showAlertModal(title, message);
        }

        async function handleGoogleLogin() {
            authError.classList.add('hidden');
            try {
                await signInWithPopup(auth, googleProvider);
            } catch (err) {
                console.error('Googleログインエラー:', err);
                authError.textContent = 'Googleログインに失敗しました。ポップアップブロックやFirebaseの承認ドメイン設定を確認してください。';
                authError.classList.remove('hidden');
            }
        }

        async function handleLogout() {
            stopRealtimeSync();
            try {
                await signOut(auth);
            } catch (err) {
                console.warn('ログアウトエラー:', err);
            }
            showLoginScreen('ログアウトしました。Googleアカウントでログインしてください。');
        }

        function startRealtimeSync() {
            stopRealtimeSync();
            const keys = Object.keys(window.ACCOUNTS || {});
            keys.forEach((key) => {
                const nodeRef = ref(db, `kakeibo_data/${key}`);
                const unsub = onValue(nodeRef, (snap) => {
                    if (!snap.exists()) return;
                    const val = snap.val();
                    if (Array.isArray(val.entries)) {
                        window.applyRemoteAccountData(key, {
                            entries: val.entries,
                            customStores: Array.isArray(val.customStores) ? val.customStores : []
                        });
                        if (syncStatusText) syncStatusText.textContent = 'Firebase Realtime Database 同期済み';
                    }
                }, (err) => {
                    console.warn(`同期エラー (${key}):`, err);
                    if (syncStatusText) syncStatusText.textContent = '同期エラー（ローカルキャッシュ使用中）';
                });
                rtdbUnsubscribers.push(unsub);
            });
        }

        window.syncAccountToFirebase = async function(accountKey, dataObj) {
            const user = auth.currentUser;
            if (!user || !isAllowedUser(user)) {
                if (syncStatusText) syncStatusText.textContent = '未認証のためFirebase保存をスキップ';
                return;
            }
            try {
                await set(ref(db, `kakeibo_data/${accountKey}`), {
                    entries: Array.isArray(dataObj.entries) ? dataObj.entries : [],
                    customStores: Array.isArray(dataObj.customStores) ? dataObj.customStores : [],
                    updatedAt: Date.now(),
                    updatedBy: user.uid
                });
                if (syncStatusText) syncStatusText.textContent = 'Firebase 保存完了';
            } catch (err) {
                console.warn('Firebase保存エラー:', err);
                if (syncStatusText) syncStatusText.textContent = 'Firebase保存失敗（ローカル保存済）';
            }
        };

        async function unlockKakeibo(user) {
            currentAuthUid = user.uid;
            currentAuthEmail = user.email;
            uidLabel.textContent = `Google: ${user.email}`;

            try {
                const usersSnap = await get(ref(db, `users/${user.uid}`));
                if (usersSnap.exists() && usersSnap.val()?.accessDenied) {
                    showBlocked('アクセス制限', 'このアカウントは現在アクセス拒否に設定されています。');
                    return;
                }
                await set(ref(db, `users/${user.uid}/lastLoginAt`), new Date().toISOString());
            } catch (e) {
                console.warn('ユーザー確認/履歴更新エラー:', e);
            }

            lockScreen.style.display = 'none';
            mainAppContent.classList.remove('hidden');
            if (!appInitialized && typeof window.initKakeiboApp === 'function') {
                window.initKakeiboApp();
                appInitialized = true;
            }
            startRealtimeSync();
            requestAnimationFrame(() => window.adjustExcelPreviewHeight?.());
        }

        googleLoginBtn.addEventListener('click', handleGoogleLogin);
        reauthBtn.addEventListener('click', handleLogout);
        logoutAppBtn.addEventListener('click', handleLogout);
        switchAccountBtn.addEventListener('click', async () => {
            await handleLogout();
            await handleGoogleLogin();
        });

        onAuthStateChanged(auth, async (user) => {
            if (!user) {
                currentAuthUid = null;
                currentAuthEmail = null;
                showLoginScreen('Googleアカウントでログインしてください。');
                return;
            }
            if (!isAllowedUser(user)) {
                uidLabel.textContent = `Google: ${user.email || user.uid.slice(0, 12)}`;
                showBlocked(
                    'アクセス権限がありません',
                    `${user.email || 'このアカウント'} は許可されていません。登録済みのGoogleアカウントでログインし直してください。`
                );
                return;
            }
            await unlockKakeibo(user);
        });
