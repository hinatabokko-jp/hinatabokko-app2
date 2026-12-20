// PDFアップロード自動圧縮処理
window.addEventListener('DOMContentLoaded', () => {
  const fileInput = document.getElementById('file-input');
  if (!fileInput) return;

  fileInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file || file.type !== 'application/pdf' || typeof pdfjsLib === 'undefined') return;

    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdfDoc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      const page = await pdfDoc.getPage(1);
      const viewport = page.getViewport({ scale: 1.0 });

      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d');
      await page.render({ canvasContext: ctx, viewport }).promise;

      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.72));
      if (!blob) return;

      const compressedFile = new File([blob], file.name.replace(/\.pdf$/i, '.jpg'), { type: 'image/jpeg' });
      const dt = new DataTransfer();
      dt.items.add(compressedFile);
      fileInput.files = dt.files;
    } catch (err) {
      console.error('PDF compression failed:', err);
    }
  }, true);
});

// メモの並び替え状態管理・モーダルEscクローズ
window.addEventListener('DOMContentLoaded', () => {
  const SORT_MODE_KEY = 'memo_sort_mode_v1';
  const CUSTOM_ORDER_KEY = 'memo_custom_order_v1';

  let sortMode = localStorage.getItem(SORT_MODE_KEY) || 'oldest';
  let customOrder = [];
  try {
    const parsed = JSON.parse(localStorage.getItem(CUSTOM_ORDER_KEY) || '[]');
    if (Array.isArray(parsed)) customOrder = parsed;
  } catch (_) {}

  const saveState = () => {
    localStorage.setItem(SORT_MODE_KEY, sortMode);
    localStorage.setItem(CUSTOM_ORDER_KEY, JSON.stringify(customOrder));
  };

  const updateSortButtons = () => {
    document.querySelectorAll('.sort-mode-btn[data-sort]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.sort === sortMode);
    });
  };

  window.MemoSortHelper = {
    getMode: () => sortMode,
    setMode: (mode) => { sortMode = mode || 'oldest'; saveState(); updateSortButtons(); },
    getCustomOrder: () => [...customOrder],
    setCustomOrder: (nextOrder) => { customOrder = Array.isArray(nextOrder) ? [...nextOrder] : []; saveState(); },
    moveKey: (keys, key, delta) => {
      const idx = keys.indexOf(key);
      const nextIdx = idx + delta;
      if (idx === -1 || nextIdx < 0 || nextIdx >= keys.length) return keys;
      const copy = [...keys];
      const [moved] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, moved);
      customOrder = copy;
      sortMode = 'custom';
      saveState();
      updateSortButtons();
      return copy;
    },
    moveKeyToTarget: (keys, fromKey, toKey) => {
      const fromIdx = keys.indexOf(fromKey);
      const toIdx = keys.indexOf(toKey);
      if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return keys;
      const copy = [...keys];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      customOrder = copy;
      sortMode = 'custom';
      saveState();
      updateSortButtons();
      return copy;
    }
  };

  document.querySelectorAll('.sort-mode-btn[data-sort]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sortMode = btn.dataset.sort || 'oldest';
      saveState();
      updateSortButtons();
      window.refreshMemoOrder?.();
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-overlay.active').forEach((m) => m.classList.remove('active'));
    }
  });

  updateSortButtons();
});