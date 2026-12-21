/**
 * DesignBench - Image Resizer Tool with BatchManager support
 * Max 5 files per batch, sequential processing, smart ZIP download
 */
import { formatBytes, showToast } from '../app.js';
import { BatchManager } from '../batch.js';

export function initImageResizer() {
  const dropzoneEl = document.getElementById('dropzone');
  const fileInputEl = document.getElementById('file-input');
  const counterEl = document.getElementById('batch-counter');
  const listContainerEl = document.getElementById('file-list');
  const progressBarEl = document.getElementById('batch-progress-bar');
  const progressContainerEl = document.getElementById('batch-progress-container');
  const downloadAllBtn = document.getElementById('download-all-btn');
  const clearAllBtn = document.getElementById('clear-all-btn');

  const resizeMode = document.getElementById('resize-mode');
  const widthInput = document.getElementById('resize-width');
  const heightInput = document.getElementById('resize-height');
  const scalePercentInput = document.getElementById('scale-percent');
  const scalePercentVal = document.getElementById('scale-percent-val');
  const lockAspectCheckbox = document.getElementById('lock-aspect');
  const cropFillCheckbox = document.getElementById('crop-fill');
  const rotateLeftBtn = document.getElementById('rotate-left-btn');
  const rotateRightBtn = document.getElementById('rotate-right-btn');
  const flipHBtn = document.getElementById('flip-h-btn');
  const flipVBtn = document.getElementById('flip-v-btn');
  const formatSelect = document.getElementById('export-format');
  const qualitySlider = document.getElementById('export-quality');
  const qualityVal = document.getElementById('export-quality-val');
  const downloadSingleBtn = document.getElementById('download-resizer-btn');
  const previewCanvas = document.getElementById('resizer-canvas');
  const resizerWorkspace = document.getElementById('resizer-workspace');
  const batchToolbar = document.getElementById('batch-toolbar');
  const emptyState = document.getElementById('empty-state');
  const origDimsEl = document.getElementById('orig-dims');
  const origSizeEl = document.getElementById('orig-size');
  const newDimsEl = document.getElementById('new-dims');
  const newSizeEl = document.getElementById('new-size');

  if (!dropzoneEl || !fileInputEl) return;

  let rotationDeg = 0;
  let isFlippedH = false;
  let isFlippedV = false;
  let activeImg = null;
  let activeAspect = 1;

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
    const tempUrl = URL.createObjectURL(item.file);
    const img = await loadImage(tempUrl);
    URL.revokeObjectURL(tempUrl);

    const natW = img.naturalWidth;
    const natH = img.naturalHeight;
    const mode = resizeMode.value;

    let targetW = natW;
    let targetH = natH;

    if (mode === 'percentage') {
      const factor = (parseInt(scalePercentInput.value, 10) || 100) / 100;
      targetW = Math.max(1, Math.round(natW * factor));
      targetH = Math.max(1, Math.round(natH * factor));
    } else {
      const userW = parseInt(widthInput.value, 10);
      const userH = parseInt(heightInput.value, 10);
      if (userW > 0 && userH > 0) {
        targetW = userW;
        targetH = userH;
      } else if (userW > 0) {
        targetW = userW;
        targetH = lockAspectCheckbox.checked ? Math.max(1, Math.round(userW / (natW / natH))) : natH;
      } else if (userH > 0) {
        targetH = userH;
        targetW = lockAspectCheckbox.checked ? Math.max(1, Math.round(userH * (natW / natH))) : natW;
      }
    }

    const isRotated90or270 = rotationDeg === 90 || rotationDeg === 270;
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');

    const fmt = formatSelect.value;
    let mimeType = 'image/png';
    if (fmt === 'jpg') mimeType = 'image/jpeg';
    if (fmt === 'webp') mimeType = 'image/webp';

    if (mimeType === 'image/jpeg') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetW, targetH);
    }

    ctx.save();
    ctx.translate(targetW / 2, targetH / 2);
    ctx.rotate((rotationDeg * Math.PI) / 180);
    ctx.scale(isFlippedH ? -1 : 1, isFlippedV ? -1 : 1);

    const drawW = isRotated90or270 ? targetH : targetW;
    const drawH = isRotated90or270 ? targetW : targetH;

    if (cropFillCheckbox.checked) {
      const scale = Math.max(drawW / natW, drawH / natH);
      const sW = natW * scale;
      const sH = natH * scale;
      ctx.drawImage(img, -sW / 2, -sH / 2, sW, sH);
    } else {
      ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    }
    ctx.restore();

    const quality = (parseInt(qualitySlider.value, 10) || 90) / 100;
    const blob = await new Promise(res => canvas.toBlob(res, mimeType, quality));

    const baseName = item.name.replace(/\.[^/.]+$/, '');
    const ext = fmt === 'webp' ? 'webp' : (fmt === 'png' ? 'png' : 'jpg');
    const outputName = `${baseName}-${targetW}x${targetH}.${ext}`;

    return {
      blob,
      outputName,
      meta: {
        dimensions: `${targetW}×${targetH}px`,
        originalDimensions: `${natW}×${natH}px`,
        resizedSize: blob.size,
        details: `${natW}×${natH}px → ${targetW}×${targetH}px · ${formatBytes(blob.size)}`
      }
    };
  }

  const batch = new BatchManager({
    toolName: 'resizer',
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
    onActiveSelect: async (item) => {
      await updateActivePreview(item);
    },
    onChange: (items) => {
      const hasItems = items.length > 0;
      if (emptyState) emptyState.style.display = hasItems ? 'none' : 'block';
      if (resizerWorkspace) resizerWorkspace.style.display = hasItems ? 'block' : 'none';
      if (batchToolbar) batchToolbar.style.display = hasItems ? 'flex' : 'none';

      if (!hasItems) {
        activeImg = null;
        if (previewCanvas) {
          const ctx = previewCanvas.getContext('2d');
          ctx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
        }
      } else if (!activeImg && items.length > 0) {
        updateActivePreview(items[batch.activeIndex || 0]);
      }
    }
  });

  async function updateActivePreview(item) {
    if (!item) return;
    try {
      const tempUrl = URL.createObjectURL(item.file);
      activeImg = await loadImage(tempUrl);
      URL.revokeObjectURL(tempUrl);

      const natW = activeImg.naturalWidth;
      const natH = activeImg.naturalHeight;
      activeAspect = natW / natH;

      if (!widthInput.value || batch.items.length === 1) {
        widthInput.value = natW;
        heightInput.value = natH;
      }

      if (origDimsEl) origDimsEl.textContent = `${natW} × ${natH} px`;
      if (origSizeEl) origSizeEl.textContent = formatBytes(item.size);

      renderCanvasPreview(item);
    } catch (e) {
      console.error('Error rendering preview:', e);
    }
  }

  function renderCanvasPreview(activeItem) {
    if (!activeImg || !previewCanvas) return;

    let targetW = parseInt(widthInput.value, 10) || activeImg.naturalWidth;
    let targetH = parseInt(heightInput.value, 10) || activeImg.naturalHeight;

    if (resizeMode.value === 'percentage') {
      const factor = (parseInt(scalePercentInput.value, 10) || 100) / 100;
      targetW = Math.max(1, Math.round(activeImg.naturalWidth * factor));
      targetH = Math.max(1, Math.round(activeImg.naturalHeight * factor));
    }

    const isRotated90or270 = rotationDeg === 90 || rotationDeg === 270;
    previewCanvas.width = targetW;
    previewCanvas.height = targetH;
    const ctx = previewCanvas.getContext('2d');
    ctx.clearRect(0, 0, targetW, targetH);

    const fmt = formatSelect.value;
    let mimeType = 'image/png';
    if (fmt === 'jpg') mimeType = 'image/jpeg';
    if (fmt === 'webp') mimeType = 'image/webp';

    if (mimeType === 'image/jpeg') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetW, targetH);
    }

    ctx.save();
    ctx.translate(targetW / 2, targetH / 2);
    ctx.rotate((rotationDeg * Math.PI) / 180);
    ctx.scale(isFlippedH ? -1 : 1, isFlippedV ? -1 : 1);

    const drawW = isRotated90or270 ? targetH : targetW;
    const drawH = isRotated90or270 ? targetW : targetH;

    if (cropFillCheckbox.checked) {
      const scale = Math.max(drawW / activeImg.naturalWidth, drawH / activeImg.naturalHeight);
      const sW = activeImg.naturalWidth * scale;
      const sH = activeImg.naturalHeight * scale;
      ctx.drawImage(activeImg, -sW / 2, -sH / 2, sW, sH);
    } else {
      ctx.drawImage(activeImg, -drawW / 2, -drawH / 2, drawW, drawH);
    }
    ctx.restore();

    if (newDimsEl) newDimsEl.textContent = `${targetW} × ${targetH} px`;

    // Download single active button
    if (downloadSingleBtn) {
      downloadSingleBtn.onclick = async () => {
        const quality = (parseInt(qualitySlider.value, 10) || 90) / 100;
        const blob = await new Promise(res => previewCanvas.toBlob(res, mimeType, quality));
        const ext = fmt === 'webp' ? 'webp' : (fmt === 'png' ? 'png' : 'jpg');
        const baseName = (activeItem ? activeItem.name : 'image').replace(/\.[^/.]+$/, '');
        const outputName = `${baseName}-${targetW}x${targetH}.${ext}`;

        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = outputName;
        a.click();
        URL.revokeObjectURL(url);
        showToast('Resized image downloaded!', 'success');
      };
    }
  }

  // Setting change listeners with debounce reprocess
  let reprocessTimer = null;
  function triggerReprocess() {
    renderCanvasPreview(batch.items[batch.activeIndex]);
    clearTimeout(reprocessTimer);
    reprocessTimer = setTimeout(() => {
      if (batch.items.length > 0) {
        batch.reprocessAll();
      }
    }, 350);
  }

  // Mode change
  resizeMode.addEventListener('change', () => {
    const mode = resizeMode.value;
    const exactGroup = document.getElementById('exact-dims-group');
    const scaleGroup = document.getElementById('scale-dims-group');
    if (mode === 'percentage') {
      if (exactGroup) exactGroup.style.display = 'none';
      if (scaleGroup) scaleGroup.style.display = 'block';
    } else {
      if (exactGroup) exactGroup.style.display = 'contents';
      if (scaleGroup) scaleGroup.style.display = 'none';
    }
    triggerReprocess();
  });

  widthInput.addEventListener('input', () => {
    if (lockAspectCheckbox.checked && activeAspect > 0) {
      const w = parseInt(widthInput.value, 10) || 1;
      heightInput.value = Math.max(1, Math.round(w / activeAspect));
    }
    triggerReprocess();
  });

  heightInput.addEventListener('input', () => {
    if (lockAspectCheckbox.checked && activeAspect > 0) {
      const h = parseInt(heightInput.value, 10) || 1;
      widthInput.value = Math.max(1, Math.round(h * activeAspect));
    }
    triggerReprocess();
  });

  scalePercentInput.addEventListener('input', () => {
    scalePercentVal.textContent = `${scalePercentInput.value}%`;
    if (activeImg) {
      const factor = parseInt(scalePercentInput.value, 10) / 100;
      widthInput.value = Math.round(activeImg.naturalWidth * factor);
      heightInput.value = Math.round(activeImg.naturalHeight * factor);
    }
    triggerReprocess();
  });

  qualitySlider.addEventListener('input', () => {
    qualityVal.textContent = `${qualitySlider.value}%`;
    triggerReprocess();
  });

  formatSelect.addEventListener('change', triggerReprocess);
  cropFillCheckbox.addEventListener('change', triggerReprocess);

  rotateLeftBtn.addEventListener('click', () => {
    rotationDeg = (rotationDeg - 90 + 360) % 360;
    triggerReprocess();
  });

  rotateRightBtn.addEventListener('click', () => {
    rotationDeg = (rotationDeg + 90) % 360;
    triggerReprocess();
  });

  flipHBtn.addEventListener('click', () => {
    isFlippedH = !isFlippedH;
    flipHBtn.classList.toggle('active', isFlippedH);
    triggerReprocess();
  });

  flipVBtn.addEventListener('click', () => {
    isFlippedV = !isFlippedV;
    flipVBtn.classList.toggle('active', isFlippedV);
    triggerReprocess();
  });
}

document.addEventListener('DOMContentLoaded', initImageResizer);
