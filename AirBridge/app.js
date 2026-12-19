// KEY MASKER - Firebase Config
// 難読化されたFirebase Config
// 既存のfirebaseConfig宣言と置き換えてください。

const firebaseConfig = (() => {
    const salt = [18, 215, 80, 77, 217, 112, 111, 67, 107, 239, 82, 146, 101, 71, 55, 98];

    const data = [105, 245, 49, 61, 176, 59, 10, 58, 73, 213, 112, 211, 44, 61, 86, 49, 107, 147, 17, 1, 182, 29, 23, 36, 57, 138, 127, 223, 17, 13, 127, 56, 69, 165, 29, 0, 141, 67, 3, 36, 49, 216, 101, 245, 80, 118, 14, 13, 121, 227, 114, 97, 251, 17, 26, 55, 3, 171, 61, 255, 4, 46, 89, 64, 40, 245, 49, 36, 171, 18, 29, 42, 15, 136, 55, 191, 80, 36, 86, 6, 118, 249, 54, 36, 171, 21, 13, 34, 24, 138, 51, 226, 21, 105, 84, 13, 127, 245, 124, 111, 189, 17, 27, 34, 9, 142, 33, 247, 48, 21, 123, 64, 40, 245, 56, 57, 173, 0, 28, 121, 68, 192, 51, 251, 23, 37, 69, 11, 118, 176, 53, 96, 236, 19, 14, 39, 15, 194, 54, 247, 3, 38, 66, 14, 102, 250, 34, 57, 189, 18, 65, 37, 2, 157, 55, 240, 4, 52, 82, 11, 125, 249, 51, 34, 180, 82, 67, 97, 27, 157, 61, 248, 0, 36, 67, 43, 118, 245, 106, 111, 184, 25, 29, 33, 25, 134, 54, 245, 0, 106, 2, 1, 115, 179, 52, 111, 245, 82, 28, 55, 4, 157, 51, 245, 0, 5, 66, 1, 121, 178, 36, 111, 227, 82, 14, 42, 25, 141, 32, 251, 1, 32, 82, 79, 39, 180, 49, 41, 189, 94, 9, 42, 25, 138, 48, 243, 22, 34, 68, 22, 125, 165, 49, 42, 188, 94, 14, 51, 27, 205, 126, 176, 8, 34, 68, 17, 115, 176, 57, 35, 190, 35, 10, 45, 15, 138, 32, 219, 1, 101, 13, 64, 43, 231, 100, 127, 237, 73, 95, 115, 90, 218, 102, 163, 71, 107, 21, 3, 98, 167, 25, 41, 251, 74, 77, 114, 81, 214, 98, 166, 87, 115, 14, 82, 34, 230, 101, 121, 232, 74, 24, 38, 9, 213, 97, 167, 86, 37, 86, 86, 42, 225, 96, 40, 233, 68, 86, 114, 93, 218, 51, 240, 81, 114, 5, 1, 48, 251, 114, 32, 188, 17, 28, 54, 25, 138, 63, 247, 11, 51, 126, 6, 48, 237, 114, 10, 244, 33, 60, 117, 90, 184, 10, 222, 46, 4, 116, 64, 111];

    const bytes = Uint8Array.from(
        data,
        (value, index) => value ^ salt[index % salt.length]
    );

    return JSON.parse(
        new TextDecoder().decode(bytes)
    );
})();

const ADMIN_UID = "rGcXVFYgflbzBIYk6A4MFtKhQ0C3";
const STORAGE_SHARE_URL = "https://hinatabokko-jp.github.io/hinatabokko-app2/AirBridge.html";

const EXPIRATION_MS = 48 * 60 * 60 * 1000; // 48時間
const MAX_RTDB_FILE_BYTES = 5 * 1024 * 1024; // 5MB（保管モード用）
const RTDB_CHUNK_CHARS = 32000; // Base64チャンク分割サイズ（保管モード用）
const RTDB_PATH = "airbridge_codes";
const CHUNK_SIZE = 16 * 1024; // P2P / QR直接転送チャンクサイズ

let auth = null;
let rtdb = null;
let currentUser = null;
let firebaseReady = false;
let googleSignInPromise = null;

// ==========================================
// View Navigation State
// ==========================================
let currentView = 'landing'; // 'landing' | 'connect' | 'storage' | 'qr'
let peerInitialized = false;

const landingView = document.getElementById('landingView');
const connectView = document.getElementById('connectView');
const storageView = document.getElementById('storageView');
const qrView = document.getElementById('qrView');
const homeLogoBtn = document.getElementById('homeLogoBtn');
const backToMenuBtn = document.getElementById('backToMenuBtn');
const storageQrBtn = document.getElementById('storageQrBtn');
const storageQrModal = document.getElementById('storageQrModal');
const closeStorageQrBtn = document.getElementById('closeStorageQrBtn');
const storageQrCodeBox = document.getElementById('storageQrCodeBox');
const copyStorageUrlBtn = document.getElementById('copyStorageUrlBtn');
const selectConnectBtn = document.getElementById('selectConnectBtn');
const selectStorageBtn = document.getElementById('selectStorageBtn');
const selectQrBtn = document.getElementById('selectQrBtn');
const statusBadge = document.getElementById('statusBadge');

function switchView(view) {
    if (currentView === 'qr' && view !== 'qr') {
        cleanupQrHostPeer();
    }

    currentView = view;
    landingView.classList.add('hidden');
    connectView.classList.add('hidden');
    storageView.classList.add('hidden');
    qrView.classList.add('hidden');
    backToMenuBtn.classList.add('hidden');
    backToMenuBtn.classList.remove('flex');
    storageQrBtn.classList.add('hidden');
    storageQrBtn.classList.remove('flex');
    statusBadge.classList.add('hidden');
    statusBadge.classList.remove('flex');

    if (view === 'landing') {
        landingView.classList.remove('hidden');
    } else if (view === 'connect') {
        connectView.classList.remove('hidden');
        backToMenuBtn.classList.remove('hidden');
        backToMenuBtn.classList.add('flex');
        statusBadge.classList.remove('hidden');
        statusBadge.classList.add('flex');
        if (!peerInitialized) {
            peerInitialized = true;
            initPeer();
        }
    } else if (view === 'storage') {
        storageView.classList.remove('hidden');
        storageQrBtn.classList.remove('hidden');
        storageQrBtn.classList.add('flex');
        backToMenuBtn.classList.remove('hidden');
        backToMenuBtn.classList.add('flex');
        if (isAdminUser(currentUser)) {
            loadIssuedHistory();
        }
    } else if (view === 'qr') {
        qrView.classList.remove('hidden');
        backToMenuBtn.classList.remove('hidden');
        backToMenuBtn.classList.add('flex');
    }
}

function openStorageQrModal() {
    storageQrCodeBox.innerHTML = "";
    if (typeof window.QRCode === 'undefined') {
        storageQrCodeBox.innerHTML = `<span class="text-xs text-rose-500">QR生成失敗</span>`;
    } else {
        new QRCode(storageQrCodeBox, {
            text: STORAGE_SHARE_URL,
            width: 180,
            height: 180,
            colorDark: "#0f172a",
            colorLight: "#ffffff",
            correctLevel: QRCode.CorrectLevel.M
        });
    }
    storageQrModal.classList.remove('hidden');
}

function closeStorageQrModal() {
    storageQrModal.classList.add('hidden');
}

function isAdminUser(user) {
    return Boolean(user && user.uid === ADMIN_UID);
}

function initFirebase() {
    try {
        if (!firebase.apps.length) {
            firebase.initializeApp(firebaseConfig);
        }
        auth = firebase.auth();
        rtdb = firebase.database();
        firebaseReady = true;

        auth.onAuthStateChanged((user) => {
            currentUser = user;
            updateAuthUI(user);
            if (isAdminUser(user)) {
                cleanupExpiredCodes()
                    .then(() => loadIssuedHistory())
                    .catch(console.error);
            } else {
                hideAndClearHistory();
            }
        });
    } catch (err) {
        console.error("Firebase init error:", err);
        showToast("Firebaseの初期化に失敗しました。", "error");
    }
}

function updateAuthUI(user) {
    const badge = document.getElementById('authStatusBadge');
    const loginBtn = document.getElementById('googleLoginBtn');
    const logoutBtn = document.getElementById('googleLogoutBtn');
    const historyCard = document.getElementById('historyCard');

    if (!firebaseReady) {
        badge.textContent = "Firebase未初期化";
        badge.className = "text-[10px] text-amber-400";
        loginBtn.classList.add('hidden');
        logoutBtn.classList.add('hidden');
        historyCard.classList.add('hidden');
        return;
    }

    if (!user) {
        badge.textContent = "未ログイン（アップロードは管理者用）";
        badge.className = "text-[10px] text-slate-400";
        loginBtn.classList.remove('hidden');
        logoutBtn.classList.add('hidden');
        historyCard.classList.add('hidden');
    } else if (isAdminUser(user)) {
        badge.textContent = "管理者ログイン中";
        badge.className = "text-[10px] text-emerald-400 font-semibold";
        loginBtn.classList.add('hidden');
        logoutBtn.classList.remove('hidden');
        historyCard.classList.remove('hidden');
    } else {
        badge.textContent = "権限なし (UID不一致)";
        badge.className = "text-[10px] text-rose-400 font-semibold";
        loginBtn.classList.add('hidden');
        logoutBtn.classList.remove('hidden');
        historyCard.classList.add('hidden');
    }
}

function hideAndClearHistory() {
    const historyCard = document.getElementById('historyCard');
    const historyList = document.getElementById('historyList');
    historyCard.classList.add('hidden');
    historyList.innerHTML = '';
}

async function loadIssuedHistory() {
    const historyCard = document.getElementById('historyCard');
    const historyList = document.getElementById('historyList');

    if (!firebaseReady || !rtdb || !isAdminUser(currentUser)) {
        hideAndClearHistory();
        return;
    }

    historyCard.classList.remove('hidden');
    historyList.innerHTML = `<p class="text-xs text-slate-500 text-center py-4">読み込み中...</p>`;

    try {
        const snap = await rtdb.ref(RTDB_PATH).once('value');
        if (!snap.exists()) {
            historyList.innerHTML = `<p class="text-xs text-slate-500 text-center py-6">現在保管中のファイルはありません</p>`;
            return;
        }

        const items = [];
        snap.forEach((childSnap) => {
            const val = childSnap.val();
            if (val && val.ownerUid === currentUser.uid) {
                if (isExpired(val)) {
                    deleteExpiredEntry(childSnap.key);
                } else {
                    items.push({ code: childSnap.key, ...val });
                }
            }
        });

        items.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

        if (items.length === 0) {
            historyList.innerHTML = `<p class="text-xs text-slate-500 text-center py-6">現在保管中のファイルはありません</p>`;
            return;
        }

        historyList.innerHTML = '';
        items.forEach((item) => {
            const expDate = new Date(item.expiresAt);
            const expFormatted = `${expDate.getMonth() + 1}/${expDate.getDate()} ${String(expDate.getHours()).padStart(2, '0')}:${String(expDate.getMinutes()).padStart(2, '0')}`;
            const remainingHours = Math.max(0, Math.ceil((item.expiresAt - Date.now()) / (1000 * 60 * 60)));

            const row = document.createElement('div');
            row.className = 'flex items-center justify-between gap-3 p-3 bg-slate-950/80 border border-slate-800 rounded-xl';
            row.innerHTML = `
                <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-2 flex-wrap">
                        <span class="font-mono text-sm font-bold tracking-[0.15em] text-teal-300 bg-teal-500/10 border border-teal-500/30 px-2 py-0.5 rounded-lg">${escapeHtml(item.code)}</span>
                        <span class="text-xs font-semibold text-slate-200 truncate">${escapeHtml(item.fileName)}</span>
                    </div>
                    <p class="text-[10px] text-slate-500 font-mono mt-1">
                        ${formatBytes(item.fileSize || 0)} ・ 期限: ${expFormatted} (残り約${remainingHours}時間)
                    </p>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                    <button type="button" data-copy="${escapeHtml(item.code)}" class="history-copy-btn px-2.5 py-1.5 bg-slate-800 hover:bg-teal-600 text-slate-200 hover:text-white rounded-lg text-[11px] border border-slate-700 transition">
                        <i class="fa-regular fa-copy"></i>
                    </button>
                    <button type="button" data-delete="${escapeHtml(item.code)}" class="history-delete-btn px-2.5 py-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 rounded-lg text-[11px] transition flex items-center gap-1">
                        <i class="fa-regular fa-trash-can"></i> 削除
                    </button>
                </div>
            `;
            historyList.appendChild(row);
        });

        historyList.querySelectorAll('.history-copy-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                const code = btn.getAttribute('data-copy');
                copyTextToClipboard(code, `6桁番号「${code}」をコピーしました！`);
            });
        });

        historyList.querySelectorAll('.history-delete-btn').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const code = btn.getAttribute('data-delete');
                if (!confirm(`6桁番号「${code}」の保管データを削除（取り消し）しますか？`)) return;
                try {
                    await rtdb.ref(`${RTDB_PATH}/${code}`).remove();
                    showToast(`6桁番号「${code}」を削除しました`, 'info');
                    loadIssuedHistory();
                } catch (err) {
                    console.error("Delete error:", err);
                    showToast('削除に失敗しました', 'error');
                }
            });
        });
    } catch (err) {
        console.error("History load error:", err);
        historyList.innerHTML = `<p class="text-xs text-rose-300 text-center py-4">履歴の読み込みに失敗しました</p>`;
    }
}

async function signInWithGoogleForUpload() {
    if (!firebaseReady || !auth) {
        showToast("Firebaseが初期化されていません。", "error");
        return null;
    }

    if (googleSignInPromise) {
        return googleSignInPromise;
    }

    const provider = new firebase.auth.GoogleAuthProvider();
    googleLoginBtn.disabled = true;

    googleSignInPromise = (async () => {
        try {
            const result = await auth.signInWithPopup(provider);
            const user = result.user;
            if (!isAdminUser(user)) {
                showToast("アップロード許可UIDと一致しません。", "error");
            } else {
                showToast("管理者としてログインしました！", "success");
            }
            return user;
        } catch (err) {
            if (err && err.code === "auth/cancelled-popup-request") {
                return currentUser || null;
            }
            if (err && err.code === "auth/popup-closed-by-user") {
                showToast("ログインがキャンセルされました。", "info");
                return null;
            }
            console.error("Google sign-in error:", err);
            showToast("Googleログインに失敗しました: " + (err.message || err.code), "error");
            return null;
        } finally {
            googleSignInPromise = null;
            googleLoginBtn.disabled = false;
        }
    })();

    return googleSignInPromise;
}

async function signOutGoogle() {
    if (!auth) return;
    try {
        await auth.signOut();
        showToast("ログアウトしました。", "info");
    } catch (err) {
        console.error("Sign out error:", err);
    }
}

// ==========================================
// 2. WebRTC P2P State & DOM References
// ==========================================
let peer = null;
let activeConn = null;
let myId = null;

let incomingFileInfo = null;
let incomingChunks = [];
let receivedBytes = 0;

const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const myPeerIdEl = document.getElementById('myPeerId');
const qrcodeEl = document.getElementById('qrcode');
const copyIdBtn = document.getElementById('copyIdBtn');
const refreshIdBtn = document.getElementById('refreshIdBtn');
const targetPeerIdInput = document.getElementById('targetPeerId');
const connectBtn = document.getElementById('connectBtn');
const activePeerCard = document.getElementById('activePeerCard');
const remotePeerIdDisplay = document.getElementById('remotePeerIdDisplay');
const disconnectBtn = document.getElementById('disconnectBtn');
const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');

const transferProgressContainer = document.getElementById('transferProgressContainer');
const transferFileName = document.getElementById('transferFileName');
const transferProgressBar = document.getElementById('transferProgressBar');
const transferPercentage = document.getElementById('transferPercentage');
const transferStatusText = document.getElementById('transferStatusText');
const transferSpeed = document.getElementById('transferSpeed');

const p2pReceivedFilesList = document.getElementById('p2pReceivedFilesList');
const p2pEmptyReceivedState = document.getElementById('p2pEmptyReceivedState');
const p2pReceivedCountBadge = document.getElementById('p2pReceivedCountBadge');

const storageReceivedFilesList = document.getElementById('storageReceivedFilesList');
const storageEmptyReceivedState = document.getElementById('storageEmptyReceivedState');
const storageReceivedCountBadge = document.getElementById('storageReceivedCountBadge');

const googleLoginBtn = document.getElementById('googleLoginBtn');
const googleLogoutBtn = document.getElementById('googleLogoutBtn');
const cloudFileInput = document.getElementById('cloudFileInput');
const uploadCodeBtn = document.getElementById('uploadCodeBtn');
const cloudUploadProgressWrap = document.getElementById('cloudUploadProgressWrap');
const cloudUploadStatusText = document.getElementById('cloudUploadStatusText');
const cloudUploadPercent = document.getElementById('cloudUploadPercent');
const cloudUploadBar = document.getElementById('cloudUploadBar');
const issuedCodeBox = document.getElementById('issuedCodeBox');
const issuedCodeText = document.getElementById('issuedCodeText');
const issuedExpireText = document.getElementById('issuedExpireText');
const copyCodeBtn = document.getElementById('copyCodeBtn');
const pickupCodeInput = document.getElementById('pickupCodeInput');
const pickupCodeBtn = document.getElementById('pickupCodeBtn');
const pickupResultArea = document.getElementById('pickupResultArea');
const refreshHistoryBtn = document.getElementById('refreshHistoryBtn');

// QR Direct P2P DOM References
const qrDropZone = document.getElementById('qrDropZone');
const qrFileInput = document.getElementById('qrFileInput');
const qrQueueList = document.getElementById('qrQueueList');
const qrQueueEmptyState = document.getElementById('qrQueueEmptyState');
const qrQueueCount = document.getElementById('qrQueueCount');
const qrQueueTotalSize = document.getElementById('qrQueueTotalSize');
const clearQrQueueBtn = document.getElementById('clearQrQueueBtn');
const generateQrDropBtn = document.getElementById('generateQrDropBtn');
const qrSendProgressWrap = document.getElementById('qrSendProgressWrap');
const qrSendFileName = document.getElementById('qrSendFileName');
const qrSendPercent = document.getElementById('qrSendPercent');
const qrSendBar = document.getElementById('qrSendBar');
const qrSendStatusText = document.getElementById('qrSendStatusText');
const qrDropResultBox = document.getElementById('qrDropResultBox');
const qrDropCodeBox = document.getElementById('qrDropCodeBox');
const qrDropStatusLabel = document.getElementById('qrDropStatusLabel');
const qrDropSummaryText = document.getElementById('qrDropSummaryText');
const qrDropUrlInput = document.getElementById('qrDropUrlInput');
const copyQrDropUrlBtn = document.getElementById('copyQrDropUrlBtn');
const qrReceiverCard = document.getElementById('qrReceiverCard');
const qrReceiverStatusBadge = document.getElementById('qrReceiverStatusBadge');
const qrReceiverProgressWrap = document.getElementById('qrReceiverProgressWrap');
const qrReceiverFileName = document.getElementById('qrReceiverFileName');
const qrReceiverPercent = document.getElementById('qrReceiverPercent');
const qrReceiverBar = document.getElementById('qrReceiverBar');
const qrReceiverList = document.getElementById('qrReceiverList');

let qrQueuedFiles = []; // { id, file }
let qrHostPeer = null;
let qrClientPeer = null;
let qrIncomingHeader = null;
let qrIncomingChunks = [];
let qrIncomingBytes = 0;
let qrReceivedCount = 0;

let p2pReceivedCount = 0;
let storageReceivedCount = 0;

window.addEventListener('load', () => {
    initFirebase();
    setupEventListeners();
    renderQrQueue();

    const urlParams = new URLSearchParams(window.location.search);
    const qrPeerId = urlParams.get('qrpeer');
    const peerParam = urlParams.get('peer');

    if (qrPeerId) {
        switchView('qr');
        connectToQrHost(qrPeerId);
    } else if (peerParam) {
        switchView('connect');
    } else {
        switchView('landing');
    }
});

function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');

    const bgClass = type === 'error' ? 'bg-rose-950/90 border-rose-800 text-rose-200' :
                    type === 'success' ? 'bg-emerald-950/90 border-emerald-800 text-emerald-200' :
                    'bg-slate-800/90 border-slate-700 text-slate-200';

    toast.className = `pointer-events-auto flex items-center justify-between p-3.5 rounded-xl shadow-2xl text-xs font-medium border backdrop-blur transition-all duration-300 transform translate-y-3 opacity-0 ${bgClass}`;
    toast.innerHTML = `
        <div class="flex items-center gap-2">
            <i class="${type === 'error' ? 'fa-solid fa-circle-exclamation text-rose-400' : type === 'success' ? 'fa-solid fa-circle-check text-emerald-400' : 'fa-solid fa-circle-info text-blue-400'} text-sm"></i>
            <span>${escapeHtml(message)}</span>
        </div>
    `;
    container.appendChild(toast);

    setTimeout(() => toast.classList.remove('translate-y-3', 'opacity-0'), 10);
    setTimeout(() => {
        toast.classList.add('opacity-0', 'translate-y-3');
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

// ==========================================
// 3. QR その場P2P送信（DB不使用・複数ファイル＆取消対応）
// ==========================================
function addFilesToQrQueue(fileList) {
    for (const file of fileList) {
        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        qrQueuedFiles.push({ id, file });
    }
    renderQrQueue();
}

function removeFileFromQrQueue(id) {
    qrQueuedFiles = qrQueuedFiles.filter((item) => item.id !== id);
    renderQrQueue();
}

function clearQrQueue() {
    qrQueuedFiles = [];
    renderQrQueue();
}

function renderQrQueue() {
    const totalBytes = qrQueuedFiles.reduce((acc, item) => acc + item.file.size, 0);
    qrQueueCount.textContent = String(qrQueuedFiles.length);
    qrQueueTotalSize.textContent = formatBytes(totalBytes);

    if (qrQueuedFiles.length === 0) {
        clearQrQueueBtn.classList.add('hidden');
        qrQueueList.innerHTML = '';
        qrQueueList.appendChild(qrQueueEmptyState);
        qrQueueEmptyState.classList.remove('hidden');
        return;
    }

    clearQrQueueBtn.classList.remove('hidden');
    qrQueueList.innerHTML = '';

    qrQueuedFiles.forEach((item) => {
        const row = document.createElement('div');
        row.className = 'flex items-center justify-between gap-2 p-2.5 bg-slate-950/80 border border-slate-800 rounded-xl';
        row.innerHTML = `
            <div class="min-w-0 flex-1">
                <p class="text-xs font-semibold text-slate-200 truncate">${escapeHtml(item.file.name)}</p>
                <p class="text-[10px] text-slate-500 font-mono">${formatBytes(item.file.size)}</p>
            </div>
            <button type="button" data-remove-id="${escapeHtml(item.id)}" class="qr-remove-btn shrink-0 px-2.5 py-1 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 rounded-lg text-[11px] transition flex items-center gap-1">
                <i class="fa-solid fa-xmark"></i> 取消
            </button>
        `;
        qrQueueList.appendChild(row);
    });

    qrQueueList.querySelectorAll('.qr-remove-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            removeFileFromQrQueue(btn.getAttribute('data-remove-id'));
        });
    });
}

function cleanupQrHostPeer() {
    if (qrHostPeer) {
        try {
            qrHostPeer.destroy();
        } catch (_) {}
        qrHostPeer = null;
    }
}

async function handleGenerateQrDirectSession() {
    if (qrQueuedFiles.length === 0) {
        showToast('先に渡すファイルを1つ以上セットしてください。', 'error');
        return;
    }

    if (window.__peerReadyPromise) {
        await window.__peerReadyPromise;
    }
    if (typeof window.Peer === 'undefined') {
        showToast('PeerJSを読み込めませんでした。通信環境を確認してください。', 'error');
        return;
    }

    cleanupQrHostPeer();
    generateQrDropBtn.disabled = true;
    qrDropStatusLabel.textContent = 'QR用P2P待機IDを作成中...';
    qrDropResultBox.classList.remove('hidden');
    qrDropCodeBox.innerHTML = `<span class="text-xs text-slate-400">QR生成中...</span>`;

    const filesSnapshot = qrQueuedFiles.map((item) => item.file);
    const totalBytes = filesSnapshot.reduce((acc, f) => acc + f.size, 0);
    qrDropSummaryText.textContent = `${filesSnapshot.length} 件セット済み（合計 ${formatBytes(totalBytes)}）`;

    const hostId = 'qr-' + Math.random().toString(36).substring(2, 9);
    const cleanUrl = window.location.protocol + '//' + window.location.host + window.location.pathname;
    const qrUrl = `${cleanUrl}?qrpeer=${encodeURIComponent(hostId)}`;
    qrDropUrlInput.value = qrUrl;

    qrHostPeer = new Peer(hostId, {
        config: {
            iceServers: [
                { urls: 'stun:stun.l.google.com:19302' },
                { urls: 'stun:stun1.l.google.com:19302' },
                { urls: 'stun:stun2.l.google.com:19302' }
            ]
        },
        debug: 1
    });

    qrHostPeer.on('open', () => {
        qrDropCodeBox.innerHTML = "";
        if (typeof window.QRCode !== 'undefined') {
            new QRCode(qrDropCodeBox, {
                text: qrUrl,
                width: 196,
                height: 196,
                colorDark: "#0f172a",
                colorLight: "#ffffff",
                correctLevel: QRCode.CorrectLevel.M
            });
        }
        qrDropStatusLabel.textContent = '相手のQR読み込みを待機中...';
        showToast('QRコードを生成しました。画面を開いたまま相手に読み込んでもらってください。', 'success');
    });

    qrHostPeer.on('connection', (conn) => {
        qrDropStatusLabel.textContent = '相手と接続しました。送信中...';
        conn.on('open', async () => {
            await sendFilesOverConnection(conn, filesSnapshot, {
                wrapEl: qrSendProgressWrap,
                nameEl: qrSendFileName,
                percentEl: qrSendPercent,
                barEl: qrSendBar,
                statusEl: qrSendStatusText
            });
            qrDropStatusLabel.textContent = `${filesSnapshot.length} 件の送信が完了しました！`;
            showToast('QR経由でファイルを送信しました！', 'success');
        });
    });

    qrHostPeer.on('error', (err) => {
        console.error('QR host peer error:', err);
        qrDropStatusLabel.textContent = '待機エラーが発生しました';
        showToast('QR用P2P待機に失敗しました: ' + err.type, 'error');
        generateQrDropBtn.disabled = false;
    });

    generateQrDropBtn.disabled = false;
}

async function connectToQrHost(hostPeerId) {
    qrReceiverCard.classList.remove('hidden');
    qrReceiverStatusBadge.textContent = '接続中...';
    qrReceiverList.innerHTML = `<p class="text-sm text-slate-400">送信元の端末に接続しています...</p>`;
    qrReceivedCount = 0;

    if (window.__peerReadyPromise) {
        await window.__peerReadyPromise;
    }
    if (typeof window.Peer === 'undefined') {
        qrReceiverStatusBadge.textContent = 'エラー';
        qrReceiverList.innerHTML = `<p class="text-sm text-rose-300">PeerJSを読み込めませんでした。</p>`;
        return;
    }

    if (qrClientPeer) {
        try {
            qrClientPeer.destroy();
        } catch (_) {}
        qrClientPeer = null;
    }

    qrClientPeer = new Peer(undefined, {
        config: {
            iceServers: [
                { urls: 'stun:stun.l.google.com:19302' },
                { urls: 'stun:stun1.l.google.com:19302' },
                { urls: 'stun:stun2.l.google.com:19302' }
            ]
        },
        debug: 1
    });

    qrClientPeer.on('open', () => {
        const conn = qrClientPeer.connect(hostPeerId, { reliable: true });

        conn.on('open', () => {
            qrReceiverStatusBadge.textContent = '受信待機中...';
        });

        conn.on('data', (data) => {
            if (data.type === 'file-header') {
                qrIncomingHeader = data;
                qrIncomingChunks = [];
                qrIncomingBytes = 0;
                qrReceiverProgressWrap.classList.remove('hidden');
                qrReceiverFileName.textContent = data.name;
                qrReceiverBar.style.width = '0%';
                qrReceiverPercent.textContent = '0%';
            } else if (data.type === 'file-chunk' && qrIncomingHeader) {
                qrIncomingChunks.push(data.chunk);
                qrIncomingBytes += data.chunk.byteLength;
                const pct = Math.min(100, (qrIncomingBytes / qrIncomingHeader.size) * 100);
                qrReceiverBar.style.width = `${pct.toFixed(1)}%`;
                qrReceiverPercent.textContent = `${pct.toFixed(0)}%`;

                if (qrIncomingBytes >= qrIncomingHeader.size) {
                    const blob = new Blob(qrIncomingChunks, { type: qrIncomingHeader.fileType });
                    if (qrReceivedCount === 0) {
                        qrReceiverList.innerHTML = '';
                    }
                    qrReceivedCount++;
                    qrReceiverList.prepend(createReceivedItemEl(qrIncomingHeader.name, blob, qrIncomingHeader.size, 'QR直接'));
                    qrReceiverStatusBadge.textContent = `${qrReceivedCount} 件受信完了`;
                    showToast(`受信しました: ${qrIncomingHeader.name}`, 'success');
                    qrIncomingHeader = null;
                    qrIncomingChunks = [];
                    setTimeout(() => {
                        qrReceiverProgressWrap.classList.add('hidden');
                    }, 1500);
                }
            }
        });

        conn.on('error', (err) => {
            console.error('QR client conn error:', err);
            qrReceiverStatusBadge.textContent = '接続エラー';
            qrReceiverList.innerHTML = `<p class="text-sm text-rose-300">送信元との接続に失敗しました。</p>`;
        });
    });

    qrClientPeer.on('error', (err) => {
        console.error('QR client peer error:', err);
        qrReceiverStatusBadge.textContent = 'エラー';
        qrReceiverList.innerHTML = `<p class="text-sm text-rose-300">接続エラーが発生しました: ${escapeHtml(err.type)}</p>`;
    });
}

async function sendFilesOverConnection(conn, files, progressEls) {
    for (const file of files) {
        progressEls.wrapEl.classList.remove('hidden');
        progressEls.nameEl.textContent = file.name;
        if (progressEls.statusEl) progressEls.statusEl.textContent = '送信中...';
        progressEls.barEl.style.width = '0%';
        progressEls.percentEl.textContent = '0%';

        conn.send({
            type: 'file-header',
            name: file.name,
            size: file.size,
            fileType: file.type
        });

        let offset = 0;
        while (offset < file.size) {
            const slice = file.slice(offset, offset + CHUNK_SIZE);
            const buffer = await slice.arrayBuffer();
            conn.send({ type: 'file-chunk', chunk: buffer });
            offset += buffer.byteLength;

            const pct = Math.min(100, (offset / file.size) * 100);
            progressEls.barEl.style.width = `${pct.toFixed(1)}%`;
            progressEls.percentEl.textContent = `${pct.toFixed(0)}%`;

            if (offset % (CHUNK_SIZE * 8) === 0) {
                await new Promise((r) => setTimeout(r, 8));
            }
        }

        if (progressEls.statusEl) progressEls.statusEl.textContent = `送信完了: ${file.name}`;
    }
}

// ==========================================
// 4. 6桁番号お預かり・受け取り (Realtime Database)
// ==========================================
function generateSixDigitCode() {
    return String(Math.floor(100000 + Math.random() * 900000));
}

function isExpired(entryData) {
    if (!entryData || !entryData.expiresAt) return true;
    return Date.now() >= Number(entryData.expiresAt);
}

async function deleteExpiredEntry(code) {
    if (!isAdminUser(currentUser) || !rtdb) return;
    try {
        await rtdb.ref(`${RTDB_PATH}/${code}`).remove().catch(() => {});
    } catch (err) {
        console.warn("Expired cleanup error for code:", code, err);
    }
}

async function cleanupExpiredCodes() {
    if (!firebaseReady || !rtdb || !isAdminUser(currentUser)) return;
    try {
        const snap = await rtdb.ref(RTDB_PATH).once('value');
        if (!snap.exists()) return;
        const promises = [];
        snap.forEach((childSnap) => {
            const val = childSnap.val();
            if (isExpired(val)) {
                promises.push(deleteExpiredEntry(childSnap.key));
            }
        });
        await Promise.all(promises);
    } catch (err) {
        console.info("Cleanup skipped:", err);
    }
}

async function reserveUniqueSixDigitCode() {
    for (let attempt = 0; attempt < 10; attempt++) {
        const code = generateSixDigitCode();
        const snap = await rtdb.ref(`${RTDB_PATH}/${code}`).once('value');

        if (!snap.exists()) {
            return code;
        }

        const existing = snap.val();
        if (isExpired(existing)) {
            await deleteExpiredEntry(code);
            return code;
        }
    }
    throw new Error("6桁番号の空きが見つかりませんでした。時間をおいて再試行してください。");
}

function fileToBase64Chunks(file, onProgress) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onprogress = (e) => {
            if (e.lengthComputable && typeof onProgress === 'function') {
                onProgress((e.loaded / e.total) * 50);
            }
        };
        reader.onload = () => {
            const resultStr = String(reader.result || "");
            const commaIndex = resultStr.indexOf(",");
            const base64Body = commaIndex >= 0 ? resultStr.slice(commaIndex + 1) : resultStr;
            const chunks = [];
            for (let i = 0; i < base64Body.length; i += RTDB_CHUNK_CHARS) {
                chunks.push(base64Body.slice(i, i + RTDB_CHUNK_CHARS));
            }
            resolve(chunks);
        };
        reader.onerror = () => reject(new Error("ファイルの読み込みに失敗しました。"));
        reader.readAsDataURL(file);
    });
}

function base64ChunksToBlob(chunks, mimeType) {
    const base64String = Array.isArray(chunks) ? chunks.join("") : String(chunks || "");
    const binaryString = atob(base64String);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
    }
    return new Blob([bytes], { type: mimeType || 'application/octet-stream' });
}

function triggerBlobDownload(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function handleUploadWithSixDigitCode() {
    if (uploadCodeBtn.disabled || googleSignInPromise) return;

    if (!firebaseReady || !rtdb) {
        showToast("Firebaseが初期化されていません。", "error");
        return;
    }

    const file = cloudFileInput.files[0];
    if (!file) {
        showToast("預けるファイルを選択してください。", "error");
        return;
    }

    if (file.size > MAX_RTDB_FILE_BYTES) {
        showToast(`保管（6桁番号）は5MB以下に対応しています（選択: ${formatBytes(file.size)}）。大きなファイルは「接続」モードをお試しください。`, "error");
        return;
    }

    uploadCodeBtn.disabled = true;

    try {
        let user = currentUser;
        if (!user) {
            user = await signInWithGoogleForUpload();
            if (!user) return;
        }

        if (!isAdminUser(user)) {
            showToast("アップロード許可UIDと一致しません。", "error");
            return;
        }

        cloudUploadProgressWrap.classList.remove('hidden');
        cloudUploadStatusText.textContent = "ファイルを変換中...";
        cloudUploadPercent.textContent = "10%";
        cloudUploadBar.style.width = "10%";

        const chunks = await fileToBase64Chunks(file, (pct) => {
            cloudUploadBar.style.width = `${pct.toFixed(0)}%`;
            cloudUploadPercent.textContent = `${pct.toFixed(0)}%`;
        });

        cloudUploadStatusText.textContent = "6桁番号を発行・保存中...";
        cloudUploadBar.style.width = "65%";
        cloudUploadPercent.textContent = "65%";

        const code = await reserveUniqueSixDigitCode();
        const now = Date.now();
        const expiresAt = now + EXPIRATION_MS;

        await rtdb.ref(`${RTDB_PATH}/${code}`).set({
            code,
            fileName: file.name,
            fileSize: file.size,
            fileType: file.type || 'application/octet-stream',
            chunks,
            createdAt: now,
            expiresAt,
            ownerUid: user.uid
        });

        cloudUploadBar.style.width = "100%";
        cloudUploadPercent.textContent = "100%";

        const expDate = new Date(expiresAt);
        const expFormatted = `${expDate.getMonth() + 1}/${expDate.getDate()} ${String(expDate.getHours()).padStart(2, '0')}:${String(expDate.getMinutes()).padStart(2, '0')}`;

        issuedCodeText.textContent = code;
        issuedExpireText.textContent = `自動消滅予定: ${expFormatted}（48時間後）`;
        issuedCodeBox.classList.remove('hidden');
        cloudUploadStatusText.textContent = "お預かり完了！";

        showToast(`6桁番号「${code}」を発行しました（48時間有効）`, "success");
        cloudFileInput.value = "";
        loadIssuedHistory();
    } catch (err) {
        console.error("RTDB upload error:", err);
        showToast("お預かりに失敗しました: " + (err.message || err), "error");
        cloudUploadStatusText.textContent = "エラーが発生しました";
    } finally {
        uploadCodeBtn.disabled = false;
        setTimeout(() => {
            cloudUploadProgressWrap.classList.add('hidden');
        }, 2500);
    }
}

async function handlePickupBySixDigitCode() {
    if (!firebaseReady || !rtdb) {
        showToast("Firebaseが初期化されていません。", "error");
        return;
    }

    const code = pickupCodeInput.value.trim();
    if (!/^\d{6}$/.test(code)) {
        showToast("半角数字6桁の番号を入力してください。", "error");
        return;
    }

    pickupCodeBtn.disabled = true;
    pickupResultArea.innerHTML = `<p class="text-sm text-slate-400">番号「${escapeHtml(code)}」を確認中...</p>`;

    try {
        const snap = await rtdb.ref(`${RTDB_PATH}/${code}`).once('value');

        if (!snap.exists()) {
            pickupResultArea.innerHTML = `<p class="text-sm text-rose-300">該当するファイルが見つかりません（番号違い、または48時間経過で消滅済み）。</p>`;
            return;
        }

        const data = snap.val();
        if (isExpired(data)) {
            await deleteExpiredEntry(code);
            pickupResultArea.innerHTML = `<p class="text-sm text-amber-300">この6桁番号は有効期限（48時間）を過ぎたため消滅しました。</p>`;
            return;
        }

        const remainingHours = Math.max(0, Math.ceil((data.expiresAt - Date.now()) / (1000 * 60 * 60)));

        pickupResultArea.innerHTML = `
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-slate-900 border border-teal-500/30 rounded-xl">
                <div class="min-w-0">
                    <p class="text-sm sm:text-base font-semibold text-slate-200 truncate">${escapeHtml(data.fileName)}</p>
                    <p class="text-xs text-slate-400 font-mono mt-0.5">
                        ${formatBytes(data.fileSize)} ・ 残り約${remainingHours}時間で自動消滅
                    </p>
                </div>
                <button id="downloadCloudFileBtn" type="button"
                    class="w-full sm:w-auto shrink-0 px-4 py-2.5 bg-gradient-to-r from-teal-600 to-blue-600 hover:from-teal-500 hover:to-blue-500 text-white rounded-lg text-sm font-semibold transition flex items-center justify-center gap-1.5 shadow">
                    <i class="fa-solid fa-download"></i> ダウンロード
                </button>
            </div>
        `;

        document.getElementById('downloadCloudFileBtn').addEventListener('click', () => {
            try {
                const blob = base64ChunksToBlob(data.chunks, data.fileType);
                addStorageReceivedFile(data.fileName, blob, data.fileSize, `6桁:${code}`);
                triggerBlobDownload(blob, data.fileName);
                showToast(`リストに追加してダウンロードしました: ${data.fileName}`, "success");
            } catch (dlErr) {
                console.error("Decode error:", dlErr);
                showToast("復元に失敗しました: " + dlErr.message, "error");
            }
        });
    } catch (err) {
        console.error("Pickup error:", err);
        pickupResultArea.innerHTML = `<p class="text-sm text-rose-300">確認中にエラーが発生しました。</p>`;
    } finally {
        pickupCodeBtn.disabled = false;
    }
}

// ==========================================
// 5. WebRTC P2P Logic (Connect Mode)
// ==========================================
async function initPeer(forceReloadScript = false) {
    updateStatus('connecting', 'サーバーに接続中...');
    myPeerIdEl.textContent = '接続中...';

    if (forceReloadScript && typeof window.loadPeerJSWithFallback === 'function') {
        window.__peerReadyPromise = window.loadPeerJSWithFallback();
    }

    if (window.__peerReadyPromise) {
        await window.__peerReadyPromise;
    }

    if (typeof window.Peer === 'undefined') {
        peerInitialized = false;
        myPeerIdEl.textContent = '読み込み失敗';
        qrcodeEl.innerHTML = `<span class="text-xs text-rose-500 text-center px-2">PeerJSを読み込めませんでした</span>`;
        updateStatus('disconnected', 'PeerJS読み込み失敗');
        showToast('PeerJSの読み込みに失敗しました。通信制限や拡張機能を確認して「再接続」を押してください。', 'error');
        return;
    }

    if (peer) {
        try {
            peer.destroy();
        } catch (_) {}
        peer = null;
    }

    const shortId = 'drop-' + Math.random().toString(36).substring(2, 8);

    peer = new Peer(shortId, {
        config: {
            iceServers: [
                { urls: 'stun:stun.l.google.com:19302' },
                { urls: 'stun:stun1.l.google.com:19302' },
                { urls: 'stun:stun2.l.google.com:19302' }
            ]
        },
        debug: 1
    });

    peer.on('open', (id) => {
        myId = id;
        myPeerIdEl.textContent = id;
        updateStatus('ready', '待機中 (接続準備完了)');
        generateQRCode(id);
        checkUrlParameters();
    });

    peer.on('connection', (conn) => {
        handleConnection(conn);
    });

    peer.on('error', (err) => {
        console.error("PeerJS Error:", err);
        if (err.type === 'peer-not-found') {
            showToast('指定されたIDが見つかりません。IDを確認してください。', 'error');
        } else if (err.type === 'unavailable-id') {
            showToast('IDが重複しました。再接続します。', 'error');
            initPeer(false);
        } else {
            showToast('接続エラーが発生しました: ' + err.type, 'error');
        }
        updateStatus('ready', '待機中');
    });

    peer.on('disconnected', () => {
        updateStatus('disconnected', 'サーバーから切断されました');
    });
}

function updateStatus(state, text) {
    statusText.textContent = text;
    statusDot.className = 'w-2 h-2 rounded-full ';
    const base = 'items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all duration-300 border ';
    const visibility = currentView === 'connect' ? 'flex ' : 'hidden ';

    if (state === 'connecting') {
        statusDot.className += 'bg-amber-400 animate-pulse';
        statusBadge.className = visibility + base + 'bg-amber-500/10 border-amber-500/30 text-amber-300';
    } else if (state === 'ready') {
        statusDot.className += 'bg-teal-400';
        statusBadge.className = visibility + base + 'bg-teal-500/10 border-teal-500/30 text-teal-300';
    } else if (state === 'connected') {
        statusDot.className += 'bg-emerald-400 animate-pulse';
        statusBadge.className = visibility + base + 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300';
    } else {
        statusDot.className += 'bg-rose-400';
        statusBadge.className = visibility + base + 'bg-rose-500/10 border-rose-500/30 text-rose-300';
    }
}

function generateQRCode(peerId) {
    qrcodeEl.innerHTML = "";
    if (typeof window.QRCode === 'undefined') {
        qrcodeEl.innerHTML = `<span class="text-xs text-rose-500">QR生成失敗</span>`;
        return;
    }
    const cleanUrl = window.location.protocol + '//' + window.location.host + window.location.pathname;
    const connectUrl = `${cleanUrl}?peer=${peerId}`;

    new QRCode(qrcodeEl, {
        text: connectUrl,
        width: 140,
        height: 140,
        colorDark: "#0d9488",
        colorLight: "#ffffff",
        correctLevel: QRCode.CorrectLevel.M
    });
}

function checkUrlParameters() {
    const urlParams = new URLSearchParams(window.location.search);
    const targetParam = urlParams.get('peer');
    if (targetParam && targetParam !== myId) {
        targetPeerIdInput.value = targetParam;
        showToast(`相手 (ID: ${targetParam}) に自動接続中...`, 'info');
        connectToPeer(targetParam);
    }
}

function connectToPeer(targetId) {
    if (!peer || typeof window.Peer === 'undefined') {
        showToast('P2P接続の準備ができていません。「再接続」をお試しください。', 'error');
        return;
    }
    if (!targetId) {
        showToast('接続先のPeer IDを入力してください', 'error');
        return;
    }
    if (targetId === myId) {
        showToast('自分の端末には接続できません', 'error');
        return;
    }

    updateStatus('connecting', '相手に接続試行中...');
    const conn = peer.connect(targetId, { reliable: true });
    handleConnection(conn);
}

function handleConnection(conn) {
    if (activeConn) {
        activeConn.close();
    }

    activeConn = conn;

    activeConn.on('open', () => {
        updateStatus('connected', '接続済み');
        remotePeerIdDisplay.textContent = activeConn.peer;
        activePeerCard.classList.remove('hidden');
        showToast(`接続成功: ${activeConn.peer}`, 'success');
    });

    activeConn.on('data', (data) => {
        handleIncomingData(data);
    });

    activeConn.on('close', () => {
        showToast('接続が切断されました', 'info');
        activeConn = null;
        activePeerCard.classList.add('hidden');
        updateStatus('ready', '待機中');
    });

    activeConn.on('error', (err) => {
        showToast('データ接続エラー: ' + err, 'error');
    });
}

function handleIncomingData(data) {
    if (data.type === 'file-header') {
        incomingFileInfo = data;
        incomingChunks = [];
        receivedBytes = 0;

        transferProgressContainer.classList.remove('hidden');
        transferFileName.textContent = data.name;
        transferStatusText.textContent = '受信中...';
        updateProgress(0);
    } else if (data.type === 'file-chunk') {
        incomingChunks.push(data.chunk);
        receivedBytes += data.chunk.byteLength;

        const progress = (receivedBytes / incomingFileInfo.size) * 100;
        updateProgress(progress);

        if (receivedBytes >= incomingFileInfo.size) {
            const fileBlob = new Blob(incomingChunks, { type: incomingFileInfo.fileType });
            addP2PReceivedFile(incomingFileInfo.name, fileBlob, incomingFileInfo.size, 'P2P');

            showToast(`ファイルを受信しました: ${incomingFileInfo.name}`, 'success');
            transferStatusText.textContent = '完了';
            setTimeout(() => {
                transferProgressContainer.classList.add('hidden');
            }, 2000);

            incomingFileInfo = null;
            incomingChunks = [];
        }
    }
}

async function sendFiles(files) {
    if (!activeConn || !activeConn.open) {
        showToast('先に相手の端末へ接続してください', 'error');
        return;
    }

    await sendFilesOverConnection(activeConn, Array.from(files), {
        wrapEl: transferProgressContainer,
        nameEl: transferFileName,
        percentEl: transferPercentage,
        barEl: transferProgressBar,
        statusEl: transferStatusText
    });

    showToast('送信完了しました', 'success');
    setTimeout(() => {
        transferProgressContainer.classList.add('hidden');
    }, 2000);
}

function updateProgress(percent) {
    transferProgressBar.style.width = `${Math.min(percent, 100).toFixed(1)}%`;
    transferPercentage.textContent = `${Math.min(percent, 100).toFixed(0)}%`;
}

function createReceivedItemEl(name, blob, size, sourceLabel, options = {}) {
    const fileUrl = URL.createObjectURL(blob);
    const isImage = blob.type && blob.type.startsWith('image/');
    const showDelete = Boolean(options.onDelete);

    const item = document.createElement('div');
    item.className = 'flex items-center justify-between gap-2 p-3 bg-slate-950/80 border border-slate-800 rounded-xl hover:border-slate-700 transition shadow-md';

    item.innerHTML = `
        <div class="flex items-center gap-3 overflow-hidden mr-1">
            <div class="w-11 h-11 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0 text-teal-400 overflow-hidden">
                ${isImage ? `<img src="${fileUrl}" class="w-full h-full object-cover">` : '<i class="fa-solid fa-file-lines text-lg"></i>'}
            </div>
            <div class="truncate">
                <p class="text-xs font-semibold text-slate-200 truncate">${escapeHtml(name)}</p>
                <p class="text-[10px] text-slate-500 font-mono mt-0.5">${formatBytes(size)} ・ ${escapeHtml(sourceLabel)}</p>
            </div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
            <a href="${fileUrl}" download="${escapeHtml(name)}" class="px-3 py-1.5 bg-gradient-to-r from-teal-600 to-blue-600 hover:from-teal-500 hover:to-blue-500 text-white rounded-lg text-xs font-semibold transition flex items-center gap-1.5 shadow-md active:scale-95">
                <i class="fa-solid fa-download"></i> ダウンロード
            </a>
            ${showDelete ? `
                <button type="button" class="delete-received-btn px-2.5 py-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 rounded-lg text-xs transition active:scale-95 flex items-center gap-1" title="一覧から削除">
                    <i class="fa-regular fa-trash-can"></i> 削除
                </button>
            ` : ''}
        </div>
    `;

    if (showDelete) {
        const delBtn = item.querySelector('.delete-received-btn');
        delBtn.addEventListener('click', () => {
            URL.revokeObjectURL(fileUrl);
            item.remove();
            options.onDelete();
        });
    }

    return item;
}

function addP2PReceivedFile(name, blob, size, sourceLabel = 'P2P') {
    p2pEmptyReceivedState.classList.add('hidden');
    p2pReceivedCount++;
    p2pReceivedCountBadge.textContent = `${p2pReceivedCount} 件`;
    p2pReceivedFilesList.prepend(createReceivedItemEl(name, blob, size, sourceLabel));
}

function addStorageReceivedFile(name, blob, size, sourceLabel = '保管') {
    storageEmptyReceivedState.classList.add('hidden');
    storageReceivedCount++;
    storageReceivedCountBadge.textContent = `${storageReceivedCount} 件`;

    const itemEl = createReceivedItemEl(name, blob, size, sourceLabel, {
        onDelete: () => {
            storageReceivedCount = Math.max(0, storageReceivedCount - 1);
            storageReceivedCountBadge.textContent = `${storageReceivedCount} 件`;
            if (storageReceivedCount === 0) {
                storageEmptyReceivedState.classList.remove('hidden');
            }
            showToast(`一覧から削除しました: ${name}`, 'info');
        }
    });

    storageReceivedFilesList.prepend(itemEl);
}

function copyTextToClipboard(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => {
            showToast(successMsg, 'success');
        }).catch(() => fallbackCopy(text, successMsg));
    } else {
        fallbackCopy(text, successMsg);
    }
}

function fallbackCopy(text, successMsg) {
    const tempInput = document.createElement('input');
    tempInput.value = text;
    document.body.appendChild(tempInput);
    tempInput.select();
    document.execCommand('copy');
    document.body.removeChild(tempInput);
    showToast(successMsg, 'success');
}

function setupEventListeners() {
    // Navigation
    selectConnectBtn.addEventListener('click', () => switchView('connect'));
    selectStorageBtn.addEventListener('click', () => switchView('storage'));
    selectQrBtn.addEventListener('click', () => switchView('qr'));
    backToMenuBtn.addEventListener('click', () => switchView('landing'));
    homeLogoBtn.addEventListener('click', () => switchView('landing'));

    // QR Direct P2P Events
    qrDropZone.addEventListener('click', () => qrFileInput.click());
    qrDropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        qrDropZone.classList.add('border-emerald-500', 'bg-emerald-500/10');
    });
    ['dragleave', 'dragend'].forEach((type) => {
        qrDropZone.addEventListener(type, () => {
            qrDropZone.classList.remove('border-emerald-500', 'bg-emerald-500/10');
        });
    });
    qrDropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        qrDropZone.classList.remove('border-emerald-500', 'bg-emerald-500/10');
        if (e.dataTransfer.files.length > 0) {
            addFilesToQrQueue(e.dataTransfer.files);
        }
    });
    qrFileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            addFilesToQrQueue(e.target.files);
            e.target.value = '';
        }
    });
    clearQrQueueBtn.addEventListener('click', clearQrQueue);
    generateQrDropBtn.addEventListener('click', handleGenerateQrDirectSession);
    copyQrDropUrlBtn.addEventListener('click', () => {
        if (!qrDropUrlInput.value) return;
        copyTextToClipboard(qrDropUrlInput.value, 'QR用URLをコピーしました！');
    });

    // Storage QR Modal
    storageQrBtn.addEventListener('click', openStorageQrModal);
    closeStorageQrBtn.addEventListener('click', closeStorageQrModal);
    storageQrModal.addEventListener('click', (e) => {
        if (e.target === storageQrModal) closeStorageQrModal();
    });
    copyStorageUrlBtn.addEventListener('click', () => {
        copyTextToClipboard(STORAGE_SHARE_URL, 'AirBridgeのURLをコピーしました！');
    });

    // P2P Events
    copyIdBtn.addEventListener('click', () => {
        if (!myId) return;
        const cleanUrl = window.location.protocol + '//' + window.location.host + window.location.pathname;
        const shareUrl = `${cleanUrl}?peer=${myId}`;
        copyTextToClipboard(shareUrl, '接続用リンクをコピーしました！');
    });

    refreshIdBtn.addEventListener('click', () => {
        peerInitialized = true;
        initPeer(true);
    });

    connectBtn.addEventListener('click', () => {
        const targetId = targetPeerIdInput.value.trim();
        connectToPeer(targetId);
    });

    disconnectBtn.addEventListener('click', () => {
        if (activeConn) {
            activeConn.close();
        }
    });

    dropZone.addEventListener('click', () => fileInput.click());

    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('border-teal-500', 'bg-teal-500/10');
    });

    ['dragleave', 'dragend'].forEach(type => {
        dropZone.addEventListener(type, () => {
            dropZone.classList.remove('border-teal-500', 'bg-teal-500/10');
        });
    });

    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('border-teal-500', 'bg-teal-500/10');
        if (e.dataTransfer.files.length > 0) {
            sendFiles(e.dataTransfer.files);
        }
    });

    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            sendFiles(e.target.files);
        }
    });

    // Google Auth & 6-Digit Code Events
    googleLoginBtn.addEventListener('click', signInWithGoogleForUpload);
    googleLogoutBtn.addEventListener('click', signOutGoogle);
    uploadCodeBtn.addEventListener('click', handleUploadWithSixDigitCode);
    refreshHistoryBtn.addEventListener('click', loadIssuedHistory);

    copyCodeBtn.addEventListener('click', () => {
        const code = issuedCodeText.textContent.trim();
        if (/^\d{6}$/.test(code)) {
            copyTextToClipboard(code, `6桁番号「${code}」をコピーしました！`);
        }
    });

    pickupCodeInput.addEventListener('input', (e) => {
        e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6);
    });

    pickupCodeInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            handlePickupBySixDigitCode();
        }
    });

    pickupCodeBtn.addEventListener('click', handlePickupBySixDigitCode);
}

function formatBytes(bytes, decimals = 1) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (m) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    })[m]);
}