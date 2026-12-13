import { ref, onValue, set } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";
import { db, waitForFirebaseAuth, showModal } from "./config.js";

const customTilesRef = ref(db, "custom_tiles");

let tiles = [];
let editingId = null;
let isSubscribed = false;

const defaultTiles = [
  { id: "t1", title: "Google", url: "https://google.com", desc: "検索エンジン", bg: "#1d4ed8", titleColor: "#ffffff", descColor: "#bfdbfe" },
  { id: "t2", title: "YouTube", url: "https://youtube.com", desc: "動画", bg: "#991b1b", titleColor: "#ffffff", descColor: "#fecaca" },
  { id: "t3", title: "GitHub", url: "https://github.com", desc: "コード共有", bg: "#1f2937", titleColor: "#ffffff", descColor: "#d1d5db" },
  { id: "t4", title: "ChatGPT", url: "https://chat.openai.com", desc: "AIチャット", bg: "#0f766e", titleColor: "#ffffff", descColor: "#ccfbf1" }
];

function injectTileModalStyles() {
  if (document.getElementById("ctm-styles")) return;
  const style = document.createElement("style");
  style.id = "ctm-styles";
  style.textContent = `
    #ctm-modal-overlay {
      z-index: 10005;
      padding: 0;
    }
    #ctm-modal-container {
      background-color: #0b0c15;
      border: 1px solid rgba(168, 85, 247, 0.35);
      border-radius: 18px;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.75), 0 0 25px rgba(168, 85, 247, 0.2);
      position: relative;
    }
    .ctm-header {
      height: 52px;
      min-height: 52px;
      background: rgba(19, 27, 46, 0.95);
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 14px;
      gap: 8px;
    }
    .ctm-header-title {
      font-size: 0.98rem;
      font-weight: 700;
      background: linear-gradient(135deg, #a855f7 0%, #ec4899 50%, #3b82f6 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .ctm-header-actions {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
    }
    .ctm-btn {
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 8px;
      padding: 6px 11px;
      font-size: 0.78rem;
      font-weight: 600;
      font-family: inherit;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      background: rgba(255, 255, 255, 0.06);
      color: #f1f5f9;
      transition: opacity 0.15s ease, background 0.15s ease;
    }
    .ctm-btn:hover { opacity: 0.88; }
    .ctm-btn-primary {
      background: linear-gradient(135deg, #9333ea 0%, #db2777 100%);
      color: #ffffff;
      border-color: transparent;
    }
    .ctm-stage {
      flex: 1;
      width: 100%;
      overflow-y: auto;
      overflow-x: hidden;
      display: flex;
      align-items: flex-start;
      justify-content: center; padding: 12px;
      background: #0b0c15;
    }
    .ctm-grid {
      display: grid;
      gap: 0;
      justify-content: center;
      align-content: center;
    }
    .ctm-tile {
      aspect-ratio: 1 / 1;
      border-radius: 0;
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
      padding: 12px;
      text-decoration: none;
      position: relative;
      overflow: hidden;
      border: 1px solid rgba(255, 255, 255, 0.08);
      transition: filter 0.15s ease;
      cursor: pointer;
    }
    .ctm-tile::before {
      content: "";
      position: absolute;
      inset: 0;
      background: linear-gradient(180deg, rgba(0,0,0,0) 35%, rgba(0,0,0,0.48) 100%);
      pointer-events: none;
    }
    .ctm-tile:hover {
      filter: brightness(1.14);
    }
    .ctm-tile-title {
      font-size: 0.92rem;
      font-weight: 700;
      line-height: 1.25;
      position: relative;
      z-index: 1;
      word-break: break-word;
    }
    .ctm-tile-desc {
      font-size: 0.7rem;
      font-weight: 400;
      line-height: 1.3;
      margin-top: 3px;
      position: relative;
      z-index: 1;
      opacity: 0.92;
      word-break: break-word;
    }
    .ctm-tile-edit-hint {
      position: absolute;
      top: 6px;
      right: 6px;
      width: 26px;
      height: 26px;
      border-radius: 5px;
      background: rgba(0, 0, 0, 0.32);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.75rem;
      z-index: 2;
      border: 1px solid rgba(255, 255, 255, 0.18);
      opacity: 0.78;
    }
    .ctm-empty-state {
      text-align: center;
      color: #94a3b8;
      padding: 20px;
    }
    .ctm-empty-state p {
      margin-bottom: 14px;
      font-size: 0.88rem;
    }
    .ctm-sub-overlay {
      position: absolute;
      inset: 0;
      background: rgba(0, 0, 0, 0.62);
      opacity: 0;
      visibility: hidden;
      transition: opacity 0.2s ease, visibility 0.2s ease;
      z-index: 20;
    }
    .ctm-sub-overlay.open {
      opacity: 1;
      visibility: visible;
    }
    .ctm-panel {
      position: absolute;
      top: 0;
      right: 0;
      width: 380px;
      max-width: 100%;
      height: 100%;
      background: #131b2e;
      box-shadow: -8px 0 36px rgba(0, 0, 0, 0.55);
      transform: translateX(100%);
      transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);
      z-index: 25;
      display: flex;
      flex-direction: column;
      border-left: 1px solid rgba(255, 255, 255, 0.1);
    }
    .ctm-panel.open {
      transform: translateX(0);
    }
    .ctm-panel-header {
      padding: 14px 16px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .ctm-panel-header h3 {
      font-size: 0.98rem;
      font-weight: 700;
      color: #f1f5f9;
    }
    .ctm-panel-body {
      flex: 1;
      overflow-y: auto;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .ctm-form-group {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .ctm-form-group label {
      font-size: 0.72rem;
      font-weight: 600;
      color: #94a3b8;
      letter-spacing: 0.04em;
    }
    .ctm-form-group input[type="text"],
    .ctm-form-group input[type="url"],
    .ctm-form-group textarea {
      padding: 9px 11px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 8px;
      font-family: inherit;
      font-size: 0.88rem;
      background: rgba(0, 0, 0, 0.28);
      color: #f1f5f9;
      outline: none;
      height: auto;
    }
    .ctm-form-group input:focus,
    .ctm-form-group textarea:focus {
      border-color: #a855f7;
    }
    .ctm-form-group textarea {
      resize: vertical;
      min-height: 62px;
    }
    .ctm-color-row {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
    }
    .ctm-color-input-wrap {
      display: flex;
      align-items: center;
      gap: 5px;
    }
    .ctm-color-input-wrap input[type="color"] {
      width: 34px;
      height: 34px;
      border: 1px solid rgba(255, 255, 255, 0.15);
      border-radius: 6px;
      background: none;
      cursor: pointer;
      padding: 2px;
      flex-shrink: 0;
    }
    .ctm-color-input-wrap input[type="text"] {
      width: 100%;
      min-width: 0;
      padding: 6px 6px;
      font-size: 0.75rem;
    }
    .ctm-panel-footer {
      padding: 12px 16px;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
      display: flex;
      gap: 8px;
    }
    .ctm-panel-footer .ctm-btn {
      flex: 1;
      padding: 9px 12px;
    }
    .ctm-preview-box {
      width: 120px;
      height: 120px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
      padding: 10px;
      position: relative;
      overflow: hidden;
      border: 1px solid rgba(255, 255, 255, 0.12);
    }
    .ctm-preview-box::before {
      content: "";
      position: absolute;
      inset: 0;
      background: linear-gradient(180deg, rgba(0,0,0,0) 35%, rgba(0,0,0,0.48) 100%);
      pointer-events: none;
    }
    .ctm-preview-title {
      font-size: 0.85rem;
      font-weight: 700;
      position: relative;
      z-index: 1;
      word-break: break-word;
    }
    .ctm-preview-desc {
      font-size: 0.65rem;
      margin-top: 2px;
      position: relative;
      z-index: 1;
      opacity: 0.92;
      word-break: break-word;
    }
    .ctm-tile-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .ctm-tile-list-item {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 9px 10px;
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 8px;
      background: rgba(255, 255, 255, 0.03);
      cursor: pointer;
    }
    .ctm-tile-list-item:hover {
      background: rgba(255, 255, 255, 0.07);
    }
    .ctm-tile-list-thumb {
      width: 32px;
      height: 32px;
      flex-shrink: 0;
      border: 1px solid rgba(255, 255, 255, 0.15);
    }
    .ctm-tile-list-info {
      flex: 1;
      min-width: 0;
    }
    .ctm-tile-list-title {
      font-size: 0.84rem;
      font-weight: 600;
      color: #f1f5f9;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .ctm-tile-list-url {
      font-size: 0.7rem;
      color: #94a3b8;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .ctm-tile-list-actions {
      display: flex;
      align-items: center;
      gap: 2px;
    }
    .ctm-icon-mini-btn {
      background: none;
      border: none;
      color: #cbd5e1;
      font-size: 0.85rem;
      cursor: pointer;
      padding: 4px 6px;
      border-radius: 4px;
    }
    .ctm-icon-mini-btn:hover {
      background: rgba(255, 255, 255, 0.1);
    }
    .ctm-icon-mini-btn.del {
      color: #fda4af;
    }
    .ctm-icon-mini-btn.del:hover {
      background: rgba(244, 63, 94, 0.2);
    }
  `;
  document.head.appendChild(style);
}

function injectTileModalHtml() {
  if (document.getElementById("ctm-modal-overlay")) return;

  const wrapper = document.createElement("div");
  wrapper.id = "ctm-modal-overlay";
  wrapper.className = "modal-overlay";
  wrapper.innerHTML = `
    <div id="ctm-modal-container" class="modal-container">
      <div class="ctm-header">
        <div class="ctm-header-title">🧩 カスタムタイルメニュー</div>
        <div class="ctm-header-actions">
          <button type="button" class="ctm-btn" id="ctm-open-list-btn">一覧</button>
          <button type="button" class="ctm-btn ctm-btn-primary" id="ctm-open-add-btn">＋ 追加</button>
          <button type="button" class="modal-close-btn" id="ctm-close-modal-btn" title="閉じる">✕</button>
        </div>
      </div>

      <div class="ctm-stage" id="ctm-stage">
        <div class="ctm-grid" id="ctm-grid"></div>
      </div>

      <!-- 編集・追加スライドパネル -->
      <div class="ctm-sub-overlay" id="ctm-edit-overlay"></div>
      <div class="ctm-panel" id="ctm-edit-panel">
        <div class="ctm-panel-header">
          <h3 id="ctm-edit-panel-title">タイル編集</h3>
          <button type="button" class="ctm-btn" id="ctm-close-edit-btn">閉じる</button>
        </div>
        <div class="ctm-panel-body">
          <div class="ctm-form-group">
            <label>プレビュー</label>
            <div class="ctm-preview-box" id="ctm-preview-box">
              <div class="ctm-preview-title" id="ctm-preview-title">タイトル</div>
              <div class="ctm-preview-desc" id="ctm-preview-desc">説明文を入力してください</div>
            </div>
          </div>
          <div class="ctm-form-group">
            <label for="ctm-inp-title">タイトル</label>
            <input type="text" id="ctm-inp-title" placeholder="例: レシピ集">
          </div>
          <div class="ctm-form-group">
            <label for="ctm-inp-url">リンク先URL</label>
            <input type="url" id="ctm-inp-url" placeholder="https://example.com">
          </div>
          <div class="ctm-form-group">
            <label for="ctm-inp-desc">説明文</label>
            <textarea id="ctm-inp-desc" placeholder="短い説明文を入力"></textarea>
          </div>
          <div class="ctm-color-row">
            <div class="ctm-form-group">
              <label for="ctm-inp-bg">背景色</label>
              <div class="ctm-color-input-wrap">
                <input type="color" id="ctm-inp-bg" value="#2563eb">
                <input type="text" id="ctm-inp-bg-text" value="#2563eb">
              </div>
            </div>
            <div class="ctm-form-group">
              <label for="ctm-inp-title-color">タイトル色</label>
              <div class="ctm-color-input-wrap">
                <input type="color" id="ctm-inp-title-color" value="#ffffff">
                <input type="text" id="ctm-inp-title-color-text" value="#ffffff">
              </div>
            </div>
            <div class="ctm-form-group">
              <label for="ctm-inp-desc-color">説明文色</label>
              <div class="ctm-color-input-wrap">
                <input type="color" id="ctm-inp-desc-color" value="#e5e7eb">
                <input type="text" id="ctm-inp-desc-color-text" value="#e5e7eb">
              </div>
            </div>
          </div>
        </div>
        <div class="ctm-panel-footer">
          <button type="button" class="ctm-btn" id="ctm-cancel-edit-btn">キャンセル</button>
          <button type="button" class="ctm-btn ctm-btn-primary" id="ctm-save-tile-btn">保存</button>
        </div>
      </div>

      <!-- 一覧スライドパネル -->
      <div class="ctm-sub-overlay" id="ctm-list-overlay"></div>
      <div class="ctm-panel" id="ctm-list-panel">
        <div class="ctm-panel-header">
          <h3>タイル一覧（並び替え・削除）</h3>
          <button type="button" class="ctm-btn" id="ctm-close-list-btn">閉じる</button>
        </div>
        <div class="ctm-panel-body">
          <div class="ctm-tile-list" id="ctm-tile-list"></div>
        </div>
        <div class="ctm-panel-footer">
          <button type="button" class="ctm-btn ctm-btn-primary" id="ctm-list-add-btn">＋ タイル追加</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(wrapper);
}

function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function generateId() {
  return "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function resizeTileModal() {
  const overlay = document.getElementById("ctm-modal-overlay");
  const container = document.getElementById("ctm-modal-container");
  if (!overlay || !container || !overlay.classList.contains("active")) return;

  const vw = window.visualViewport ? window.visualViewport.width : window.innerWidth;
  const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;

  container.style.width = `${Math.floor(vw * 0.9)}px`;
  container.style.height = `${Math.floor(vh * 0.9)}px`;
  container.style.maxWidth = "none";
  container.style.maxHeight = "none";
}

function isPortrait(width, height) {
  return height > width;
}

function getLayout(width, height, count) {
  if (isPortrait(width, height)) {
    const cols = 3;
    const rows = Math.max(4, Math.ceil(count / cols));
    return { cols, rows: Math.min(rows, 5) };
  }
  const cols = 6;
  const rows = Math.max(2, Math.ceil(count / cols));
  return { cols, rows: Math.min(rows, 3) };
}

function computeTileSize() {
  const stage = document.getElementById("ctm-stage");
  if (!stage) return 110;
  const rect = stage.getBoundingClientRect();
  const availW = Math.max(rect.width - 12, 180);
  const availH = Math.max(rect.height - 12, 180);
  const { cols, rows } = getLayout(availW, availH, tiles.length || 1);
  const tileW = Math.floor(availW / cols);
  const tileH = Math.floor(availH / rows);
  return Math.max(76, Math.min(tileW, tileH));
}

function renderTiles() {
  const grid = document.getElementById("ctm-grid");
  const stage = document.getElementById("ctm-stage");
  if (!grid || !stage) return;

  if (tiles.length === 0) {
    grid.innerHTML = `
      <div class="ctm-empty-state">
        <p>タイルがありません。右上の「＋ 追加」からリンクを登録してください。</p>
        <button type="button" class="ctm-btn ctm-btn-primary" id="ctm-empty-add-btn">＋ 追加</button>
      </div>
    `;
    grid.style.gridTemplateColumns = "";
    grid.style.gridAutoRows = "";
    document.getElementById("ctm-empty-add-btn")?.addEventListener("click", openAddPanel);
    return;
  }

  const rect = stage.getBoundingClientRect();
  const { cols } = getLayout(rect.width || window.innerWidth * 0.9, rect.height || window.innerHeight * 0.8, tiles.length);
  const size = computeTileSize();

  grid.style.gridTemplateColumns = `repeat(${cols}, ${size}px)`;
  grid.style.gridAutoRows = `${size}px`;

  grid.innerHTML = tiles.map((t) => {
    const titleColorStyle = `color:${escapeHtml(t.titleColor || "#ffffff")};`;
    const descColorStyle = `color:${escapeHtml(t.descColor || "#e5e7eb")};`;
    const bgStyle = `background:${escapeHtml(t.bg || "#2563eb")};`;
    return `
      <a class="ctm-tile" href="${escapeHtml(t.url)}" target="_blank" rel="noopener noreferrer"
         style="${bgStyle}" data-tile-id="${escapeHtml(t.id)}">
        <span class="ctm-tile-edit-hint" style="${titleColorStyle}" data-edit-id="${escapeHtml(t.id)}" title="編集">✎</span>
        <div class="ctm-tile-title" style="${titleColorStyle}">${escapeHtml(t.title)}</div>
        <div class="ctm-tile-desc" style="${descColorStyle}">${escapeHtml(t.desc)}</div>
      </a>
    `;
  }).join("");

  grid.querySelectorAll(".ctm-tile-edit-hint").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      openEditPanel(btn.dataset.editId);
    });
  });
}

async function saveTilesToDb(nextTiles) {
  await waitForFirebaseAuth();
  await set(customTilesRef, nextTiles);
}

function subscribeTiles() {
  if (isSubscribed) return;
  isSubscribed = true;

  waitForFirebaseAuth().then(() => {
    onValue(customTilesRef, (snapshot) => {
      const val = snapshot.val();
      if (Array.isArray(val)) {
        tiles = val.filter(Boolean);
      } else if (val && typeof val === "object") {
        tiles = Object.values(val).filter(Boolean);
      } else {
        tiles = [...defaultTiles];
        saveTilesToDb(tiles).catch((err) => console.warn("初期タイル保存エラー:", err));
      }
      renderTiles();
      if (document.getElementById("ctm-list-panel")?.classList.contains("open")) {
        renderTileList();
      }
    }, (error) => {
      console.error("カスタムタイル読み込みエラー:", error);
    });
  });
}

function updatePreview() {
  const title = document.getElementById("ctm-inp-title").value || "タイトル";
  const desc = document.getElementById("ctm-inp-desc").value || "説明文を入力してください";
  const bg = document.getElementById("ctm-inp-bg").value;
  const titleColor = document.getElementById("ctm-inp-title-color").value;
  const descColor = document.getElementById("ctm-inp-desc-color").value;

  const box = document.getElementById("ctm-preview-box");
  const tEl = document.getElementById("ctm-preview-title");
  const dEl = document.getElementById("ctm-preview-desc");

  box.style.background = bg;
  tEl.textContent = title;
  tEl.style.color = titleColor;
  dEl.textContent = desc;
  dEl.style.color = descColor;

  document.getElementById("ctm-inp-bg-text").value = bg;
  document.getElementById("ctm-inp-title-color-text").value = titleColor;
  document.getElementById("ctm-inp-desc-color-text").value = descColor;
}

function openAddPanel() {
  editingId = null;
  document.getElementById("ctm-edit-panel-title").textContent = "タイル追加";
  document.getElementById("ctm-inp-title").value = "";
  document.getElementById("ctm-inp-url").value = "";
  document.getElementById("ctm-inp-desc").value = "";
  document.getElementById("ctm-inp-bg").value = "#2563eb";
  document.getElementById("ctm-inp-title-color").value = "#ffffff";
  document.getElementById("ctm-inp-desc-color").value = "#e5e7eb";
  updatePreview();
  document.getElementById("ctm-edit-overlay").classList.add("open");
  document.getElementById("ctm-edit-panel").classList.add("open");
}

function openEditPanel(id) {
  const t = tiles.find((x) => x.id === id);
  if (!t) return;
  editingId = id;
  document.getElementById("ctm-edit-panel-title").textContent = "タイル編集";
  document.getElementById("ctm-inp-title").value = t.title || "";
  document.getElementById("ctm-inp-url").value = t.url || "";
  document.getElementById("ctm-inp-desc").value = t.desc || "";
  document.getElementById("ctm-inp-bg").value = t.bg || "#2563eb";
  document.getElementById("ctm-inp-title-color").value = t.titleColor || "#ffffff";
  document.getElementById("ctm-inp-desc-color").value = t.descColor || "#e5e7eb";
  updatePreview();
  document.getElementById("ctm-edit-overlay").classList.add("open");
  document.getElementById("ctm-edit-panel").classList.add("open");
}

function closeEditPanel() {
  document.getElementById("ctm-edit-overlay")?.classList.remove("open");
  document.getElementById("ctm-edit-panel")?.classList.remove("open");
  editingId = null;
}

async function saveTile() {
  const title = document.getElementById("ctm-inp-title").value.trim();
  let url = document.getElementById("ctm-inp-url").value.trim();
  const desc = document.getElementById("ctm-inp-desc").value.trim();
  const bg = document.getElementById("ctm-inp-bg").value;
  const titleColor = document.getElementById("ctm-inp-title-color").value;
  const descColor = document.getElementById("ctm-inp-desc-color").value;

  if (!title) {
    showModal("入力確認", "タイトルを入力してください。");
    return;
  }
  if (!url) {
    showModal("入力確認", "リンク先URLを入力してください。");
    return;
  }
  if (!/^https?:\/\//i.test(url)) {
    url = "https://" + url;
  }

  const nextTiles = [...tiles];
  if (editingId) {
    const idx = nextTiles.findIndex((x) => x.id === editingId);
    if (idx !== -1) {
      nextTiles[idx] = { ...nextTiles[idx], title, url, desc, bg, titleColor, descColor };
    }
  } else {
    nextTiles.push({ id: generateId(), title, url, desc, bg, titleColor, descColor });
  }

  try {
    await saveTilesToDb(nextTiles);
    closeEditPanel();
  } catch (err) {
    console.error("タイル保存失敗:", err);
    showModal("保存エラー", "タイルの保存に失敗しました。通信環境をご確認ください。");
  }
}

function renderTileList() {
  const listEl = document.getElementById("ctm-tile-list");
  if (!listEl) return;

  if (tiles.length === 0) {
    listEl.innerHTML = '<p style="color:#94a3b8;text-align:center;font-size:0.86rem;">タイルがありません</p>';
    return;
  }

  listEl.innerHTML = tiles.map((t, index) => `
    <div class="ctm-tile-list-item" data-item-id="${escapeHtml(t.id)}">
      <div class="ctm-tile-list-thumb" style="background:${escapeHtml(t.bg || "#2563eb")};"></div>
      <div class="ctm-tile-list-info">
        <div class="ctm-tile-list-title">${escapeHtml(t.title)}</div>
        <div class="ctm-tile-list-url">${escapeHtml(t.url)}</div>
      </div>
      <div class="ctm-tile-list-actions">
        <button type="button" class="ctm-icon-mini-btn" data-move-up="${index}" title="上へ" ${index === 0 ? "disabled style='opacity:0.3'" : ""}>↑</button>
        <button type="button" class="ctm-icon-mini-btn" data-move-down="${index}" title="下へ" ${index === tiles.length - 1 ? "disabled style='opacity:0.3'" : ""}>↓</button>
        <button type="button" class="ctm-icon-mini-btn del" data-del-id="${escapeHtml(t.id)}" title="削除">🗑</button>
      </div>
    </div>
  `).join("");

  listEl.querySelectorAll(".ctm-tile-list-item").forEach((row) => {
    row.addEventListener("click", () => {
      const id = row.dataset.itemId;
      closeListPanel();
      openEditPanel(id);
    });
  });

  listEl.querySelectorAll("[data-move-up]").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const idx = Number(btn.dataset.moveUp);
      if (idx <= 0) return;
      const next = [...tiles];
      [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
      await saveTilesToDb(next);
    });
  });

  listEl.querySelectorAll("[data-move-down]").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const idx = Number(btn.dataset.moveDown);
      if (idx >= tiles.length - 1) return;
      const next = [...tiles];
      [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
      await saveTilesToDb(next);
    });
  });

  listEl.querySelectorAll("[data-del-id]").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const id = btn.dataset.delId;
      if (!confirm("このタイルを削除しますか？")) return;
      const next = tiles.filter((t) => t.id !== id);
      await saveTilesToDb(next);
    });
  });
}

function openListPanel() {
  renderTileList();
  document.getElementById("ctm-list-overlay").classList.add("open");
  document.getElementById("ctm-list-panel").classList.add("open");
}

function closeListPanel() {
  document.getElementById("ctm-list-overlay")?.classList.remove("open");
  document.getElementById("ctm-list-panel")?.classList.remove("open");
}

function openTileModal() {
  const overlay = document.getElementById("ctm-modal-overlay");
  if (!overlay) return;
  overlay.classList.add("active");
  resizeTileModal();
  subscribeTiles();
  requestAnimationFrame(() => {
    resizeTileModal();
    renderTiles();
  });
}

function closeTileModal() {
  closeEditPanel();
  closeListPanel();
  document.getElementById("ctm-modal-overlay")?.classList.remove("active");
}

function bindEvents() {
  document.getElementById("tile-modal-open-btn")?.addEventListener("click", openTileModal);
  document.getElementById("ctm-close-modal-btn")?.addEventListener("click", closeTileModal);

  document.getElementById("ctm-modal-overlay")?.addEventListener("click", (e) => {
    if (e.target.id === "ctm-modal-overlay") {
      closeTileModal();
    }
  });

  document.getElementById("ctm-open-add-btn")?.addEventListener("click", openAddPanel);
  document.getElementById("ctm-open-list-btn")?.addEventListener("click", openListPanel);

  document.getElementById("ctm-edit-overlay")?.addEventListener("click", closeEditPanel);
  document.getElementById("ctm-close-edit-btn")?.addEventListener("click", closeEditPanel);
  document.getElementById("ctm-cancel-edit-btn")?.addEventListener("click", closeEditPanel);
  document.getElementById("ctm-save-tile-btn")?.addEventListener("click", saveTile);

  document.getElementById("ctm-list-overlay")?.addEventListener("click", closeListPanel);
  document.getElementById("ctm-close-list-btn")?.addEventListener("click", closeListPanel);
  document.getElementById("ctm-list-add-btn")?.addEventListener("click", () => {
    closeListPanel();
    openAddPanel();
  });

  ["ctm-inp-title", "ctm-inp-desc", "ctm-inp-bg", "ctm-inp-title-color", "ctm-inp-desc-color"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", updatePreview);
  });

  const colorTextPairs = [
    ["ctm-inp-bg", "ctm-inp-bg-text"],
    ["ctm-inp-title-color", "ctm-inp-title-color-text"],
    ["ctm-inp-desc-color", "ctm-inp-desc-color-text"]
  ];
  colorTextPairs.forEach(([colorId, textId]) => {
    document.getElementById(textId)?.addEventListener("input", (e) => {
      const val = e.target.value.trim();
      if (/^#[0-9a-fA-F]{6}$/.test(val)) {
        document.getElementById(colorId).value = val;
        updatePreview();
      }
    });
  });

  const handleResize = () => {
    if (document.getElementById("ctm-modal-overlay")?.classList.contains("active")) {
      resizeTileModal();
      renderTiles();
    }
  };
  window.addEventListener("resize", handleResize);
  window.visualViewport?.addEventListener("resize", handleResize);
}

function initTileModal() {
  injectTileModalStyles();
  injectTileModalHtml();
  bindEvents();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initTileModal);
} else {
  initTileModal();
}
