import { formatBytes, showToast } from '../app.js';
import { BatchManager } from '../batch.js';

export function initImageCompressor() {
  const dropzoneEl = document.getElementById('dropzone');
  const fileInputEl = document.getElementById('file-input');
  const counterEl = document.getElementById('batch-counter');
  const listContainerEl = document.getElementById('file-list');
  const progressBarEl = document.getElementById('batch-progress-bar');
  const progressContainerEl = document.getElementById('batch-progress-container');
  const downloadAllBtn = document.getElementById('download-all-btn');
  const clearAllBtn = document.getElementById('clear-all-btn');

  const qualitySlider = document.getElementById('compress-quality');
  const qualityVal = document.getElementById('quality-val');
  const formatSelect = document.getElementById('compress-format');
  const maxWidthInput = document.getElementById('max-width');
  const maxHeightInput = document.getElementById('max-height');

  const emptyState = document.getElementById('empty-state');
  const batchToolbar = document.getElementById('batch-toolbar');
  const comparisonView = document.getElementById('comparison-view');

  if (!dropzoneEl || !fileInputEl) return;

  function validateFile(file) {
    if (!file.type.startsWith('image/') && !file.name.match(/\.(jpe?g|png|webp|gif|avif)$/i)) {
      return { valid: false, error: 'Not a supported image format' };
    }
    return { valid: true };
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  async function processFile(item) {
    const quality = parseInt(qualitySlider.value, 10) / 100;
    const targetFormat = formatSelect.value;
    const maxW = parseInt(maxWidthInput.value, 10) || 0;
    const maxH = parseInt(maxHeightInput.value, 10) || 0;

    let mimeType = item.file.type || 'image/jpeg';
    if (targetFormat === 'jpg') mimeType = 'image/jpeg';
    else if (targetFormat === 'webp') mimeType = 'image/webp';
    else if (targetFormat === 'png') mimeType = 'image/png';

    const tempUrl = URL.createObjectURL(item.file);
    const img = await loadImage(tempUrl);
    URL.revokeObjectURL(tempUrl);

    let w = img.naturalWidth;
    let h = img.naturalHeight;

    if (maxW > 0 && w > maxW) {
      h = Math.round((h * maxW) / w);
      w = maxW;
    }
    if (maxH > 0 && h > maxH) {
      w = Math.round((w * maxH) / h);
      h = maxH;
    }

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    if (mimeType === 'image/jpeg') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
    }

    ctx.drawImage(img, 0, 0, w, h);

    const blob = await new Promise(res => canvas.toBlob(res, mimeType, quality));

    const ext = mimeType === 'image/webp' ? 'webp' : (mimeType === 'image/png' ? 'png' : 'jpg');
    const baseName = item.name.replace(/\.[^/.]+$/, '');
    const outputName = `${baseName}-compressed.${ext}`;

    const saved = item.size - blob.size;
    const percentSaved = item.size > 0 ? Math.round((saved / item.size) * 100) : 0;
    const badgeText = percentSaved >= 0 ? `-${percentSaved}%` : `+${Math.abs(percentSaved)}%`;

    return {
      blob,
      outputName,
      meta: {
        dimensions: `${w}×${h}px`,
        compressedSize: blob.size,
        percentSaved,
        badge: badgeText,
        details: `${w}×${h}px · ${formatBytes(item.size)} → ${formatBytes(blob.size)} (${badgeText})`
      }
    };
  }

  const batch = new BatchManager({
    toolName: 'compressed',
    validateFile,
    processFile,
    dropzoneEl,
    fileInputEl,
    counterEl,
    listContainerEl,
    progressBarEl,
    progressContainerEl,
    downloadAllBtn,
    clearAllBtn,
    onActiveSelect: (activeItem) => {
      updateCompareView(activeItem);
    },
    onChange: (items, activeIndex) => {
      const hasFiles = items.length > 0;
      if (emptyState) emptyState.style.display = hasFiles ? 'none' : 'block';
      if (batchToolbar) batchToolbar.style.display = hasFiles ? 'flex' : 'none';
      if (comparisonView) comparisonView.style.display = hasFiles ? 'block' : 'none';

      // Update Summary Totals
      if (hasFiles) {
        let totalOrig = 0;
        let totalComp = 0;
        items.forEach(it => {
          totalOrig += it.size;
          totalComp += it.meta && it.meta.compressedSize ? it.meta.compressedSize : it.size;
        });
        const totalSaved = totalOrig - totalComp;
        const totalPct = totalOrig > 0 ? Math.round((totalSaved / totalOrig) * 100) : 0;

        const elOrig = document.getElementById('stat-total-orig');
        const elComp = document.getElementById('stat-total-compressed');
        const elSaved = document.getElementById('stat-total-saved');
        if (elOrig) elOrig.textContent = formatBytes(totalOrig);
        if (elComp) elComp.textContent = formatBytes(totalComp);
        if (elSaved) elSaved.textContent = `${totalPct >= 0 ? '-' : '+'}${Math.abs(totalPct)}% (${formatBytes(Math.abs(totalSaved))})`;

        updateCompareView(items[activeIndex] || items[0]);
      }
    }
  });

  // Sliders and options reprocess batch
  qualitySlider.addEventListener('input', () => {
    qualityVal.textContent = `${qualitySlider.value}%`;
  });
  qualitySlider.addEventListener('change', () => batch.reprocessAll());
  formatSelect.addEventListener('change', () => batch.reprocessAll());
  maxWidthInput.addEventListener('change', () => batch.reprocessAll());
  maxHeightInput.addEventListener('change', () => batch.reprocessAll());

  function updateCompareView(item) {
    if (!item) return;
    const beforeImg = document.getElementById('compare-before-img');
    const afterImg = document.getElementById('compare-after-img');
    const beforeMeta = document.getElementById('compare-before-meta');
    const afterMeta = document.getElementById('compare-after-meta');

    if (beforeImg) beforeImg.src = item.thumbUrl;
    if (afterImg) afterImg.src = item.resultUrl || item.thumbUrl;
    if (beforeMeta) beforeMeta.textContent = `Original: ${formatBytes(item.size)}`;
    if (afterMeta) {
      const compSize = item.meta && item.meta.compressedSize ? formatBytes(item.meta.compressedSize) : '-';
      const pct = item.meta && item.meta.percentSaved !== undefined ? `(-${item.meta.percentSaved}%)` : '';
      afterMeta.textContent = `Compressed: ${compSize} ${pct}`;
    }
  }

  // Interactive split slider handle
  const container = document.getElementById('comparison-slider-container');
  const overlay = document.getElementById('compare-overlay');
  const handle = document.getElementById('compare-handle');

  if (container && overlay && handle) {
    let isDragging = false;
    const setPos = (clientX) => {
      const rect = container.getBoundingClientRect();
      let pos = (clientX - rect.left) / rect.width;
      pos = Math.max(0, Math.min(1, pos));
      overlay.style.width = `${pos * 100}%`;
      handle.style.left = `${pos * 100}%`;
    };

    container.addEventListener('mousedown', (e) => { isDragging = true; setPos(e.clientX); });
    window.addEventListener('mousemove', (e) => { if (isDragging) setPos(e.clientX); });
    window.addEventListener('mouseup', () => { isDragging = false; });
    container.addEventListener('touchstart', (e) => { isDragging = true; setPos(e.touches[0].clientX); }, { passive: true });
    window.addEventListener('touchmove', (e) => { if (isDragging) setPos(e.touches[0].clientX); }, { passive: true });
    window.addEventListener('touchend', () => { isDragging = false; });
  }
}

document.addEventListener('DOMContentLoaded', initImageCompressor);
