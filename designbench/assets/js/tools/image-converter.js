/**
 * DesignBench - Image Converter Tool with BatchManager support
 * Max 5 files per batch, sequential processing, smart ZIP download
 */
import { formatBytes } from '../app.js';
import { BatchManager } from '../batch.js';

export function initImageConverter() {
  const dropzoneEl = document.getElementById('dropzone');
  const fileInputEl = document.getElementById('file-input');
  const counterEl = document.getElementById('batch-counter');
  const listContainerEl = document.getElementById('file-list');
  const progressBarEl = document.getElementById('batch-progress-bar');
  const progressContainerEl = document.getElementById('batch-progress-container');
  const downloadAllBtn = document.getElementById('download-all-btn');
  const clearAllBtn = document.getElementById('clear-all-btn');

  const targetFormatSelect = document.getElementById('convert-target-format');
  const matteColorGroup = document.getElementById('matte-color-group');
  const matteColorSelect = document.getElementById('matte-color-select');
  const customMattePicker = document.getElementById('custom-matte-picker');
  const qualitySlider = document.getElementById('convert-quality');
  const qualityVal = document.getElementById('convert-quality-val');
  const emptyState = document.getElementById('empty-state');
  const converterWorkspace = document.getElementById('converter-workspace');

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
    const targetFmt = targetFormatSelect.value; // 'png' | 'jpeg' | 'webp'
    const mime = `image/${targetFmt}`;
    const quality = (parseInt(qualitySlider.value, 10) || 90) / 100;

    const tempUrl = URL.createObjectURL(item.file);
    const img = await loadImage(tempUrl);
    URL.revokeObjectURL(tempUrl);

    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');

    // If converting to JPEG, fill transparency matte
    if (targetFmt === 'jpeg') {
      let fillColor = '#FFFFFF';
      if (matteColorSelect.value === 'black') fillColor = '#000000';
      if (matteColorSelect.value === 'custom' && customMattePicker) fillColor = customMattePicker.value;
      ctx.fillStyle = fillColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    ctx.drawImage(img, 0, 0);

    const blob = await new Promise(res => canvas.toBlob(res, mime, quality));

    const baseName = item.name.replace(/\.[^/.]+$/, '');
    const ext = targetFmt === 'jpeg' ? 'jpg' : targetFmt;
    const outputName = `${baseName}.${ext}`;

    const diff = item.size - blob.size;
    const pct = item.size > 0 ? Math.round((Math.abs(diff) / item.size) * 100) : 0;
    const badgeText = diff >= 0 ? `-${pct}%` : `+${pct}%`;

    return {
      blob,
      outputName,
      meta: {
        dimensions: `${img.naturalWidth}×${img.naturalHeight}px`,
        convertedSize: blob.size,
        badge: badgeText,
        details: `${formatBytes(item.size)} → ${formatBytes(blob.size)} (${ext.toUpperCase()})`
      }
    };
  }

  const batch = new BatchManager({
    toolName: 'converter',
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
    onChange: (items) => {
      const hasItems = items.length > 0;
      if (emptyState) emptyState.style.display = hasItems ? 'none' : 'block';
      if (converterWorkspace) converterWorkspace.style.display = hasItems ? 'block' : 'none';
    }
  });

  // Settings changes trigger reprocess
  targetFormatSelect.addEventListener('change', () => {
    const isJpg = targetFormatSelect.value === 'jpeg';
    if (matteColorGroup) {
      matteColorGroup.style.display = isJpg ? 'block' : 'none';
    }
    if (batch.items.length > 0) {
      batch.reprocessAll();
    }
  });

  matteColorSelect.addEventListener('change', () => {
    if (customMattePicker) {
      customMattePicker.style.display = matteColorSelect.value === 'custom' ? 'inline-block' : 'none';
    }
    if (batch.items.length > 0) {
      batch.reprocessAll();
    }
  });

  if (customMattePicker) {
    customMattePicker.addEventListener('input', () => {
      if (batch.items.length > 0) {
        batch.reprocessAll();
      }
    });
  }

  qualitySlider.addEventListener('input', () => {
    qualityVal.textContent = `${qualitySlider.value}%`;
  });

  qualitySlider.addEventListener('change', () => {
    if (batch.items.length > 0) {
      batch.reprocessAll();
    }
  });
}

document.addEventListener('DOMContentLoaded', initImageConverter);
