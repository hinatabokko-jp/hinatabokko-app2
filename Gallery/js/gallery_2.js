import { db, auth } from "./config.js";
import { ref, onValue, set, update, remove, get } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

const imagesRef = ref(db, 'gallery_images');
const OFFLINE_DB_NAME = 'gallery_offline_db';
const OFFLINE_DB_VERSION = 1;
const OFFLINE_STORE_NAME = 'gallery_images';

let itemToDeleteId = null;
let cachedImages = [];
let latestRemoteCount = null;
let lastSyncErrorMessage = '';
let lastSyncAt = null;
let offlineDbPromise = null;
let unsubscribeGalleryDb = null;

// 並び替えモーダル用状態管理
let reorderPostId = null;
let reorderSlides = [];
let draggedReorderIndex = null;

// 拡大モーダル内の複数画像状態管理
let modalSlides = [];
let modalCurrentIndex = 0;

// ピンチイン・ピンチアウト / ズーム・パン用変数
let currentScale = 1;
let minScale = 1;
let maxScale = 5;
let translateX = 0;
let translateY = 0;
let isDragging = false;
let startX = 0;
let startY = 0;
let initialPinchDistance = 0;
let initialScale = 1;
let lastTapTime = 0;

function isJsonViewerMode() {
    return window.galleryMode === 'json';
}

function isAuthenticatedUser() {
    if (isJsonViewerMode()) return false;
    const hasGoogleUser = Boolean(auth && auth.currentUser && !auth.currentUser.isAnonymous);
    const hasLegacyFlag =
        localStorage.getItem('memo_app_unlocked') === 'true' ||
        sessionStorage.getItem('memo_app_unlocked') === 'true';
    return hasGoogleUser || hasLegacyFlag;
}

/* =========================================================
 * IndexedDB 端末複製ストレージ管理
 * ========================================================= */
function openOfflineDb() {
    if (offlineDbPromise) return offlineDbPromise;
    if (!('indexedDB' in window)) {
        return Promise.reject(new Error('IndexedDBが利用できない環境です'));
    }

    offlineDbPromise = new Promise((resolve, reject) => {
        const request = indexedDB.open(OFFLINE_DB_NAME, OFFLINE_DB_VERSION);

        request.onupgradeneeded = (event) => {
            const database = event.target.result;
            if (!database.objectStoreNames.contains(OFFLINE_STORE_NAME)) {
                database.createObjectStore(OFFLINE_STORE_NAME, { keyPath: 'id' });
            }
        };

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => {
            offlineDbPromise = null;
            reject(request.error || new Error('IndexedDBのオープンに失敗しました'));
        };
    });

    return offlineDbPromise;
}

function estimateItemBytes(item) {
    try {
        return new Blob([JSON.stringify(item)]).size;
    } catch {
        return 0;
    }
}

function prepareOfflineRecord(item) {
    return {
        ...item,
        id: String(item.id),
        timestamp: Number(item.timestamp || 0),
        _savedToDevice: true,
        _savedAt: item._savedAt || Date.now(),
        _byteSize: estimateItemBytes(item)
    };
}

async function getAllOfflineItems() {
    const database = await openOfflineDb();
    return new Promise((resolve, reject) => {
        const tx = database.transaction(OFFLINE_STORE_NAME, 'readonly');
        const store = tx.objectStore(OFFLINE_STORE_NAME);
        const req = store.getAll();

        req.onsuccess = () => {
            const rows = Array.isArray(req.result) ? req.result : [];
            rows.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
            resolve(rows);
        };
        req.onerror = () => reject(req.error || new Error('端末データの読み込みに失敗しました'));
    });
}

async function putOfflineItem(item) {
    const database = await openOfflineDb();
    const record = prepareOfflineRecord(item);

    return new Promise((resolve, reject) => {
        const tx = database.transaction(OFFLINE_STORE_NAME, 'readwrite');
        const store = tx.objectStore(OFFLINE_STORE_NAME);
        const req = store.put(record);

        req.onsuccess = () => resolve(record);
        req.onerror = () => reject(req.error || new Error('端末への保存に失敗しました'));
    });
}

async function deleteOfflineItem(id) {
    if (!id) return;
    const database = await openOfflineDb();
    return new Promise((resolve, reject) => {
        const tx = database.transaction(OFFLINE_STORE_NAME, 'readwrite');
        const store = tx.objectStore(OFFLINE_STORE_NAME);
        const req = store.delete(String(id));

        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error || new Error('端末データの削除に失敗しました'));
    });
}

async function clearOfflineItems() {
    const database = await openOfflineDb();
    return new Promise((resolve, reject) => {
        const tx = database.transaction(OFFLINE_STORE_NAME, 'readwrite');
        const store = tx.objectStore(OFFLINE_STORE_NAME);
        const req = store.clear();

        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error || new Error('端末データの全消去に失敗しました'));
    });
}

function hasItemChanged(remoteItem, localItem) {
    if (!localItem) return true;
    if ((remoteItem.timestamp || 0) !== (localItem.timestamp || 0)) return true;
    if ((remoteItem.name || '') !== (localItem.name || '')) return true;
    if ((remoteItem.caption || '') !== (localItem.caption || '')) return true;
    if ((remoteItem.category || '') !== (localItem.category || '')) return true;
    if ((remoteItem.src || '') !== (localItem.src || '')) return true;

    const remoteImages = Array.isArray(remoteItem.images) ? remoteItem.images : null;
    const localImages = Array.isArray(localItem.images) ? localItem.images : null;
    if (Boolean(remoteImages) !== Boolean(localImages)) return true;
    if (remoteImages && localImages) {
        if (remoteImages.length !== localImages.length) return true;
        for (let i = 0; i < remoteImages.length; i++) {
            const rImg = typeof remoteImages[i] === 'string' ? remoteImages[i] : (remoteImages[i] && remoteImages[i].src);
            const lImg = typeof localImages[i] === 'string' ? localImages[i] : (localImages[i] && localImages[i].src);
            if (rImg !== lImg) return true;
        }
    }
    return false;
}

async function loadFromOfflineCacheAndRender() {
    try {
        const offlineItems = await getAllOfflineItems();
        cachedImages = offlineItems;
        renderFeed(cachedImages);
        refreshStorageStatusModalIfOpen();
        return offlineItems;
    } catch (err) {
        console.warn('オフラインキャッシュ読み込み警告:', err);
        return cachedImages;
    }
}

async function syncRemoteSnapshotWithOfflineDb(snapshotData) {
    if (isJsonViewerMode()) return;

    const remoteItems = [];
    if (snapshotData && typeof snapshotData === 'object') {
        Object.entries(snapshotData).forEach(([firebaseKey, val]) => {
            if (val && typeof val === 'object') {
                remoteItems.push({
                    ...val,
                    id: String(val.id ? val.id : firebaseKey)
                });
            }
        });
    }

    latestRemoteCount = remoteItems.length;
    lastSyncErrorMessage = '';

    let existingOffline = [];
    try {
        existingOffline = await getAllOfflineItems();
    } catch (err) {
        console.error('端末既存データ取得エラー:', err);
        lastSyncErrorMessage = '端末ストレージの読み込みに問題があります';
    }

    const offlineMap = new Map(existingOffline.map(item => [String(item.id), item]));
    const remoteMap = new Map(remoteItems.map(item => [String(item.id), item]));

    for (const [localId] of offlineMap.entries()) {
        if (!remoteMap.has(localId)) {
            try {
                await deleteOfflineItem(localId);
                offlineMap.delete(localId);
            } catch (err) {
                console.error('端末側削除同期エラー:', localId, err);
            }
        }
    }

    let saveErrors = 0;
    for (const remoteItem of remoteItems) {
        const localItem = offlineMap.get(remoteItem.id);
        if (hasItemChanged(remoteItem, localItem)) {
            try {
                const saved = await putOfflineItem({ ...remoteItem, _savedAt: Date.now() });
                offlineMap.set(remoteItem.id, saved);
            } catch (err) {
                console.error('端末保存同期エラー:', remoteItem.id, err);
                saveErrors++;
                offlineMap.set(remoteItem.id, {
                    ...remoteItem,
                    _savedToDevice: false,
                    _saveError: err && err.message ? err.message : '保存エラー'
                });
            }
        } else if (localItem && localItem._savedToDevice === false) {
            try {
                const saved = await putOfflineItem({ ...remoteItem, _savedAt: Date.now() });
                offlineMap.set(remoteItem.id, saved);
            } catch {
                saveErrors++;
            }
        }
    }

    if (saveErrors > 0) {
        lastSyncErrorMessage = `${saveErrors}件の画像を端末に保存できませんでした（空き容量を確認してください）`;
    }

    lastSyncAt = Date.now();

    const mergedList = Array.from(offlineMap.values());
    mergedList.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    cachedImages = mergedList;
    renderFeed(cachedImages);
    refreshStorageStatusModalIfOpen();
}

window.syncGalleryWithDevice = async function(showFeedback = false) {
    if (isJsonViewerMode()) {
        if (showFeedback) {
            showToast('JSON閲覧モード中のためDB同期は行いません');
        }
        return cachedImages;
    }

    await loadFromOfflineCacheAndRender();
    if (!isAuthenticatedUser()) return;

    if (navigator.onLine === false) {
        if (showFeedback) showToast('オフライン中のため端末保存データを表示しています');
        return;
    }

    try {
        const snap = await get(imagesRef);
        await syncRemoteSnapshotWithOfflineDb(snap.val());
        if (showFeedback) showToast('端末の保存データを最新状態に同期しました');
    } catch (err) {
        console.warn('手動同期時の通信エラー（端末データを表示中）:', err);
        if (showFeedback) showToast('通信できないため端末保存データを表示しています');
    }
};

window.renderExternalFeed = function(items) {
    cachedImages = Array.isArray(items) ? items : [];
    renderFeed(cachedImages);
    refreshStorageStatusModalIfOpen();
};

/* =========================================================
 * 保存状況確認モーダル制御
 * ========================================================= */
function formatBytes(bytes) {
    if (!bytes || bytes <= 0) return '0 KB';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function openStorageStatusModal() {
    const modal = document.getElementById('storage-status-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    await renderStorageStatusDetails();
}

function closeStorageStatusModal() {
    const modal = document.getElementById('storage-status-modal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
}

function refreshStorageStatusModalIfOpen() {
    const modal = document.getElementById('storage-status-modal');
    if (modal && !modal.classList.contains('hidden')) {
        renderStorageStatusDetails();
    }
}

async function renderStorageStatusDetails() {
    const summaryEl = document.getElementById('storage-status-summary');
    const warnEl = document.getElementById('storage-status-warning');
    if (!summaryEl) return;

    if (isJsonViewerMode()) {
        const items = cachedImages || [];
        const totalBytes = items.reduce((acc, it) => acc + (it._byteSize || estimateItemBytes(it)), 0);
        summaryEl.innerHTML = `
            <div class="grid grid-cols-3 gap-2 text-center">
                <div class="bg-darkBg/80 border border-gray-800 rounded-xl p-2.5">
                    <div class="text-[10px] text-gray-400">JSON読込件数</div>
                    <div class="text-base font-bold text-amber-300 mt-0.5">${items.length}件</div>
                </div>
                <div class="bg-darkBg/80 border border-gray-800 rounded-xl p-2.5">
                    <div class="text-[10px] text-gray-400">DB接続</div>
                    <div class="text-base font-bold text-gray-300 mt-0.5">未接続</div>
                </div>
                <div class="bg-darkBg/80 border border-gray-800 rounded-xl p-2.5">
                    <div class="text-[10px] text-gray-400">推定サイズ</div>
                    <div class="text-base font-bold text-indigo-300 mt-0.5">${formatBytes(totalBytes)}</div>
                </div>
            </div>
            <div class="mt-2.5 flex items-center justify-between text-[11px] text-gray-400 px-1">
                <span>状態: <strong class="text-amber-300">JSON閲覧モード（DB通信なし）</strong></span>
                <span>閲覧専用</span>
            </div>
        `;
        if (warnEl) {
            warnEl.textContent = '電波が不安定な環境向けの閲覧モードです。編集・削除・再同期はDB接続モードでご利用ください。';
            warnEl.classList.remove('hidden');
        }
        return;
    }

    let offlineItems = [];
    try {
        offlineItems = await getAllOfflineItems();
    } catch {
        offlineItems = cachedImages || [];
    }

    const savedCount = offlineItems.filter(it => it && it._savedToDevice !== false).length;
    const unsavedCount = offlineItems.length - savedCount;
    const totalBytes = offlineItems.reduce((acc, it) => acc + (it._byteSize || estimateItemBytes(it)), 0);
    const originalTotal = latestRemoteCount !== null ? latestRemoteCount : offlineItems.length;
    const isAllSaved = originalTotal > 0 ? (savedCount >= originalTotal && unsavedCount === 0) : true;
    const syncText = lastSyncAt
        ? new Date(lastSyncAt).toLocaleString('ja-JP', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
        : '端末キャッシュ表示中';

    summaryEl.innerHTML = `
        <div class="grid grid-cols-3 gap-2 text-center">
            <div class="bg-darkBg/80 border border-gray-800 rounded-xl p-2.5">
                <div class="text-[10px] text-gray-400">原本データ数</div>
                <div class="text-base font-bold text-gray-100 mt-0.5">${originalTotal}件</div>
            </div>
            <div class="bg-darkBg/80 border border-gray-800 rounded-xl p-2.5">
                <div class="text-[10px] text-gray-400">端末保存済み</div>
                <div class="text-base font-bold ${isAllSaved ? 'text-emerald-400' : 'text-amber-300'} mt-0.5">${savedCount}件</div>
            </div>
            <div class="bg-darkBg/80 border border-gray-800 rounded-xl p-2.5">
                <div class="text-[10px] text-gray-400">端末使用量</div>
                <div class="text-base font-bold text-indigo-300 mt-0.5">${formatBytes(totalBytes)}</div>
            </div>
        </div>
        <div class="mt-2.5 flex items-center justify-between text-[11px] text-gray-400 px-1">
            <span>状態: <strong class="${isAllSaved ? 'text-emerald-400' : 'text-amber-300'}">${isAllSaved ? '全件端末保存済み（オフライン表示可）' : '未保存または要確認あり'}</strong></span>
            <span>最終確認: ${syncText}</span>
        </div>
    `;

    if (warnEl) {
        if (lastSyncErrorMessage || unsavedCount > 0) {
            warnEl.textContent = lastSyncErrorMessage || `${unsavedCount}件が端末に未保存です。「端末へ再同期」をお試しください。`;
            warnEl.classList.remove('hidden');
        } else {
            warnEl.textContent = '';
            warnEl.classList.add('hidden');
        }
    }
}

function isWideLandscapeView() {
    return window.innerWidth >= 768 || (window.innerWidth > window.innerHeight && window.innerWidth >= 640);
}

function fitModalImagesToViewport() {
    const viewport = document.getElementById('modal-viewport');
    const modal = document.getElementById('fullmodal');
    const img = document.getElementById('modal-img');
    const secondImg = document.getElementById('modal-img-second');
    if (!viewport || !img) return;

    const isPairActive = Boolean(modal && modal.classList.contains('is-multi-pair') && secondImg && !secondImg.classList.contains('hidden'));

    const applyFitToElement = (el, slotEl) => {
        if (!el || el.classList.contains('hidden') || !el.src) return;
        const container = slotEl || viewport;
        const availW = container.clientWidth;
        const availH = container.clientHeight;
        if (!availW || !availH) return;

        const natW = el.naturalWidth;
        const natH = el.naturalHeight;
        if (!natW || !natH) {
            el.style.maxWidth = `${availW}px`;
            el.style.maxHeight = `${availH}px`;
            el.style.width = 'auto';
            el.style.height = 'auto';
            return;
        }

        const scale = Math.min(availW / natW, availH / natH);
        el.style.width = `${Math.max(1, Math.floor(natW * scale))}px`;
        el.style.height = `${Math.max(1, Math.floor(natH * scale))}px`;
        el.style.maxWidth = `${availW}px`;
        el.style.maxHeight = `${availH}px`;
    };

    applyFitToElement(img, isPairActive ? document.getElementById('modal-slot-first') : viewport);
    if (isPairActive && secondImg) {
        applyFitToElement(secondImg, document.getElementById('modal-slot-second'));
    }
}

function stopGalleryDbSubscription() {
    if (typeof unsubscribeGalleryDb === 'function') {
        unsubscribeGalleryDb();
        unsubscribeGalleryDb = null;
    }
}
window.stopGalleryDbSubscription = stopGalleryDbSubscription;

window.initGalleryApp = function() {
    if (isJsonViewerMode()) {
        stopGalleryDbSubscription();
        renderFeed(cachedImages);
        return;
    }

    loadFromOfflineCacheAndRender();
    if (!isAuthenticatedUser() || unsubscribeGalleryDb) return;

    window.showLoadingProgress?.('Database読み込み中...', 'リアルタイム同期を開始しています', 88);

    unsubscribeGalleryDb = onValue(imagesRef, async (snapshot) => {
        await syncRemoteSnapshotWithOfflineDb(snapshot.val());
        window.showLoadingProgress?.('Database接続完了', '表示を反映しました', 100);
        setTimeout(() => window.hideLoadingProgress?.(), 250);
    }, async (err) => {
        console.warn('Firebase購読エラー（オフライン複製データを維持）:', err);
        lastSyncErrorMessage = '通信できないため端末に保存された画像を表示しています';
        await loadFromOfflineCacheAndRender();
        window.hideLoadingProgress?.();
    });
};

window.addEventListener('gallery:authenticated', () => {
    if (!isJsonViewerMode()) {
        window.initGalleryApp();
    }
});

window.addEventListener('gallery:mode-changed', (e) => {
    if (e?.detail?.mode === 'json') {
        stopGalleryDbSubscription();
        renderFeed(cachedImages);
    } else if (e?.detail?.mode === 'database') {
        window.initGalleryApp();
    }
});

onAuthStateChanged(auth, (user) => {
    if (isJsonViewerMode()) return;
    if (user && !user.isAnonymous && window.galleryMode === 'database') {
        window.initGalleryApp();
    } else if (
        !user &&
        localStorage.getItem('memo_app_unlocked') !== 'true' &&
        sessionStorage.getItem('memo_app_unlocked') !== 'true'
    ) {
        stopGalleryDbSubscription();
    }
});

window.addEventListener('online', () => {
    if (!isJsonViewerMode()) {
        window.syncGalleryWithDevice(false);
    }
});

function normalizeSlides(item) {
    if (!item) return [];
    if (Array.isArray(item.images) && item.images.length > 0) {
        return item.images
            .filter(img => img && (typeof img === 'string' || img.src))
            .map((img, idx) => typeof img === 'string'
                ? { src: img, name: `${item.name || 'image'} (${idx + 1})` }
                : { src: img.src, name: img.name || item.name || `image_${idx + 1}.jpg` });
    }
    if (item.src) return [{ src: item.src, name: item.name || '無題の画像' }];
    return [];
}

function renderFeed(items) {
    const container = document.getElementById('feed-container');
    const emptyState = document.getElementById('empty-state');
    if (!container || !emptyState) return;
    container.innerHTML = '';

    if (!items || items.length === 0) {
        container.classList.add('hidden');
        emptyState.classList.remove('hidden');
        emptyState.classList.add('flex');
        return;
    }

    container.classList.remove('hidden');
    emptyState.classList.add('hidden');
    emptyState.classList.remove('flex');

    items.forEach(item => {
        const card = createCardElement(item);
        if (card) container.appendChild(card);
    });
}

function createCardElement(item) {
    const slides = normalizeSlides(item);
    if (!slides.length) return null;

    const isMulti = slides.length > 1;
    const isAudio = item.type === 'audio' || (slides[0] && typeof slides[0].src === 'string' && slides[0].src.startsWith('data:audio/'));
    const readonly = isJsonViewerMode();
    let activeIndex = 0;

    const formattedDate = new Date(item.timestamp || Date.now()).toLocaleString('ja-JP', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });

    const card = document.createElement('article');
    card.className = 'bg-cardBg border border-gray-800/80 rounded-2xl overflow-hidden shadow-xl flex flex-col mb-4 transition-all hover:border-gray-700/80';
    card.dataset.id = item.id;

    const titleText = isMulti ? `${item.name || '無題の投稿'} (${slides.length}枚)` : (item.name || '無題の画像');

    card.innerHTML = `
        <div class="px-3.5 py-3 flex items-center justify-between border-b border-gray-800/50 bg-cardBg">
            <div class="flex items-center gap-2.5 min-w-0">
                <div class="w-7 h-7 shrink-0 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-500 flex items-center justify-center text-white text-[10px] font-bold">
                    <i class="fa-solid fa-user"></i>
                </div>
                <div class="min-w-0">
                    <p class="text-xs font-semibold text-gray-200 line-clamp-1">${escapeHtml(titleText)}</p>
                    <p class="text-[10px] text-gray-400">${formattedDate}</p>
                </div>
            </div>
            <div class="flex items-center gap-1 shrink-0">
                ${isMulti && !isAudio && !readonly ? `
                <button type="button" class="reorder-btn h-8 px-2.5 rounded-full flex items-center justify-center gap-1 text-indigo-300 hover:text-white bg-indigo-500/15 hover:bg-indigo-600/40 border border-indigo-500/30 transition text-[11px] font-semibold" title="画像の並び替え">
                    <i class="fa-solid fa-arrow-up-down text-[10px]"></i><span>並び替え</span>
                </button>` : ''}
                ${!isAudio ? `
                <button type="button" class="download-btn w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:text-white hover:bg-gray-800 transition" title="表示中の画像をダウンロード">
                    <i class="fa-solid fa-download text-xs"></i>
                </button>` : ''}
                ${!readonly ? `
                <button type="button" class="delete-btn w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:text-red-400 hover:bg-gray-800 transition" title="削除">
                    <i class="fa-regular fa-trash-can text-xs"></i>
                </button>` : ''}
            </div>
        </div>

        <div class="relative w-full aspect-[9/16] bg-black overflow-hidden cursor-pointer group image-container">
            <img src="${slides[0].src}" alt="${escapeHtml(slides[0].name)}" class="card-slide-img w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" decoding="async">
            <div class="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                <span class="bg-black/60 text-white text-xs px-3 py-1.5 rounded-full backdrop-blur-md flex items-center gap-1.5 border border-white/10">
                    <i class="fa-solid fa-expand text-xs"></i> 拡大表示
                </span>
            </div>
            ${isMulti ? `
                <span class="slide-badge absolute top-3 right-3 bg-black/70 text-white text-[11px] font-semibold px-2.5 py-1 rounded-full backdrop-blur-md border border-white/10 z-10 pointer-events-none">1 / ${slides.length}</span>
                <button type="button" class="slide-prev-btn hidden absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 hover:bg-black/80 text-white items-center justify-center z-10 backdrop-blur-md border border-white/10 transition" title="前の画像"><i class="fa-solid fa-chevron-left text-xs"></i></button>
                <button type="button" class="slide-next-btn absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center z-10 backdrop-blur-md border border-white/10 transition" title="次の画像"><i class="fa-solid fa-chevron-right text-xs"></i></button>
                <div class="slide-dots absolute bottom-3 left-0 right-0 flex justify-center gap-1.5 z-10 pointer-events-none">
                    ${slides.map((_, idx) => `<span class="h-1.5 rounded-full transition-all ${idx === 0 ? 'w-4 bg-white' : 'w-1.5 bg-white/40'}"></span>`).join('')}
                </div>
            ` : ''}
            ${item.caption ? `<div class="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-3.5 pt-8 text-xs text-gray-200 backdrop-blur-[1px]"><p class="line-clamp-2">${escapeHtml(item.caption)}</p></div>` : ''}
        </div>
    `;

    const imgContainer = card.querySelector('.image-container');
    const slideImg = card.querySelector('.card-slide-img');
    const badgeEl = card.querySelector('.slide-badge');
    const prevBtn = card.querySelector('.slide-prev-btn');
    const nextBtn = card.querySelector('.slide-next-btn');
    const dotsEl = card.querySelector('.slide-dots');

    function updateCardSlide(nextIdx) {
        if (nextIdx < 0 || nextIdx >= slides.length) return;
        activeIndex = nextIdx;
        slideImg.src = slides[activeIndex].src;
        slideImg.alt = slides[activeIndex].name;
        if (badgeEl) badgeEl.textContent = `${activeIndex + 1} / ${slides.length}`;
        if (prevBtn) { prevBtn.classList.toggle('hidden', activeIndex === 0); prevBtn.classList.toggle('flex', activeIndex > 0); }
        if (nextBtn) { nextBtn.classList.toggle('hidden', activeIndex === slides.length - 1); nextBtn.classList.toggle('flex', activeIndex < slides.length - 1); }
        if (dotsEl) {
            Array.from(dotsEl.children).forEach((dot, idx) => {
                dot.className = `h-1.5 rounded-full transition-all ${idx === activeIndex ? 'w-4 bg-white' : 'w-1.5 bg-white/40'}`;
            });
        }
    }

    prevBtn?.addEventListener('click', (e) => { e.stopPropagation(); updateCardSlide(activeIndex - 1); });
    nextBtn?.addEventListener('click', (e) => { e.stopPropagation(); updateCardSlide(activeIndex + 1); });

    let cardTouchStartX = 0, cardTouchStartY = 0, cardSwiped = false;
    imgContainer.addEventListener('touchstart', (e) => {
        if (e.touches.length === 1) { cardTouchStartX = e.touches[0].clientX; cardTouchStartY = e.touches[0].clientY; cardSwiped = false; }
    }, { passive: true });
    imgContainer.addEventListener('touchend', (e) => {
        if (!isMulti || e.changedTouches.length === 0) return;
        const dx = e.changedTouches[0].clientX - cardTouchStartX;
        const dy = e.changedTouches[0].clientY - cardTouchStartY;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) {
            cardSwiped = true;
            if (dx < 0 && activeIndex < slides.length - 1) updateCardSlide(activeIndex + 1);
            else if (dx > 0 && activeIndex > 0) updateCardSlide(activeIndex - 1);
        }
    }, { passive: true });
    imgContainer.addEventListener('click', () => {
        if (cardSwiped) { cardSwiped = false; return; }
        openFullModal(slides, activeIndex);
    });

    card.querySelector('.reorder-btn')?.addEventListener('click', (e) => { e.stopPropagation(); openReorderModal(item, slides); });
    card.querySelector('.download-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        const target = slides[activeIndex] || slides[0];
        downloadImageAsJpg(target.src, target.name || 'image.jpg');
    });
    card.querySelector('.delete-btn')?.addEventListener('click', (e) => { e.stopPropagation(); promptDelete(item.id); });

    return card;
}

/* 並び替えモーダル制御 */
function openReorderModal(item, slides) {
    if (isJsonViewerMode()) return;
    const modal = document.getElementById('reorder-modal');
    const titleEl = document.getElementById('reorder-post-title');
    if (!modal || !item || !item.id) return;
    reorderPostId = item.id;
    reorderSlides = slides.map(s => ({ src: s.src, name: s.name }));
    draggedReorderIndex = null;
    if (titleEl) titleEl.textContent = item.name || '無題の投稿';
    renderReorderList();
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function closeReorderModal() {
    const modal = document.getElementById('reorder-modal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    reorderPostId = null;
    reorderSlides = [];
    draggedReorderIndex = null;
}

function moveReorderSlide(fromIdx, toIdx) {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= reorderSlides.length || toIdx >= reorderSlides.length) return;
    const [moved] = reorderSlides.splice(fromIdx, 1);
    reorderSlides.splice(toIdx, 0, moved);
    renderReorderList();
}

function renderReorderList() {
    const listEl = document.getElementById('reorder-list');
    if (!listEl) return;
    listEl.innerHTML = '';

    reorderSlides.forEach((slide, idx) => {
        const tile = document.createElement('div');
        tile.className = 'bg-darkBg/90 border border-gray-800 rounded-xl overflow-hidden flex flex-col transition select-none';
        tile.draggable = true;
        tile.dataset.index = idx;
        tile.innerHTML = `
            <div class="relative aspect-[3/4] bg-black overflow-hidden">
                <img src="${slide.src}" alt="${escapeHtml(slide.name)}" class="w-full h-full object-cover pointer-events-none" loading="lazy">
                <span class="absolute top-2 left-2 bg-indigo-600/90 text-white text-[11px] font-bold px-2 py-0.5 rounded-full shadow">${idx + 1}枚目</span>
            </div>
            <div class="p-2 flex items-center justify-between gap-1 bg-cardBg/80 border-t border-gray-800/70">
                <button type="button" class="move-left-btn flex-1 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 disabled:opacity-30 disabled:pointer-events-none text-gray-200 text-xs flex items-center justify-center transition" ${idx === 0 ? 'disabled' : ''}><i class="fa-solid fa-chevron-left"></i></button>
                <button type="button" class="move-right-btn flex-1 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 disabled:opacity-30 disabled:pointer-events-none text-gray-200 text-xs flex items-center justify-center transition" ${idx === reorderSlides.length - 1 ? 'disabled' : ''}><i class="fa-solid fa-chevron-right"></i></button>
            </div>
        `;
        tile.querySelector('.move-left-btn')?.addEventListener('click', (e) => { e.stopPropagation(); moveReorderSlide(idx, idx - 1); });
        tile.querySelector('.move-right-btn')?.addEventListener('click', (e) => { e.stopPropagation(); moveReorderSlide(idx, idx + 1); });
        tile.addEventListener('dragstart', () => { draggedReorderIndex = idx; tile.classList.add('opacity-50', 'border-indigo-500'); });
        tile.addEventListener('dragend', () => { tile.classList.remove('opacity-50', 'border-indigo-500'); draggedReorderIndex = null; });
        tile.addEventListener('dragover', (e) => { e.preventDefault(); tile.classList.add('border-indigo-400'); });
        tile.addEventListener('dragleave', () => tile.classList.remove('border-indigo-400'));
        tile.addEventListener('drop', (e) => {
            e.preventDefault();
            tile.classList.remove('border-indigo-400');
            if (draggedReorderIndex !== null && draggedReorderIndex !== idx) {
                moveReorderSlide(draggedReorderIndex, idx);
                draggedReorderIndex = null;
            }
        });
        listEl.appendChild(tile);
    });
}

async function saveReorderedSlides() {
    if (isJsonViewerMode() || !reorderPostId || !reorderSlides.length) return;
    const saveBtn = document.getElementById('save-reorder-btn');
    if (saveBtn) { saveBtn.disabled = true; saveBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> 保存中...'; }
    try {
        const patch = { src: reorderSlides[0].src, images: reorderSlides };
        await update(ref(db, 'gallery_images/' + reorderPostId), patch);
        const existing = cachedImages.find(it => String(it.id) === String(reorderPostId));
        await putOfflineItem({ ...(existing || { id: reorderPostId, timestamp: Date.now() }), ...patch, _savedAt: Date.now() });
        await loadFromOfflineCacheAndRender();
        closeReorderModal();
        showToast('画像の並び順を保存しました');
    } catch (err) {
        console.error('並び順保存エラー:', err);
        showToast('並び順の保存に失敗しました', 'delete');
    } finally {
        if (saveBtn) { saveBtn.disabled = false; saveBtn.innerHTML = '<i class="fa-solid fa-check"></i> 順番を保存'; }
    }
}

function initGalleryEvents() {
    if (window._galleryEventsBound) return;
    window._galleryEventsBound = true;

    ['image-upload-input', 'empty-upload-input', 'footer-upload-input'].forEach(id => {
        document.getElementById(id)?.addEventListener('change', handleFileSelect);
    });

    document.getElementById('btn-open-storage-status')?.addEventListener('click', (e) => { e.stopPropagation(); openStorageStatusModal(); });
    document.getElementById('close-storage-status-modal')?.addEventListener('click', (e) => { e.stopPropagation(); closeStorageStatusModal(); });
    document.getElementById('close-storage-status-footer-btn')?.addEventListener('click', (e) => { e.stopPropagation(); closeStorageStatusModal(); });

    document.getElementById('resync-storage-btn')?.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (isJsonViewerMode()) return;
        const btn = e.currentTarget;
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> 同期中...';
        try {
            await window.syncGalleryWithDevice(true);
            await renderStorageStatusDetails();
        } finally {
            btn.disabled = false;
            btn.innerHTML = '<i class="fa-solid fa-rotate"></i> 端末へ再同期';
        }
    });

    document.getElementById('close-reorder-modal')?.addEventListener('click', (e) => { e.stopPropagation(); closeReorderModal(); });
    document.getElementById('cancel-reorder-btn')?.addEventListener('click', (e) => { e.stopPropagation(); closeReorderModal(); });
    document.getElementById('save-reorder-btn')?.addEventListener('click', (e) => { e.stopPropagation(); saveReorderedSlides(); });

    document.getElementById('btn-scroll-top')?.addEventListener('click', () => {
        document.getElementById('feed-container')?.scrollTo({ top: 0, behavior: 'smooth' });
    });

    document.getElementById('btn-reset-demo')?.addEventListener('click', async () => {
        if (isJsonViewerMode()) return;
        if (confirm('保存されているすべての画像を完全に削除しますか？')) {
            await remove(imagesRef);
            await clearOfflineItems();
            await loadFromOfflineCacheAndRender();
            showToast('すべての画像を削除しました', 'delete');
        }
    });

    document.getElementById('close-modal-btn')?.addEventListener('click', (e) => { e.stopPropagation(); closeModal(); });
    document.getElementById('modal-prev-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        const step = isWideLandscapeView() && modalSlides.length > 1 ? 2 : 1;
        if (modalCurrentIndex > 0) setModalSlide(Math.max(0, modalCurrentIndex - step));
    });
    document.getElementById('modal-next-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        const step = isWideLandscapeView() && modalSlides.length > 1 ? 2 : 1;
        if (modalCurrentIndex + step < modalSlides.length) setModalSlide(modalCurrentIndex + step);
    });

    window.addEventListener('resize', () => {
        const modal = document.getElementById('fullmodal');
        if (modal && !modal.classList.contains('hidden') && modalSlides.length > 0) setModalSlide(modalCurrentIndex);
    });

    document.getElementById('modal-img')?.addEventListener('load', () => { if (currentScale === 1) fitModalImagesToViewport(); });
    document.getElementById('modal-img-second')?.addEventListener('load', () => { if (currentScale === 1) fitModalImagesToViewport(); });

    document.getElementById('fullmodal')?.addEventListener('click', (e) => {
        if (currentScale === 1 && ['fullmodal', 'modal-viewport', 'modal-slot-first', 'modal-slot-second'].includes(e.target.id)) {
            closeModal();
        }
    });

    document.getElementById('cancel-delete-btn')?.addEventListener('click', closeDeleteModal);
    document.getElementById('confirm-delete-btn')?.addEventListener('click', async () => {
        if (isJsonViewerMode() || !itemToDeleteId) return;
        const targetId = itemToDeleteId;
        await remove(ref(db, 'gallery_images/' + targetId));
        await deleteOfflineItem(targetId);
        closeDeleteModal();
        await loadFromOfflineCacheAndRender();
        showToast('画像を削除しました', 'delete');
    });

    setupImageZoomAndPan();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initGalleryEvents);
} else {
    initGalleryEvents();
}

async function handleFileSelect(e) {
    if (isJsonViewerMode()) {
        window.showModal?.('JSON閲覧モード', '新規投稿はDatabase接続モードでのみ利用できます。');
        e.target.value = '';
        return;
    }

    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    const collectedSlides = [];
    let loadedPdfPagesCount = 0;

    for (const file of files) {
        if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
            showLoading('PDFを変換中...', `${file.name} を読み込んでいます`);
            try {
                const pageImages = await convertPdfToJpg(file);
                pageImages.forEach((src, i) => {
                    collectedSlides.push({ src, name: `${file.name} - Page ${i + 1}` });
                    loadedPdfPagesCount++;
                });
            } catch (err) {
                console.error('PDF Conversion Error:', err);
                showToast('PDFの変換に失敗しました', 'delete');
            } finally {
                hideLoading();
            }
        } else if (file.type.startsWith('image/')) {
            try {
                const dataUrl = await readFileAsDataURL(file);
                collectedSlides.push({ src: dataUrl, name: file.name });
            } catch (err) {
                console.error('File reading error:', err);
            }
        }
    }

    if (collectedSlides.length > 0) {
        const now = new Date();
        const dateStr = `${now.getMonth() + 1}月${now.getDate()}日 ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const postTitle = collectedSlides.length > 1
            ? `${collectedSlides[0].name.replace(/ - Page \d+$/, '')} (${dateStr})`
            : collectedSlides[0].name;

        const newId = 'img_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4);
        const newItem = {
            id: newId,
            src: collectedSlides[0].src,
            images: collectedSlides,
            name: postTitle,
            timestamp: Date.now(),
            ownerUid: auth?.currentUser?.uid || null
        };

        await set(ref(db, 'gallery_images/' + newId), newItem);
        try {
            await putOfflineItem({ ...newItem, _savedAt: Date.now() });
            await loadFromOfflineCacheAndRender();
        } catch (err) {
            console.error('新規画像端末保存エラー:', err);
            lastSyncErrorMessage = '一部の画像を端末に保存できませんでした';
        }

        const msg = collectedSlides.length > 1
            ? `1つの投稿に ${collectedSlides.length}枚の画像をまとめました`
            : (loadedPdfPagesCount > 0 ? 'PDFからJPG画像を保存しました' : '画像を保存しました');
        showToast(msg);
    }

    e.target.value = '';
}

async function convertPdfToJpg(file) {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const images = [];

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        updateLoadingText(`PDFを変換中 (${pageNum}/${pdf.numPages}ページ)...`);
        const page = await pdf.getPage(pageNum);
        const viewport = page.getViewport({ scale: 2.0 });
        const canvas = document.createElement('canvas');
        canvas.height = viewport.height;
        canvas.width = viewport.width;
        await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
        images.push(canvas.toDataURL('image/jpeg', 0.9));
    }

    return images;
}

function showLoading(title, desc) {
    const overlay = document.getElementById('loading-overlay');
    document.getElementById('loading-title').textContent = title;
    document.getElementById('loading-desc').textContent = desc;
    overlay.classList.remove('hidden');
    overlay.classList.add('flex');
}

function updateLoadingText(title) {
    document.getElementById('loading-title').textContent = title;
}

function hideLoading() {
    const overlay = document.getElementById('loading-overlay');
    overlay.classList.add('hidden');
    overlay.classList.remove('flex');
}

function readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

function downloadImageAsJpg(url, filename) {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        canvas.getContext('2d').drawImage(img, 0, 0);
        const jpgDataUrl = canvas.toDataURL('image/jpeg', 0.9);
        const baseName = filename.substring(0, filename.lastIndexOf('.')) || filename || 'image';
        const a = document.createElement('a');
        a.href = jpgDataUrl;
        a.download = `${baseName}.jpg`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        showToast('JPEG形式でダウンロードしました');
    };
    img.onerror = () => showToast('ダウンロードに失敗しました', 'delete');
    img.src = url;
}

function promptDelete(id) {
    if (isJsonViewerMode()) return;
    itemToDeleteId = id;
    const modal = document.getElementById('delete-modal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function closeDeleteModal() {
    itemToDeleteId = null;
    const modal = document.getElementById('delete-modal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
}

function updateModalNavigationUI(isPairActive = false) {
    const counterEl = document.getElementById('modal-counter');
    const prevBtn = document.getElementById('modal-prev-btn');
    const nextBtn = document.getElementById('modal-next-btn');
    const dotsEl = document.getElementById('modal-dots');
    const isMulti = modalSlides.length > 1;

    if (counterEl) {
        counterEl.classList.toggle('hidden', !isMulti);
        counterEl.textContent = (isPairActive && modalCurrentIndex + 1 < modalSlides.length)
            ? `${modalCurrentIndex + 1}-${modalCurrentIndex + 2} / ${modalSlides.length}`
            : `${modalCurrentIndex + 1} / ${modalSlides.length}`;
    }
    if (prevBtn) { prevBtn.classList.toggle('hidden', !isMulti || modalCurrentIndex === 0); prevBtn.classList.toggle('flex', isMulti && modalCurrentIndex > 0); }
    if (nextBtn) {
        const hasNext = isPairActive ? modalCurrentIndex + 2 < modalSlides.length : modalCurrentIndex < modalSlides.length - 1;
        nextBtn.classList.toggle('hidden', !isMulti || !hasNext);
        nextBtn.classList.toggle('flex', isMulti && hasNext);
    }
    if (dotsEl) {
        dotsEl.classList.toggle('hidden', !isMulti);
        dotsEl.classList.toggle('flex', isMulti);
        dotsEl.innerHTML = isMulti ? modalSlides.map((_, idx) => {
            const active = isPairActive ? (idx === modalCurrentIndex || idx === modalCurrentIndex + 1) : (idx === modalCurrentIndex);
            return `<span class="h-1.5 rounded-full transition-all ${active ? 'w-4 bg-white' : 'w-1.5 bg-white/40'}"></span>`;
        }).join('') : '';
    }
}

function setModalSlide(index) {
    if (index < 0 || index >= modalSlides.length) return;
    const modal = document.getElementById('fullmodal');
    const isPairActive = Boolean(modal && modalSlides.length > 1 && isWideLandscapeView());
    if (isPairActive && index > 0 && index === modalSlides.length - 1) {
        index = Math.max(0, modalSlides.length - 2);
    }

    modalCurrentIndex = index;
    const slide = modalSlides[modalCurrentIndex];
    const nextSlide = isPairActive ? modalSlides[modalCurrentIndex + 1] : null;
    const img = document.getElementById('modal-img');
    const secondImg = document.getElementById('modal-img-second');
    const secondSlot = document.getElementById('modal-slot-second');
    const dlBtn = document.getElementById('modal-download-btn');

    modal?.classList.toggle('is-multi-pair', isPairActive);
    if (img) { img.src = slide.src; img.alt = slide.name || 'Full view'; }

    if (secondImg && secondSlot) {
        if (nextSlide) {
            secondImg.src = nextSlide.src; secondImg.alt = nextSlide.name || 'Full view second';
            secondImg.classList.remove('hidden'); secondSlot.classList.remove('hidden', 'is-hidden-slot');
        } else {
            secondImg.src = ''; secondImg.alt = '';
            secondImg.classList.add('hidden'); secondSlot.classList.add('hidden', 'is-hidden-slot');
        }
    }

    if (dlBtn) {
        dlBtn.onclick = (e) => { e.stopPropagation(); downloadImageAsJpg(slide.src, slide.name || 'gallery_image.jpg'); };
    }

    window.resetZoom?.();
    fitModalImagesToViewport();
    updateModalNavigationUI(isPairActive);
}

function openFullModal(slidesOrSrc, startIndexOrFilename = 0) {
    const modal = document.getElementById('fullmodal');
    if (!modal) return;
    modalSlides = Array.isArray(slidesOrSrc)
        ? slidesOrSrc
        : [{ src: slidesOrSrc, name: typeof startIndexOrFilename === 'string' ? startIndexOrFilename : 'gallery_image.jpg' }];
    modalCurrentIndex = Array.isArray(slidesOrSrc) && typeof startIndexOrFilename === 'number' ? startIndexOrFilename : 0;
    if (!modalSlides.length || !modalSlides[0].src) return;

    modal.classList.remove('hidden');
    modal.classList.add('flex');
    setModalSlide(modalCurrentIndex);
    requestAnimationFrame(() => { modal.classList.remove('opacity-0'); modal.classList.add('opacity-100'); fitModalImagesToViewport(); });
}

function closeModal() {
    const modal = document.getElementById('fullmodal');
    const img = document.getElementById('modal-img');
    const secondImg = document.getElementById('modal-img-second');
    const secondSlot = document.getElementById('modal-slot-second');
    if (!modal) return;
    modal.classList.remove('opacity-100');
    modal.classList.add('opacity-0');
    setTimeout(() => {
        modal.classList.add('hidden');
        modal.classList.remove('flex', 'is-multi-pair');
        if (img) { img.src = ''; img.style.cssText = ''; }
        if (secondImg) { secondImg.src = ''; secondImg.style.cssText = ''; secondImg.classList.add('hidden'); }
        secondSlot?.classList.add('hidden', 'is-hidden-slot');
        modalSlides = [];
        modalCurrentIndex = 0;
        window.resetZoom?.();
    }, 250);
}

function setupImageZoomAndPan() {
    const modalImg = document.getElementById('modal-img');
    const modalImgSecond = document.getElementById('modal-img-second');
    const viewport = document.getElementById('modal-viewport');
    if (!modalImg || !viewport) return;

    let activeZoomTarget = modalImg, swipeStartX = 0, swipeStartY = 0, isSwipeTracking = false;

    const getTargetTransformStyle = (target) => target === activeZoomTarget
        ? `translate3d(${translateX}px, ${translateY}px, 0) scale(${currentScale})`
        : 'translate3d(0, 0, 0) scale(1)';

    function updateTransform(withTransition = false) {
        if (currentScale <= 1) { translateX = 0; translateY = 0; }
        const transitionValue = withTransition ? 'transform 0.2s ease-out' : 'transform 0.04s linear';
        modalImg.style.transition = transitionValue;
        modalImg.style.transform = getTargetTransformStyle(modalImg);
        if (modalImgSecond && !modalImgSecond.classList.contains('hidden')) {
            modalImgSecond.style.transition = transitionValue;
            modalImgSecond.style.transform = getTargetTransformStyle(modalImgSecond);
        }
    }

    window.resetZoom = () => {
        currentScale = 1; translateX = 0; translateY = 0; isDragging = false; isSwipeTracking = false; activeZoomTarget = modalImg;
        updateTransform(false);
    };

    const resolveZoomTarget = (el) => (modalImgSecond && !modalImgSecond.classList.contains('hidden') && el === modalImgSecond) ? modalImgSecond : modalImg;
    const getTouchDistance = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);

    viewport.addEventListener('wheel', (e) => {
        e.preventDefault();
        activeZoomTarget = resolveZoomTarget(e.target);
        currentScale = Math.min(Math.max(currentScale + (e.deltaY < 0 ? 0.25 : -0.25), minScale), maxScale);
        if (currentScale === 1) { translateX = 0; translateY = 0; }
        updateTransform(true);
    }, { passive: false });

    viewport.addEventListener('touchstart', (e) => {
        activeZoomTarget = resolveZoomTarget(e.target);
        if (e.touches.length === 2) {
            e.preventDefault(); isDragging = false; isSwipeTracking = false;
            initialPinchDistance = getTouchDistance(e.touches); initialScale = currentScale;
        } else if (e.touches.length === 1) {
            const now = Date.now();
            if (now - lastTapTime < 280) {
                e.preventDefault(); isSwipeTracking = false;
                currentScale = currentScale > 1.05 ? 1 : 2.5; translateX = 0; translateY = 0;
                updateTransform(true); lastTapTime = 0; return;
            }
            lastTapTime = now;
            if (currentScale > 1) {
                isDragging = true; isSwipeTracking = false;
                startX = e.touches[0].clientX - translateX; startY = e.touches[0].clientY - translateY;
            } else {
                isSwipeTracking = true; swipeStartX = e.touches[0].clientX; swipeStartY = e.touches[0].clientY;
            }
        }
    }, { passive: false });

    viewport.addEventListener('touchmove', (e) => {
        if (e.touches.length === 2 && initialPinchDistance > 0) {
            e.preventDefault();
            currentScale = Math.min(Math.max(initialScale * (getTouchDistance(e.touches) / initialPinchDistance), minScale), maxScale);
            if (currentScale <= 1.02) { currentScale = 1; translateX = 0; translateY = 0; }
            updateTransform(false);
        } else if (e.touches.length === 1 && isDragging && currentScale > 1) {
            e.preventDefault();
            translateX = e.touches[0].clientX - startX; translateY = e.touches[0].clientY - startY;
            updateTransform(false);
        } else if (e.touches.length === 1 && isSwipeTracking && currentScale === 1 && modalSlides.length > 1) {
            const dx = e.touches[0].clientX - swipeStartX;
            if (Math.abs(dx) > Math.abs(e.touches[0].clientY - swipeStartY)) {
                e.preventDefault();
                const clampedDx = Math.max(-120, Math.min(120, dx * 0.45));
                modalImg.style.transition = 'none';
                modalImg.style.transform = `translate3d(${clampedDx}px, 0, 0) scale(1)`;
            }
        }
    }, { passive: false });

    viewport.addEventListener('touchend', (e) => {
        if (e.touches.length < 2) initialPinchDistance = 0;
        if (e.touches.length === 0) {
            const step = isWideLandscapeView() && modalSlides.length > 1 ? 2 : 1;
            if (isSwipeTracking && currentScale === 1 && e.changedTouches.length > 0 && modalSlides.length > 1) {
                const dx = e.changedTouches[0].clientX - swipeStartX;
                const dy = e.changedTouches[0].clientY - swipeStartY;
                if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.2) {
                    if (dx < 0 && modalCurrentIndex + step < modalSlides.length) { setModalSlide(modalCurrentIndex + step); return; }
                    if (dx > 0 && modalCurrentIndex > 0) { setModalSlide(Math.max(0, modalCurrentIndex - step)); return; }
                }
            }
            isDragging = false; isSwipeTracking = false;
            if (currentScale <= 1) { currentScale = 1; translateX = 0; translateY = 0; updateTransform(true); }
        }
    });

    let mouseDownX = 0, mouseDownY = 0, isMouseSwiping = false;
    viewport.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        activeZoomTarget = resolveZoomTarget(e.target);
        if (currentScale > 1) { e.preventDefault(); isDragging = true; startX = e.clientX - translateX; startY = e.clientY - translateY; viewport.style.cursor = 'grabbing'; }
        else if (modalSlides.length > 1) { isMouseSwiping = true; mouseDownX = e.clientX; mouseDownY = e.clientY; }
    });
    window.addEventListener('mousemove', (e) => {
        if (isDragging && currentScale > 1) { translateX = e.clientX - startX; translateY = e.clientY - startY; updateTransform(false); }
    });
    window.addEventListener('mouseup', (e) => {
        const step = isWideLandscapeView() && modalSlides.length > 1 ? 2 : 1;
        if (isMouseSwiping && currentScale === 1 && modalSlides.length > 1) {
            const dx = e.clientX - mouseDownX, dy = e.clientY - mouseDownY;
            if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.2) {
                if (dx < 0 && modalCurrentIndex + step < modalSlides.length) setModalSlide(modalCurrentIndex + step);
                else if (dx > 0 && modalCurrentIndex > 0) setModalSlide(Math.max(0, modalCurrentIndex - step));
            }
        }
        isMouseSwiping = false; isDragging = false; viewport.style.cursor = 'default';
    });
}

function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    const icon = type === 'delete' ? 'fa-trash-can' : 'fa-circle-check';
    const iconColor = type === 'delete' ? 'text-red-400' : 'text-emerald-400';
    toast.className = 'bg-gray-800/90 border border-gray-700/80 text-gray-100 text-xs py-2.5 px-4 rounded-full shadow-2xl backdrop-blur-md flex items-center gap-2 transition-all duration-300 opacity-0 translate-y-[-10px]';
    toast.innerHTML = `<i class="fa-solid ${icon} ${iconColor}"></i> <span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);
    setTimeout(() => toast.classList.remove('opacity-0', 'translate-y-[-10px]'), 10);
    setTimeout(() => { toast.classList.add('opacity-0', 'translate-y-[-10px]'); setTimeout(() => toast.remove(), 300); }, 2500);
}

function escapeHtml(str) {
    if (!str) return '';
    return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}
