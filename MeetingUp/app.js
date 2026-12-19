import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { getDatabase, ref, set, onValue, push, remove, update, get } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";

const APP_SHARE_URL = "https://hinatabokko-jp.github.io/hinatabokko-app2/MeetingUpApp.html";

const firebaseConfig = {
    apiKey: "AIzaSyD7zMaJys6IGRN1gV0cPEQveVO6Oq7hNlM",
    authDomain: "meetingupapp-99624.firebaseapp.com",
    databaseURL: "https://meetingupapp-99624-default-rtdb.firebaseio.com",
    projectId: "meetingupapp-99624",
    storageBucket: "meetingupapp-99624.firebasestorage.app",
    messagingSenderId: "675238703207",
    appId: "1:675238703207:web:64a2d64c1e33340e47e4c2",
    measurementId: "G-7Q2KK5ZDB1"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

const TILE_COLOR_MAP = {
    indigo: "from-indigo-600/90 to-blue-700/90 border-indigo-400/20",
    purple: "from-purple-600/90 to-fuchsia-700/90 border-purple-400/20",
    pink: "from-pink-600/90 to-rose-700/90 border-pink-400/20",
    emerald: "from-emerald-600/90 to-teal-700/90 border-emerald-400/20",
    amber: "from-amber-600/90 to-orange-700/90 border-amber-400/20",
    cyan: "from-cyan-600/90 to-sky-700/90 border-cyan-400/20"
};

const STATE = {
    currentUser: null,
    currentRoomId: null,
    currentRoom: null,
    rooms: {},
    pendingRoomId: null,
    selectedTileColor: "indigo",
    editingTileColor: "indigo",
    editingMessageKey: null,
    targetMode: "auto", // "auto" | "peer" | "destination"
    isShowingDestination: false,
    roomUnsubscribe: null,
    chatUnsubscribe: null,
    watchPositionId: null,
    myLocation: null,
    heading: 0,
    isCompassActive: false,
    users: [],
    chatMessages: {},
    accessRestricted: false
};

document.addEventListener("DOMContentLoaded", () => {
    initApp();
});

function initApp() {
    signInAnonymously(auth).then(() => {
        setupInitialData();
        checkLocalStoredUser();
    }).catch(err => {
        console.error("Firebase Auth Error:", err);
        setupInitialData();
        checkLocalStoredUser();
    });
    bindEvents();
}

function checkLocalStoredUser() {
    const savedNickname = localStorage.getItem("meetingup_nickname");
    const savedUid = localStorage.getItem("meetingup_uid");

    if (savedNickname) {
        document.getElementById("inputNickname").value = savedNickname;
    }
    if (savedUid) {
        document.getElementById("inputUidPassword").value = savedUid;
    } else {
        const newUid = "UID_" + Math.random().toString(36).substring(2, 9).toUpperCase();
        document.getElementById("inputUidPassword").value = newUid;
        localStorage.setItem("meetingup_uid", newUid);
    }
}

function setupInitialData() {
    const roomsRef = ref(db, "rooms");
    onValue(roomsRef, (snapshot) => {
        const data = snapshot.val() || {};
        STATE.rooms = data;
        renderRoomTiles();
        if (!document.getElementById("adminModal").classList.contains("hidden")) {
            renderAdminRooms();
        }
    });

    const usersRef = ref(db, "users");
    onValue(usersRef, (snapshot) => {
        const data = snapshot.val();
        if (data) {
            STATE.users = Object.keys(data).map(key => ({ uid: key, ...data[key] }));
        } else {
            STATE.users = [];
        }
    });

    const settingsRef = ref(db, "system/accessRestricted");
    onValue(settingsRef, (snapshot) => {
        STATE.accessRestricted = snapshot.val() || false;
        const toggle = document.getElementById("toggleAccessRestriction");
        if (toggle) toggle.checked = STATE.accessRestricted;
    });
}

function subscribeToRoom(roomId) {
    if (STATE.roomUnsubscribe) {
        STATE.roomUnsubscribe();
        STATE.roomUnsubscribe = null;
    }
    if (STATE.chatUnsubscribe) {
        STATE.chatUnsubscribe();
        STATE.chatUnsubscribe = null;
    }

    const roomRef = ref(db, `rooms/${roomId}`);
    STATE.roomUnsubscribe = onValue(roomRef, (snapshot) => {
        const data = snapshot.val();
        if (!data) {
            handleForcedLeave("ルームが削除されました");
            return;
        }
        STATE.currentRoom = { id: roomId, ...data };

        if (STATE.currentUser && !document.getElementById("activeRoomSection").classList.contains("hidden")) {
            updateRoomUI();
            updateProximityDisplay();
            const members = STATE.currentRoom.members || {};
            if (!members[STATE.currentUser.uid] && !STATE.currentUser.isAdmin) {
                handleForcedLeave();
            }
        }
    });

    const chatRef = ref(db, `rooms/${roomId}/messages`);
    STATE.chatUnsubscribe = onValue(chatRef, (snapshot) => {
        const data = snapshot.val();
        STATE.chatMessages = data || {};
        renderChatMessages();
        if (!document.getElementById("adminModal").classList.contains("hidden")) {
            renderAdminMessages();
        }
    });
}

function bindEvents() {
    document.getElementById("btnLogin").addEventListener("click", () => handleLogin(false));
    document.getElementById("btnUserMenu").addEventListener("click", handleLeaveRoom);
    document.getElementById("btnSettingsModal").addEventListener("click", openSettingsModal);
    document.getElementById("btnCloseSettings").addEventListener("click", () => hideModal("settingsModal"));

    // Home: My Location Modal
    document.getElementById("btnMyLocationModal").addEventListener("click", openMyLocationModal);
    document.getElementById("btnCloseMyLocation").addEventListener("click", () => hideModal("myLocationModal"));
    document.getElementById("btnRefreshMyLocation").addEventListener("click", fetchMyLocationForModal);
    document.getElementById("btnCopyMyCoords").addEventListener("click", copyMyCoordsToClipboard);
    document.getElementById("btnOpenGoogleMapMyLoc").addEventListener("click", openGoogleMapWithMyCoords);
    document.getElementById("btnShareMyLocationLine").addEventListener("click", shareMyLocationToLine);

    // Home: Share App Modal
    document.getElementById("btnShareAppModal").addEventListener("click", () => showModal("shareAppModal"));
    document.getElementById("btnCloseShareApp").addEventListener("click", () => hideModal("shareAppModal"));
    document.getElementById("btnCopyAppUrl").addEventListener("click", copyAppUrlToClipboard);
    document.getElementById("btnLaunchLineApp").addEventListener("click", openLineAppForShare);

    // Room creation UI
    document.getElementById("btnToggleCreateRoom").addEventListener("click", () => {
        document.getElementById("createRoomPanel").classList.toggle("hidden");
    });
    document.getElementById("btnCloseCreateRoom").addEventListener("click", () => {
        document.getElementById("createRoomPanel").classList.add("hidden");
    });
    document.querySelectorAll(".tile-color-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            document.querySelectorAll(".tile-color-btn").forEach(b => b.classList.remove("ring-2", "ring-white"));
            btn.classList.add("ring-2", "ring-white");
            STATE.selectedTileColor = btn.dataset.color;
        });
    });
    document.getElementById("btnCreateRoom").addEventListener("click", handleCreateRoom);

    // Coordinate paste & current location helpers
    document.getElementById("inputNewDestCoordsPaste").addEventListener("input", (e) => {
        applyPastedCoords(e.target.value, "inputNewDestLat", "inputNewDestLng");
    });
    document.getElementById("editDestCoordsPaste").addEventListener("input", (e) => {
        applyPastedCoords(e.target.value, "editDestLatInput", "editDestLngInput");
    });
    document.getElementById("btnNewUseCurrentLoc").addEventListener("click", () => {
        setCurrentLocationToInputs("inputNewDestLat", "inputNewDestLng", "inputNewDestCoordsPaste");
    });
    document.getElementById("btnEditUseCurrentLoc").addEventListener("click", () => {
        setCurrentLocationToInputs("editDestLatInput", "editDestLngInput", "editDestCoordsPaste");
    });
    document.getElementById("btnClearDest").addEventListener("click", () => {
        document.getElementById("editDestNameInput").value = "";
        document.getElementById("editDestCoordsPaste").value = "";
        document.getElementById("editDestLatInput").value = "";
        document.getElementById("editDestLngInput").value = "";
        showToast("目的地入力欄をクリアしました");
    });

    // Target mode switch & target location modal
    document.getElementById("btnSwitchTargetMode").addEventListener("click", toggleTargetMode);
    document.getElementById("btnShowPeerLocation").addEventListener("click", openPeerLocationModal);
    document.getElementById("btnClosePeerLocation").addEventListener("click", () => hideModal("peerLocationModal"));
    document.getElementById("btnCopyPeerCoords").addEventListener("click", copyPeerCoordsToClipboard);
    document.getElementById("btnOpenGoogleMapPeer").addEventListener("click", openGoogleMapWithPeerCoords);

    // Room passcode modal
    document.getElementById("btnCloseRoomPass").addEventListener("click", () => {
        STATE.pendingRoomId = null;
        hideModal("roomPassModal");
    });
    document.getElementById("btnSubmitRoomPass").addEventListener("click", handleSubmitRoomPass);

    // Room edit modal
    document.getElementById("btnEditRoom").addEventListener("click", openEditRoomModal);
    document.getElementById("btnCloseEditRoom").addEventListener("click", () => hideModal("editRoomModal"));
    document.querySelectorAll(".edit-tile-color-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            document.querySelectorAll(".edit-tile-color-btn").forEach(b => b.classList.remove("ring-2", "ring-white"));
            btn.classList.add("ring-2", "ring-white");
            STATE.editingTileColor = btn.dataset.color;
        });
    });
    document.getElementById("btnSaveRoomEdit").addEventListener("click", handleSaveRoomEdit);
    document.getElementById("btnDeleteRoomInModal").addEventListener("click", handleDeleteCurrentRoom);

    // Chat message edit modal
    document.getElementById("btnCloseEditMessage").addEventListener("click", closeEditMessageModal);
    document.getElementById("btnCancelEditMessage").addEventListener("click", closeEditMessageModal);
    document.getElementById("btnSaveEditMessage").addEventListener("click", handleSaveEditMessage);

    document.getElementById("btnOpenAdminFromModal").addEventListener("click", () => {
        hideModal("settingsModal");
        document.getElementById("inputAdminPasscode").value = "";
        showModal("adminPassModal");
    });

    document.getElementById("btnCloseAdminPass").addEventListener("click", () => hideModal("adminPassModal"));
    document.getElementById("btnSubmitAdminPass").addEventListener("click", () => {
        const pass = document.getElementById("inputAdminPasscode").value.trim();
        if (pass === "0813") {
            hideModal("adminPassModal");
            openAdminDashboard();
        } else {
            showToast("あいことばが違います");
        }
    });

    document.getElementById("btnSaveProfile").addEventListener("click", handleSaveProfile);
    document.getElementById("btnCopyUid").addEventListener("click", copyUidToClipboard);
    document.getElementById("btnToggleGps").addEventListener("click", toggleGpsSharing);
    document.getElementById("btnToggleCompass").addEventListener("click", toggleCompass);
    document.getElementById("btnSendMessage").addEventListener("click", handleSendMessage);

    document.getElementById("btnCloseAdmin").addEventListener("click", () => hideModal("adminModal"));
    document.getElementById("toggleAccessRestriction").addEventListener("change", handleToggleAccessRestriction);
}

function setHomeHeaderButtonsVisible(visible) {
    const locBtn = document.getElementById("btnMyLocationModal");
    const shareBtn = document.getElementById("btnShareAppModal");
    if (locBtn) locBtn.classList.toggle("hidden", !visible);
    if (shareBtn) shareBtn.classList.toggle("hidden", !visible);
}

// Home: My Location Modal Functions
function openMyLocationModal() {
    showModal("myLocationModal");
    fetchMyLocationForModal();
}

function fetchMyLocationForModal() {
    const statusEl = document.getElementById("myLocationStatus");
    const coordsInput = document.getElementById("myCoordsDisplay");

    if (!navigator.geolocation) {
        statusEl.innerText = "位置情報非対応";
        coordsInput.value = "";
        showToast("お使いの端末は位置情報機能に対応していません");
        return;
    }

    statusEl.innerText = "現在地を取得中...";
    coordsInput.value = "";
    coordsInput.placeholder = "位置情報を取得中...";

    navigator.geolocation.getCurrentPosition(
        (pos) => {
            const lat = pos.coords.latitude;
            const lng = pos.coords.longitude;
            STATE.myLocation = { lat, lng };
            coordsInput.value = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
            statusEl.innerText = `取得時刻: ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
        },
        (err) => {
            statusEl.innerText = "取得に失敗しました";
            coordsInput.placeholder = "位置情報未取得";
            showToast("現在地を取得できませんでした: " + err.message);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
}

function copyMyCoordsToClipboard() {
    const coordsInput = document.getElementById("myCoordsDisplay");
    if (!coordsInput.value.trim()) {
        showToast("コピーできる座標がありません");
        return;
    }
    navigator.clipboard.writeText(coordsInput.value.trim()).then(() => {
        showToast("自分の現在座標をコピーしました");
    }).catch(() => {
        showToast("コピーに失敗しました");
    });
}

function openGoogleMapWithMyCoords() {
    const coordsInput = document.getElementById("myCoordsDisplay");
    const rawCoords = coordsInput.value.trim();
    if (!rawCoords) {
        showToast("表示できる座標がありません");
        return;
    }
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(rawCoords)}`;
    window.open(url, "_blank", "noopener,noreferrer");
}

function shareMyLocationToLine() {
    const coordsInput = document.getElementById("myCoordsDisplay");
    const rawCoords = coordsInput.value.trim();
    if (!rawCoords) {
        showToast("共有できる位置情報がありません");
        return;
    }
    const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(rawCoords)}`;
    const shareText = `位置情報を共有
${rawCoords}
${mapUrl}`;
    const lineUrl = `https://line.me/R/msg/text/?${encodeURIComponent(shareText)}`;
    hideModal("myLocationModal");
    window.open(lineUrl, "_blank", "noopener,noreferrer");
}

// Home: Share App Modal Functions
function copyAppUrlToClipboard() {
    navigator.clipboard.writeText(APP_SHARE_URL).then(() => {
        showToast("アプリのURLをコピーしました");
    }).catch(() => {
        showToast("コピーに失敗しました");
    });
}

function openLineAppForShare() {
    const shareText = `位置情報共有アプリ MEETING UP
${APP_SHARE_URL}`;
    const lineUrl = `https://line.me/R/msg/text/?${encodeURIComponent(shareText)}`;
    window.open(lineUrl, "_blank", "noopener,noreferrer");
}

function applyPastedCoords(rawText, latInputId, lngInputId) {
    const matches = String(rawText).match(/-?\d+(?:\.\d+)?/g);
    if (matches && matches.length >= 2) {
        const lat = parseFloat(matches[0]);
        const lng = parseFloat(matches[1]);
        if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
            document.getElementById(latInputId).value = String(lat);
            document.getElementById(lngInputId).value = String(lng);
        }
    }
}

function setCurrentLocationToInputs(latInputId, lngInputId, pasteInputId) {
    if (STATE.myLocation) {
        const lat = STATE.myLocation.lat.toFixed(6);
        const lng = STATE.myLocation.lng.toFixed(6);
        document.getElementById(latInputId).value = lat;
        document.getElementById(lngInputId).value = lng;
        if (pasteInputId) document.getElementById(pasteInputId).value = `${lat}, ${lng}`;
        showToast("現在地の座標をセットしました");
        return;
    }
    if (!navigator.geolocation) {
        showToast("位置情報に対応していません");
        return;
    }
    navigator.geolocation.getCurrentPosition(
        (pos) => {
            const lat = pos.coords.latitude.toFixed(6);
            const lng = pos.coords.longitude.toFixed(6);
            STATE.myLocation = { lat: pos.coords.latitude, lng: pos.coords.longitude };
            document.getElementById(latInputId).value = lat;
            document.getElementById(lngInputId).value = lng;
            if (pasteInputId) document.getElementById(pasteInputId).value = `${lat}, ${lng}`;
            showToast("現在地の座標をセットしました");
        },
        (err) => showToast("現在地を取得できませんでした: " + err.message),
        { enableHighAccuracy: true, timeout: 8000 }
    );
}

function parseDestinationFromInputs(nameId, latId, lngId) {
    const name = document.getElementById(nameId).value.trim();
    const latRaw = document.getElementById(latId).value.trim();
    const lngRaw = document.getElementById(lngId).value.trim();
    if (!latRaw && !lngRaw && !name) return null;

    const lat = parseFloat(latRaw);
    const lng = parseFloat(lngRaw);
    if (Number.isNaN(lat) || Number.isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        return { invalid: true };
    }
    return { name: name || "設定された目的地", lat, lng };
}

function toggleTargetMode() {
    STATE.targetMode = STATE.isShowingDestination ? "peer" : "destination";
    updateProximityDisplay();
}

function openPeerLocationModal() {
    if (!STATE.currentRoom || !STATE.currentUser) return;

    const modalTitleEl = document.getElementById("peerLocationModalTitle");
    const targetNameEl = document.getElementById("peerLocationTargetName");
    const updatedAtEl = document.getElementById("peerLocationUpdatedAt");
    const coordsInput = document.getElementById("peerCoordsDisplay");

    const dest = STATE.currentRoom.destination;
    const hasDest = Boolean(dest && typeof dest.lat === "number" && typeof dest.lng === "number");

    if (STATE.isShowingDestination && hasDest) {
        modalTitleEl.innerHTML = '<i class="fa-solid fa-map-pin text-emerald-400 mr-2"></i>目的地の座標';
        targetNameEl.innerText = `目的地: ${dest.name || "設定された目的地"}`;
        updatedAtEl.innerText = "ルーム設定の目的地座標";
        coordsInput.value = `${dest.lat.toFixed(6)}, ${dest.lng.toFixed(6)}`;
        showModal("peerLocationModal");
        return;
    }

    modalTitleEl.innerHTML = '<i class="fa-solid fa-map-pin text-emerald-400 mr-2"></i>相手の現在座標';
    const locations = STATE.currentRoom.locations || {};
    const otherUids = Object.keys(locations).filter(uid => uid !== STATE.currentUser.uid);

    if (otherUids.length === 0) {
        targetNameEl.innerText = "相手: 位置情報未共有";
        updatedAtEl.innerText = "取得時刻: --";
        coordsInput.value = "";
        showModal("peerLocationModal");
        return;
    }

    const targetUid = otherUids[0];
    const targetLoc = locations[targetUid];
    const targetName = getNicknameByUid(targetUid);

    targetNameEl.innerText = `相手: ${targetName} さん`;
    if (typeof targetLoc.lat === "number" && typeof targetLoc.lng === "number") {
        const latStr = targetLoc.lat.toFixed(6);
        const lngStr = targetLoc.lng.toFixed(6);
        coordsInput.value = `${latStr}, ${lngStr}`;
        updatedAtEl.innerText = targetLoc.updatedAt
            ? `取得時刻: ${new Date(targetLoc.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`
            : "取得時刻: 今すぐ";
    } else {
        coordsInput.value = "";
        updatedAtEl.innerText = "取得時刻: --";
    }

    showModal("peerLocationModal");
}

function copyPeerCoordsToClipboard() {
    const coordsInput = document.getElementById("peerCoordsDisplay");
    if (!coordsInput.value.trim()) {
        showToast("コピーできる座標がありません");
        return;
    }
    navigator.clipboard.writeText(coordsInput.value.trim()).then(() => {
        showToast(STATE.isShowingDestination ? "目的地の座標をコピーしました" : "相手の座標をコピーしました");
    }).catch(() => {
        showToast("コピーに失敗しました");
    });
}

function openGoogleMapWithPeerCoords() {
    const coordsInput = document.getElementById("peerCoordsDisplay");
    const rawCoords = coordsInput.value.trim();
    if (!rawCoords) {
        showToast("検索できる座標がありません");
        return;
    }
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(rawCoords)}`;
    window.open(url, "_blank", "noopener,noreferrer");
}

function openEditRoomModal() {
    if (!STATE.currentRoom || !STATE.currentRoomId) return;
    const currentColor = STATE.currentRoom.color || "indigo";
    STATE.editingTileColor = currentColor;

    document.getElementById("editModalRoomId").textContent = STATE.currentRoomId;
    document.getElementById("editRoomNameInput").value = STATE.currentRoom.name || "";
    document.getElementById("editRoomNoteInput").value = STATE.currentRoom.note || "";
    document.getElementById("editRoomPasscodeInput").value = STATE.currentRoom.passcode || "";
    document.getElementById("toggleShowPeerLocationBtn").checked = Boolean(STATE.currentRoom.showPeerLocationButton);

    const dest = STATE.currentRoom.destination;
    document.getElementById("editDestNameInput").value = dest?.name || "";
    document.getElementById("editDestLatInput").value = dest && typeof dest.lat === "number" ? String(dest.lat) : "";
    document.getElementById("editDestLngInput").value = dest && typeof dest.lng === "number" ? String(dest.lng) : "";
    document.getElementById("editDestCoordsPaste").value = dest && typeof dest.lat === "number" && typeof dest.lng === "number" ? `${dest.lat}, ${dest.lng}` : "";

    document.querySelectorAll(".edit-tile-color-btn").forEach(btn => {
        btn.classList.remove("ring-2", "ring-white");
        if (btn.dataset.color === currentColor) {
            btn.classList.add("ring-2", "ring-white");
        }
    });

    showModal("editRoomModal");
}

async function handleSaveRoomEdit() {
    if (!STATE.currentRoomId) return;
    const newName = document.getElementById("editRoomNameInput").value.trim();
    const newNote = document.getElementById("editRoomNoteInput").value.trim();
    const newPasscode = document.getElementById("editRoomPasscodeInput").value.trim();
    const showPeerLocationButton = document.getElementById("toggleShowPeerLocationBtn").checked;
    if (!newName) {
        showToast("ルーム名を入力してください");
        return;
    }

    const destResult = parseDestinationFromInputs("editDestNameInput", "editDestLatInput", "editDestLngInput");
    if (destResult && destResult.invalid) {
        showToast("目的地の緯度・経度を正しく入力してください");
        return;
    }

    await update(ref(db, `rooms/${STATE.currentRoomId}`), {
        name: newName,
        note: newNote,
        passcode: newPasscode,
        showPeerLocationButton: showPeerLocationButton,
        color: STATE.editingTileColor || "indigo",
        destination: destResult || null
    });

    hideModal("editRoomModal");
    showToast("ルーム設定を更新しました");
}

async function handleDeleteCurrentRoom() {
    if (!STATE.currentRoomId) return;
    const roomName = STATE.currentRoom?.name || "このルーム";
    if (!confirm(`「${roomName}」を削除しますか？この操作は取り消せません。`)) {
        return;
    }

    const targetRoomId = STATE.currentRoomId;
    hideModal("editRoomModal");

    if (STATE.watchPositionId !== null) {
        navigator.geolocation.clearWatch(STATE.watchPositionId);
        STATE.watchPositionId = null;
        const btn = document.getElementById("btnToggleGps");
        const dot = document.getElementById("gpsStatusDot");
        const text = document.getElementById("gpsStatusText");
        if (btn && dot && text) {
            btn.innerHTML = "位置共有<br>開始";
            btn.classList.remove("bg-rose-600");
            btn.classList.add("brand-gradient-bg");
            dot.className = "w-2.5 h-2.5 rounded-full bg-slate-500 shrink-0";
            text.innerText = "位置共有: OFF";
        }
    }
    if (STATE.isCompassActive) {
        window.removeEventListener('deviceorientation', handleOrientation);
        STATE.isCompassActive = false;
        const btn = document.getElementById("btnToggleCompass");
        const dot = document.getElementById("compassStatusDot");
        const text = document.getElementById("compassStatusText");
        if (btn && dot && text) {
            btn.innerHTML = "コンパス<br>有効化";
            btn.classList.remove("bg-purple-600", "text-white");
            btn.classList.add("bg-slate-800", "text-purple-300");
            dot.className = "w-2.5 h-2.5 rounded-full bg-slate-500 shrink-0";
            text.innerText = "コンパス: OFF";
        }
    }

    if (STATE.roomUnsubscribe) {
        STATE.roomUnsubscribe();
        STATE.roomUnsubscribe = null;
    }
    if (STATE.chatUnsubscribe) {
        STATE.chatUnsubscribe();
        STATE.chatUnsubscribe = null;
    }

    STATE.currentRoomId = null;
    STATE.currentRoom = null;

    await remove(ref(db, `rooms/${targetRoomId}`));

    document.getElementById("btnUserMenu").classList.add("hidden");
    document.getElementById("btnUserMenu").classList.remove("flex");
    document.getElementById("activeRoomSection").classList.add("hidden");
    document.getElementById("authSection").classList.remove("hidden");
    setHomeHeaderButtonsVisible(true);

    showToast("ルームを削除しました");
}

function generateSixDigitRoomId() {
    let id = "";
    let attempts = 0;
    do {
        id = String(Math.floor(100000 + Math.random() * 900000));
        attempts++;
    } while (STATE.rooms && STATE.rooms[id] && attempts < 20);
    return id;
}

async function handleCreateRoom() {
    const roomName = document.getElementById("inputNewRoomName").value.trim();
    const note = document.getElementById("inputNewRoomNote").value.trim();
    const passcode = document.getElementById("inputNewRoomPasscode").value.trim();
    const showPeerLocationButton = document.getElementById("toggleNewShowPeerLocationBtn").checked;

    if (!roomName) {
        showToast("ルーム名を入力してください");
        return;
    }

    const destResult = parseDestinationFromInputs("inputNewDestName", "inputNewDestLat", "inputNewDestLng");
    if (destResult && destResult.invalid) {
        showToast("目的地の緯度・経度を正しく入力してください");
        return;
    }

    const user = await ensureUserAuthenticated();
    if (!user) return;

    const roomId = generateSixDigitRoomId();
    const newRoom = {
        name: roomName,
        note: note,
        passcode: passcode,
        showPeerLocationButton: showPeerLocationButton,
        destination: destResult || null,
        color: STATE.selectedTileColor || "indigo",
        createdBy: user.uid,
        createdAt: Date.now(),
        members: {},
        locations: {}
    };

    await set(ref(db, `rooms/${roomId}`), newRoom);

    document.getElementById("inputNewRoomName").value = "";
    document.getElementById("inputNewRoomNote").value = "";
    document.getElementById("inputNewRoomPasscode").value = "";
    document.getElementById("toggleNewShowPeerLocationBtn").checked = false;
    document.getElementById("inputNewDestName").value = "";
    document.getElementById("inputNewDestCoordsPaste").value = "";
    document.getElementById("inputNewDestLat").value = "";
    document.getElementById("inputNewDestLng").value = "";
    document.getElementById("createRoomPanel").classList.add("hidden");

    showToast(`ルーム「${roomName}」（ID: ${roomId}）を作成しました`);
    await attemptEnterRoom(roomId);
}

function renderRoomTiles() {
    const grid = document.getElementById("roomTileGrid");
    if (!grid) return;

    const entries = Object.entries(STATE.rooms || {});
    if (entries.length === 0) {
        grid.innerHTML = '<div class="col-span-2 text-center text-slate-500 text-sm py-6">まだルームがありません。「ルーム作成」から作成してください。</div>';
        return;
    }

    grid.innerHTML = "";
    entries.sort((a, b) => (b[1].createdAt || 0) - (a[1].createdAt || 0));

    entries.forEach(([roomId, room]) => {
        const colorClass = TILE_COLOR_MAP[room.color] || TILE_COLOR_MAP.indigo;
        const memberCount = room.members ? Object.keys(room.members).length : 0;
        const hasPasscode = Boolean(room.passcode);
        const hasDest = Boolean(room.destination && typeof room.destination.lat === "number" && typeof room.destination.lng === "number");

        const tile = document.createElement("button");
        tile.type = "button";
        tile.className = `bg-gradient-to-br ${colorClass} border p-3.5 rounded-none text-left hover:brightness-110 transition transform active:scale-95 flex flex-col justify-between min-h-[96px]`;
        tile.innerHTML = `
            <div>
                <div class="flex items-start justify-between gap-1">
                    <span class="font-bold text-sm text-white line-clamp-2 leading-snug">${escapeHtml(room.name || "名称未設定")}</span>
                    <div class="flex items-center space-x-1 shrink-0 mt-0.5">
                        ${hasDest ? '<i class="fa-solid fa-location-dot text-xs text-white/85"></i>' : ''}
                        ${hasPasscode ? '<i class="fa-solid fa-lock text-xs text-white/80"></i>' : ''}
                    </div>
                </div>
                ${room.note ? `<div class="text-xs text-white/80 line-clamp-1 mt-0.5">${escapeHtml(room.note)}</div>` : ''}
            </div>
            <div class="flex items-center justify-between text-xs text-white/85 font-mono mt-2 pt-1.5 border-t border-white/15">
                <span>ID: ${escapeHtml(roomId)}</span>
                <span class="font-sans">${memberCount}/2名</span>
            </div>
        `;
        tile.addEventListener("click", () => handleSelectRoomTile(roomId));
        grid.appendChild(tile);
    });
}

async function handleSelectRoomTile(roomId) {
    const user = await ensureUserAuthenticated();
    if (!user) return;

    const room = STATE.rooms[roomId];
    if (!room) {
        showToast("ルームが見つかりません");
        return;
    }

    const members = room.members || {};
    const isAlreadyMember = Object.keys(members).includes(user.uid);
    if (!isAlreadyMember && Object.keys(members).length >= 2) {
        showToast("申し訳ありません。このルームは満員（2名定員）です。");
        return;
    }

    if (room.passcode && !user.isAdmin) {
        STATE.pendingRoomId = roomId;
        document.getElementById("targetRoomPassInfo").textContent = `${room.name} (ID: ${roomId})`;
        document.getElementById("inputRoomPasscode").value = "";
        showModal("roomPassModal");
        return;
    }

    await attemptEnterRoom(roomId);
}

async function handleSubmitRoomPass() {
    const roomId = STATE.pendingRoomId;
    if (!roomId) return;

    const inputPass = document.getElementById("inputRoomPasscode").value.trim();
    const roomSnap = await get(ref(db, `rooms/${roomId}`));
    const room = roomSnap.val();

    if (!room) {
        hideModal("roomPassModal");
        showToast("ルームが存在しません");
        return;
    }

    if (inputPass === room.passcode) {
        STATE.pendingRoomId = null;
        hideModal("roomPassModal");
        await attemptEnterRoom(roomId);
    } else {
        showToast("あいことばが違います");
    }
}

async function ensureUserAuthenticated() {
    if (STATE.currentUser) return STATE.currentUser;
    return await handleLogin(true);
}

async function handleLogin(silent = false) {
    const nickname = document.getElementById("inputNickname").value.trim();
    let uidInput = document.getElementById("inputUidPassword").value.trim();

    if (!nickname) {
        showToast("ニックネームを入力してください");
        return null;
    }
    if (!uidInput) {
        uidInput = "UID_" + Math.random().toString(36).substring(2, 9).toUpperCase();
        document.getElementById("inputUidPassword").value = uidInput;
    }

    const savedUid = localStorage.getItem("meetingup_uid");
    const isKnownDevice = (savedUid === uidInput);

    if (STATE.accessRestricted && !isKnownDevice) {
        if (uidInput !== "ADMIN_SECRET_KEY" && uidInput !== "ADMIN_0813") {
            showToast("現在、管理者により未認識端末からのアクセスが制限されています。");
            return null;
        }
    }

    const isAdmin = (uidInput === "ADMIN_0813" || uidInput === "ADMIN_SECRET_KEY");
    const uid = uidInput;

    localStorage.setItem("meetingup_nickname", nickname);
    localStorage.setItem("meetingup_uid", uid);

    STATE.currentUser = {
        uid: uid,
        nickname: nickname,
        isAdmin: isAdmin
    };

    await set(ref(db, `users/${uid}`), {
        nickname: nickname,
        isAdmin: isAdmin,
        status: "active",
        updatedAt: Date.now()
    });

    if (!silent) {
        showToast(`プロフィールを保存しました（${nickname} さん）`);
    }
    return STATE.currentUser;
}

async function attemptEnterRoom(roomId) {
    if (!STATE.currentUser) return;

    const roomSnap = await get(ref(db, `rooms/${roomId}`));
    const roomData = roomSnap.val();
    if (!roomData) {
        showToast("ルームが見つかりません");
        return;
    }

    const members = roomData.members || {};
    const memberUids = Object.keys(members);
    const isAlreadyMember = memberUids.includes(STATE.currentUser.uid);

    if (!isAlreadyMember && memberUids.length >= 2) {
        showToast("申し訳ありません。このルームは満員（2名定員）です。");
        return;
    }

    STATE.currentRoomId = roomId;
    STATE.currentRoom = { id: roomId, ...roomData };
    const hasDest = Boolean(roomData.destination && typeof roomData.destination.lat === "number" && typeof roomData.destination.lng === "number");
    STATE.targetMode = hasDest ? "destination" : "auto";

    await update(ref(db, `rooms/${roomId}/members`), {
        [STATE.currentUser.uid]: STATE.currentUser.nickname
    });

    subscribeToRoom(roomId);

    const backBtn = document.getElementById("btnUserMenu");
    backBtn.classList.remove("hidden");
    backBtn.classList.add("flex");
    document.getElementById("authSection").classList.add("hidden");
    document.getElementById("activeRoomSection").classList.remove("hidden");
    setHomeHeaderButtonsVisible(false);

    if (STATE.watchPositionId === null) {
        toggleGpsSharing();
    }

    updateRoomUI();
    showToast(`「${roomData.name}」に入室しました！`);
}

function updateRoomUI() {
    if (!STATE.currentRoom) return;
    const r = STATE.currentRoom;
    document.getElementById("activeRoomTitle").innerText = r.name || "待ち合わせルーム";
    document.getElementById("activeRoomBadge").innerText = `ID: ${r.id}`;
    const memberCount = r.members ? Object.keys(r.members).length : 0;
    document.getElementById("participantCount").innerText = `${memberCount}/2名参加中`;

    const peerBtnWrap = document.getElementById("peerLocationButtonWrap");
    if (peerBtnWrap) {
        peerBtnWrap.classList.toggle("hidden", !Boolean(r.showPeerLocationButton));
    }

    updateProximityDisplay();
}

function openSettingsModal() {
    const currentUid = STATE.currentUser?.uid || document.getElementById("inputUidPassword").value || localStorage.getItem("meetingup_uid") || "";
    const currentNick = STATE.currentUser?.nickname || document.getElementById("inputNickname").value || localStorage.getItem("meetingup_nickname") || "";
    document.getElementById("displayMyUid").value = currentUid;
    document.getElementById("editNicknameInput").value = currentNick;
    showModal("settingsModal");
}

function copyUidToClipboard() {
    const uidInput = document.getElementById("displayMyUid");
    navigator.clipboard.writeText(uidInput.value).then(() => {
        showToast("UIDをコピーしました");
    }).catch(() => {
        showToast("コピーに失敗しました");
    });
}

async function handleSaveProfile() {
    const newName = document.getElementById("editNicknameInput").value.trim();
    if (!newName) {
        showToast("ニックネームを入力してください");
        return;
    }

    const uid = STATE.currentUser?.uid || document.getElementById("inputUidPassword").value.trim() || localStorage.getItem("meetingup_uid");
    const isAdmin = (uid === "ADMIN_0813" || uid === "ADMIN_SECRET_KEY");

    localStorage.setItem("meetingup_nickname", newName);
    if (uid) localStorage.setItem("meetingup_uid", uid);
    document.getElementById("inputNickname").value = newName;

    if (STATE.currentUser) {
        STATE.currentUser.nickname = newName;
    } else if (uid) {
        STATE.currentUser = {
            uid: uid,
            nickname: newName,
            isAdmin: isAdmin
        };
    }

    if (uid) {
        await set(ref(db, `users/${uid}`), {
            nickname: newName,
            isAdmin: isAdmin,
            status: "active",
            updatedAt: Date.now()
        });
    }
    if (STATE.currentRoomId && uid) {
        await update(ref(db, `rooms/${STATE.currentRoomId}/members`), { [uid]: newName });
    }

    hideModal("settingsModal");
    showToast("プロフィールを更新しました");
}

function toggleGpsSharing() {
    const btn = document.getElementById("btnToggleGps");
    const dot = document.getElementById("gpsStatusDot");
    const text = document.getElementById("gpsStatusText");

    if (STATE.watchPositionId === null) {
        if (!navigator.geolocation) {
            showToast("お使いの端末は位置情報機能に対応していません");
            return;
        }

        STATE.watchPositionId = navigator.geolocation.watchPosition(
            (pos) => {
                const lat = pos.coords.latitude;
                const lng = pos.coords.longitude;
                STATE.myLocation = { lat, lng };
                updateProximityDisplay();

                if (STATE.currentRoomId && STATE.currentUser) {
                    set(ref(db, `rooms/${STATE.currentRoomId}/locations/${STATE.currentUser.uid}`), {
                        lat: lat,
                        lng: lng,
                        accuracy: pos.coords.accuracy,
                        updatedAt: Date.now()
                    });
                }
            },
            (err) => {
                showToast("位置情報の取得に失敗しました: " + err.message);
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );

        btn.innerHTML = "位置共有<br>停止";
        btn.classList.remove("brand-gradient-bg");
        btn.classList.add("bg-rose-600");
        dot.className = "w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping shrink-0";
        text.innerText = "位置共有: ON";
        showToast("位置情報のリアルタイム共有を開始しました");
    } else {
        navigator.geolocation.clearWatch(STATE.watchPositionId);
        STATE.watchPositionId = null;

        if (STATE.currentRoomId && STATE.currentUser) {
            remove(ref(db, `rooms/${STATE.currentRoomId}/locations/${STATE.currentUser.uid}`));
        }

        btn.innerHTML = "位置共有<br>開始";
        btn.classList.remove("bg-rose-600");
        btn.classList.add("brand-gradient-bg");
        dot.className = "w-2.5 h-2.5 rounded-full bg-slate-500 shrink-0";
        text.innerText = "位置共有: OFF";
        showToast("位置共有を停止しました");
    }
}

// コンパス（デバイス方位センサー）の有効化・無効化
function toggleCompass() {
    const btn = document.getElementById("btnToggleCompass");
    const dot = document.getElementById("compassStatusDot");
    const text = document.getElementById("compassStatusText");

    if (!STATE.isCompassActive) {
        if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
            DeviceOrientationEvent.requestPermission().then(response => {
                if (response === 'granted') {
                    startCompassListener(btn, dot, text);
                } else {
                    showToast("コンパスのアクセスが拒否されました");
                }
            }).catch(console.error);
        } else if ('ondeviceorientation' in window) {
            startCompassListener(btn, dot, text);
        } else {
            showToast("お使いの端末はコンパス機能に対応していません");
        }
    } else {
        window.removeEventListener('deviceorientation', handleOrientation);
        STATE.isCompassActive = false;
        btn.innerHTML = "コンパス<br>有効化";
        btn.classList.remove("bg-purple-600", "text-white");
        btn.classList.add("bg-slate-800", "text-purple-300");
        dot.className = "w-2.5 h-2.5 rounded-full bg-slate-500 shrink-0";
        text.innerText = "コンパス: OFF";
        showToast("コンパスを無効化しました");
        updateProximityDisplay();
    }
}

function startCompassListener(btn, dot, text) {
    window.addEventListener('deviceorientation', handleOrientation, true);
    STATE.isCompassActive = true;
    btn.innerHTML = "コンパス<br>停止";
    btn.classList.remove("bg-slate-800", "text-purple-300");
    btn.classList.add("bg-purple-600", "text-white");
    dot.className = "w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping shrink-0";
    text.innerText = "コンパス: ON";
    showToast("コンパスを有効化しました");
}

function handleOrientation(event) {
    let heading = null;
    if (event.webkitCompassHeading !== undefined && event.webkitCompassHeading !== null) {
        heading = event.webkitCompassHeading;
    } else if (event.alpha !== null) {
        heading = 360 - event.alpha;
    }

    if (heading !== null) {
        STATE.heading = heading;
        updateProximityDisplay();
    }
}

function updateProximityDisplay() {
    if (!STATE.currentRoom || !STATE.currentUser) return;

    const modeLabel = document.getElementById("targetModeLabel");
    const switchBtn = document.getElementById("btnSwitchTargetMode");
    const nameDisplay = document.getElementById("targetNameDisplay");
    const distText = document.getElementById("targetDistanceText");
    const dirText = document.getElementById("targetDirectionText");
    const arrow = document.getElementById("directionArrow");
    const locationConfirmBtnText = document.getElementById("btnShowPeerLocationText");

    const locations = STATE.currentRoom.locations || {};
    const otherUids = Object.keys(locations).filter(uid => uid !== STATE.currentUser.uid);
    const hasPeerLoc = otherUids.length > 0;
    const dest = STATE.currentRoom.destination;
    const hasDest = Boolean(dest && typeof dest.lat === "number" && typeof dest.lng === "number");

    const canSwitch = hasPeerLoc && hasDest;
    switchBtn.disabled = !canSwitch;

    let showDest = false;
    if (STATE.targetMode === "destination" && hasDest) {
        showDest = true;
    } else if (STATE.targetMode === "peer" && hasPeerLoc) {
        showDest = false;
    } else {
        showDest = !hasPeerLoc && hasDest;
    }

    STATE.isShowingDestination = showDest;
    if (locationConfirmBtnText) {
        locationConfirmBtnText.innerText = showDest ? "目的地の座標を確認・コピー" : "相手の座標を確認・コピー";
    }

    if (showDest) {
        modeLabel.innerText = "目的地の方向と距離";
        switchBtn.innerHTML = "相手へ<br>切替";
        nameDisplay.innerText = `目的地: ${dest.name || "設定された目的地"}`;

        if (!STATE.myLocation) {
            distText.innerText = "位置情報OFF";
            dirText.innerText = "位置共有を開始してください";
            arrow.style.transform = "rotate(0deg)";
            return;
        }

        const dist = calculateDistance(STATE.myLocation.lat, STATE.myLocation.lng, dest.lat, dest.lng);
        const bearing = calculateBearing(STATE.myLocation.lat, STATE.myLocation.lng, dest.lat, dest.lng);
        const directionName = getDirectionName(bearing);

        distText.innerText = dist < 1000 ? `${Math.round(dist)} m` : `${(dist / 1000).toFixed(1)} km`;
        dirText.innerText = directionName;

        let rotationAngle = bearing;
        if (STATE.isCompassActive) {
            rotationAngle = (bearing - STATE.heading + 360) % 360;
        }
        arrow.style.transform = `rotate(${rotationAngle}deg)`;

        if (dist <= 20) {
            showToast(`📍 ${dest.name || "目的地"} に到着しました！（${Math.round(dist)}m）`);
        }
        return;
    }

    modeLabel.innerText = "相手の方向と距離";
    switchBtn.innerHTML = "目的地へ<br>切替";

    if (!hasPeerLoc) {
        nameDisplay.innerText = "相手の接続・位置共有待ち...";
        distText.innerText = "--- m";
        dirText.innerText = "-- 方向";
        arrow.style.transform = "rotate(0deg)";
        return;
    }

    const targetUid = otherUids[0];
    const targetLoc = locations[targetUid];
    const targetName = getNicknameByUid(targetUid);

    nameDisplay.innerText = `相手: ${targetName} さん`;

    if (!STATE.myLocation) {
        distText.innerText = "位置情報OFF";
        dirText.innerText = "位置共有を開始してください";
        return;
    }

    const dist = calculateDistance(STATE.myLocation.lat, STATE.myLocation.lng, targetLoc.lat, targetLoc.lng);
    const bearing = calculateBearing(STATE.myLocation.lat, STATE.myLocation.lng, targetLoc.lat, targetLoc.lng);
    const directionName = getDirectionName(bearing);

    distText.innerText = dist < 1000 ? `${Math.round(dist)} m` : `${(dist / 1000).toFixed(1)} km`;
    dirText.innerText = directionName;

    let rotationAngle = bearing;
    if (STATE.isCompassActive) {
        rotationAngle = (bearing - STATE.heading + 360) % 360;
    }
    arrow.style.transform = `rotate(${rotationAngle}deg)`;

    if (dist <= 20) {
        showToast(`✨ ${targetName} さんが近くにいます！（${Math.round(dist)}m）`);
    }
}

function handleSendMessage() {
    const input = document.getElementById("inputChatMessage");
    const text = input.value.trim();
    if (!text || !STATE.currentRoomId || !STATE.currentUser) return;

    const msgRef = ref(db, `rooms/${STATE.currentRoomId}/messages`);
    push(msgRef, {
        sender: STATE.currentUser.nickname,
        senderUid: STATE.currentUser.uid,
        text: text,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        timestamp: Date.now()
    });

    input.value = "";
}

function openEditMessageModal(msgKey, currentText) {
    STATE.editingMessageKey = msgKey;
    const input = document.getElementById("editMessageInput");
    input.value = currentText || "";
    showModal("editMessageModal");
    setTimeout(() => input.focus(), 50);
}

function closeEditMessageModal() {
    STATE.editingMessageKey = null;
    hideModal("editMessageModal");
}

async function handleSaveEditMessage() {
    if (!STATE.currentRoomId || !STATE.editingMessageKey) return;
    const newText = document.getElementById("editMessageInput").value.trim();
    if (!newText) {
        showToast("メッセージを入力してください");
        return;
    }

    await update(ref(db, `rooms/${STATE.currentRoomId}/messages/${STATE.editingMessageKey}`), {
        text: newText,
        edited: true
    });

    closeEditMessageModal();
    showToast("メッセージを編集しました");
}

async function handleDeleteChatMessage(msgKey) {
    if (!STATE.currentRoomId || !msgKey) return;
    if (!confirm("このメッセージを削除しますか？")) return;

    await remove(ref(db, `rooms/${STATE.currentRoomId}/messages/${msgKey}`));
    showToast("メッセージを削除しました");
}

function renderChatMessages() {
    const feed = document.getElementById("chatFeed");
    feed.innerHTML = "";

    const messageEntries = Object.entries(STATE.chatMessages);

    if (messageEntries.length === 0) {
        feed.innerHTML = '<div class="text-center text-slate-500 text-sm my-auto">メッセージ履歴はありません</div>';
        return;
    }

    messageEntries.forEach(([key, msg]) => {
        const isMe = STATE.currentUser && (msg.senderUid === STATE.currentUser.uid || msg.sender === STATE.currentUser.nickname);
        const item = document.createElement("div");
        const editedLabel = msg.edited ? '<span class="text-xs text-slate-400">(編集済)</span>' : '';
        
        if (isMe) {
            item.className = "flex flex-col items-end space-y-0.5 w-full";
            item.innerHTML = `
                <div class="flex items-end space-x-1.5 max-w-[90%]">
                    <div class="flex flex-col items-end self-end mb-0.5 shrink-0">
                        <div class="flex items-center space-x-1 mb-0.5">
                            <button type="button" class="btn-edit-chat text-xs text-slate-400 hover:text-purple-300 px-1 transition" title="編集">
                                <i class="fa-solid fa-pen"></i>
                            </button>
                            <button type="button" class="btn-delete-chat text-xs text-slate-400 hover:text-rose-400 px-1 transition" title="削除">
                                <i class="fa-solid fa-trash"></i>
                            </button>
                        </div>
                        <div class="flex items-center space-x-1">
                            ${editedLabel}
                            <span class="text-xs text-slate-400">${msg.time}</span>
                        </div>
                    </div>
                    <div class="brand-gradient-bg text-white px-3.5 py-2 rounded-2xl rounded-tr-sm text-base shadow break-words font-medium leading-normal">
                        ${escapeHtml(msg.text)}
                    </div>
                </div>
            `;
            item.querySelector(".btn-edit-chat").addEventListener("click", () => openEditMessageModal(key, msg.text));
            item.querySelector(".btn-delete-chat").addEventListener("click", () => handleDeleteChatMessage(key));
        } else {
            item.className = "flex flex-col items-start space-y-0.5 w-full";
            item.innerHTML = `
                <span class="text-xs text-purple-300 ml-1 font-bold">${escapeHtml(msg.sender)}</span>
                <div class="flex items-end space-x-1.5 max-w-[85%]">
                    <div class="bg-slate-800 border border-slate-700 text-slate-100 px-3.5 py-2 rounded-2xl rounded-tl-sm text-base shadow break-words font-medium leading-normal">
                        ${escapeHtml(msg.text)}
                    </div>
                    <div class="flex items-center space-x-1 self-end mb-0.5 shrink-0">
                        <span class="text-xs text-slate-400">${msg.time}</span>
                        ${editedLabel}
                    </div>
                </div>
            `;
        }
        feed.appendChild(item);
    });

    feed.scrollTop = feed.scrollHeight;
}

function escapeHtml(str) {
    return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

function openAdminDashboard() {
    showModal("adminModal");

    const userContainer = document.getElementById("adminUserList");
    userContainer.innerHTML = "";

    STATE.users.forEach(u => {
        const isJoined = STATE.currentRoom && STATE.currentRoom.members && STATE.currentRoom.members[u.uid];

        const row = document.createElement("div");
        row.className = "flex justify-between items-center glass-panel p-2.5 rounded-lg text-sm border border-slate-800";
        row.innerHTML = `
            <div>
                <div class="flex items-center space-x-1.5">
                    <span class="font-bold text-slate-200">${escapeHtml(u.nickname)}</span>
                    ${isJoined ? '<span class="bg-purple-500/20 text-purple-300 text-xs px-1.5 py-0.5 rounded font-semibold">入室中</span>' : ''}
                </div>
                <span class="text-xs text-slate-500 block font-mono">UID: ${u.uid}</span>
            </div>
            <div class="flex items-center space-x-1.5">
                ${isJoined && STATE.currentRoomId ? `<button class="btn-kick-user bg-amber-600 text-white text-xs px-2.5 py-1 rounded font-bold hover:bg-amber-700 transition">退室させる</button>` : ''}
                <button class="btn-delete-user bg-rose-600 text-white text-xs px-2.5 py-1 rounded font-bold hover:bg-rose-700 transition">削除</button>
            </div>
        `;

        if (isJoined && STATE.currentRoomId) {
            row.querySelector(".btn-kick-user").addEventListener("click", () => {
                if (confirm(`ユーザー「${u.nickname}」をルームから強制退室させますか？`)) {
                    Promise.all([
                        remove(ref(db, `rooms/${STATE.currentRoomId}/members/${u.uid}`)),
                        remove(ref(db, `rooms/${STATE.currentRoomId}/locations/${u.uid}`))
                    ]).then(() => {
                        showToast(`「${u.nickname}」を退室させました`);
                        openAdminDashboard();
                    });
                }
            });
        }

        row.querySelector(".btn-delete-user").addEventListener("click", () => {
            if (confirm(`ユーザー「${u.nickname}」のデータを削除しますか？`)) {
                const tasks = [remove(ref(db, `users/${u.uid}`))];
                Object.keys(STATE.rooms || {}).forEach(rId => {
                    tasks.push(remove(ref(db, `rooms/${rId}/members/${u.uid}`)));
                    tasks.push(remove(ref(db, `rooms/${rId}/locations/${u.uid}`)));
                });
                Promise.all(tasks).then(() => {
                    showToast("ユーザーデータを削除しました");
                    openAdminDashboard();
                });
            }
        });
        userContainer.appendChild(row);
    });

    renderAdminRooms();
    renderAdminMessages();
}

function renderAdminRooms() {
    const roomContainer = document.getElementById("adminRoomList");
    if (!roomContainer) return;
    roomContainer.innerHTML = "";

    const entries = Object.entries(STATE.rooms || {});
    if (entries.length === 0) {
        roomContainer.innerHTML = '<div class="text-slate-500 text-sm text-center py-2">ルームはありません</div>';
        return;
    }

    entries.forEach(([roomId, room]) => {
        const row = document.createElement("div");
        row.className = "flex justify-between items-center glass-panel p-2.5 rounded-lg text-sm border border-slate-800";
        row.innerHTML = `
            <div>
                <span class="font-bold text-slate-200">${escapeHtml(room.name || "名称未設定")}</span>
                <span class="text-xs text-slate-400 block font-mono">ID: ${escapeHtml(roomId)}</span>
            </div>
            <button class="bg-rose-600 text-white text-xs px-2 py-1 rounded font-bold shadow hover:bg-rose-700">削除</button>
        `;
        row.querySelector("button").addEventListener("click", () => {
            if (confirm(`ルーム「${room.name}」（ID: ${roomId}）を削除しますか？`)) {
                remove(ref(db, `rooms/${roomId}`)).then(() => {
                    showToast("ルームを削除しました");
                    renderAdminRooms();
                });
            }
        });
        roomContainer.appendChild(row);
    });
}

function renderAdminMessages() {
    const msgContainer = document.getElementById("adminMessageList");
    if (!msgContainer) return;
    msgContainer.innerHTML = "";

    const entries = Object.entries(STATE.chatMessages);

    if (entries.length === 0) {
        msgContainer.innerHTML = '<div class="text-slate-500 text-sm text-center py-2">メッセージ履歴はありません</div>';
        return;
    }

    entries.forEach(([key, msg]) => {
        const row = document.createElement("div");
        row.className = "flex justify-between items-center glass-panel p-2.5 rounded-lg text-sm border border-slate-800";
        row.innerHTML = `
            <div class="pr-2 overflow-hidden">
                <div class="flex items-center space-x-2">
                    <span class="font-bold text-purple-300">${escapeHtml(msg.sender)}</span>
                    <span class="text-xs text-slate-500">${msg.time}</span>
                </div>
                <div class="text-slate-200 truncate mt-0.5">${escapeHtml(msg.text)}</div>
            </div>
            <button class="btn-delete-msg bg-rose-600 text-white text-xs px-2.5 py-1 rounded font-bold hover:bg-rose-700 transition shrink-0">削除</button>
        `;
        row.querySelector(".btn-delete-msg").addEventListener("click", () => {
            if (confirm("このメッセージを削除しますか？")) {
                if (STATE.currentRoomId) {
                    remove(ref(db, `rooms/${STATE.currentRoomId}/messages/${key}`)).then(() => {
                        showToast("メッセージを削除しました");
                    });
                }
            }
        });
        msgContainer.appendChild(row);
    });
}

function handleToggleAccessRestriction(e) {
    const restricted = e.target.checked;
    set(ref(db, "system/accessRestricted"), restricted).then(() => {
        showToast(restricted ? "未認識端末からのアクセスを制限しました" : "アクセス制限を解除しました");
    });
}

function handleLeaveRoom() {
    if (STATE.watchPositionId !== null) {
        toggleGpsSharing();
    }
    if (STATE.isCompassActive) {
        toggleCompass();
    }

    if (STATE.currentUser && STATE.currentRoomId) {
        remove(ref(db, `rooms/${STATE.currentRoomId}/members/${STATE.currentUser.uid}`));
        remove(ref(db, `rooms/${STATE.currentRoomId}/locations/${STATE.currentUser.uid}`));
    }

    if (STATE.roomUnsubscribe) {
        STATE.roomUnsubscribe();
        STATE.roomUnsubscribe = null;
    }
    if (STATE.chatUnsubscribe) {
        STATE.chatUnsubscribe();
        STATE.chatUnsubscribe = null;
    }

    STATE.currentRoomId = null;
    STATE.currentRoom = null;

    const backBtn = document.getElementById("btnUserMenu");
    backBtn.classList.add("hidden");
    backBtn.classList.remove("flex");
    document.getElementById("activeRoomSection").classList.add("hidden");
    document.getElementById("authSection").classList.remove("hidden");
    setHomeHeaderButtonsVisible(true);

    showToast("退室してルーム選択画面に戻りました");
}

function handleForcedLeave(customMessage = "管理者によってルームから退室させられました") {
    if (STATE.watchPositionId !== null) {
        toggleGpsSharing();
    }
    if (STATE.isCompassActive) {
        toggleCompass();
    }
    STATE.currentRoomId = null;
    STATE.currentRoom = null;
    const backBtn = document.getElementById("btnUserMenu");
    backBtn.classList.add("hidden");
    backBtn.classList.remove("flex");
    document.getElementById("activeRoomSection").classList.add("hidden");
    document.getElementById("authSection").classList.remove("hidden");
    setHomeHeaderButtonsVisible(true);
    showToast(customMessage);
}

function getNicknameByUid(uid) {
    if (STATE.currentRoom && STATE.currentRoom.members && STATE.currentRoom.members[uid]) {
        return STATE.currentRoom.members[uid];
    }
    const user = STATE.users.find(u => u.uid === uid);
    return user ? user.nickname : "メンバー";
}

function calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371e3;
    const φ1 = lat1 * Math.PI / 180;
    const φ2 = lat2 * Math.PI / 180;
    const Δφ = (lat2 - lat1) * Math.PI / 180;
    const Δλ = (lon2 - lon1) * Math.PI / 180;

    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
}

function calculateBearing(lat1, lon1, lat2, lon2) {
    const y = Math.sin((lon2 - lon1) * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180);
    const x = Math.cos(lat1 * Math.PI / 180) * Math.sin(lat2 * Math.PI / 180) -
              Math.sin(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.cos((lon2 - lon1) * Math.PI / 180);
    const θ = Math.atan2(y, x);
    return (θ * 180 / Math.PI + 360) % 360;
}

function getDirectionName(bearing) {
    const directions = ["北", "北東", "東", "南東", "南", "南西", "西", "北西"];
    const index = Math.round(bearing / 45) % 8;
    return directions[index] + "方向";
}

function showModal(id) {
    document.getElementById(id).classList.remove("hidden");
}

function hideModal(id) {
    document.getElementById(id).classList.add("hidden");
}

function showToast(message) {
    const toast = document.getElementById("toast");
    document.getElementById("toastMessage").innerText = message;
    toast.classList.remove("hidden");
    setTimeout(() => {
        toast.classList.add("hidden");
    }, 3000);
}
