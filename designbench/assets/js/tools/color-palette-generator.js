/**
 * DesignBench - Color Palette Generator with BatchManager support
 * Max 5 files per batch for image extraction, sequential processing, smart ZIP download
 */
import { copyText, showToast } from '../app.js';
import { BatchManager } from '../batch.js';

export function initColorPaletteGenerator() {
  const dropzoneEl = document.getElementById('palette-dropzone');
  const fileInputEl = document.getElementById('palette-file-input');
  const counterEl = document.getElementById('batch-counter');
  const listContainerEl = document.getElementById('file-list');
  const progressBarEl = document.getElementById('batch-progress-bar');
  const progressContainerEl = document.getElementById('batch-progress-container');
  const downloadAllBtn = document.getElementById('download-all-btn');
  const clearAllBtn = document.getElementById('clear-all-btn');
  const batchToolbar = document.getElementById('batch-toolbar');

  const paletteContainer = document.getElementById('palette-swatches-container');
  const harmonySelect = document.getElementById('harmony-mode');
  const baseColorPicker = document.getElementById('base-color-picker');
  const colorCountSlider = document.getElementById('color-count-slider');
  const colorCountVal = document.getElementById('color-count-val');
  const shuffleBtn = document.getElementById('shuffle-palette-btn');

  // Exports
  const copyCssBtn = document.getElementById('export-css-vars-btn');
  const copyJsonBtn = document.getElementById('export-json-btn');
  const copyTailwindBtn = document.getElementById('export-tailwind-btn');
  const downloadPngCardBtn = document.getElementById('download-palette-card-btn');

  // Contrast Checker
  const contrastSwatch1 = document.getElementById('contrast-swatch-1');
  const contrastSwatch2 = document.getElementById('contrast-swatch-2');
  const contrastRatioEl = document.getElementById('contrast-ratio-val');
  const contrastBadgeNormal = document.getElementById('contrast-badge-normal');
  const contrastBadgeLarge = document.getElementById('contrast-badge-large');

  if (!paletteContainer) return;

  // Current active palette swatches { hex, isLocked }
  let swatches = [
    { hex: '#6366F1', isLocked: false },
    { hex: '#06B6D4', isLocked: false },
    { hex: '#3B82F6', isLocked: false },
    { hex: '#10B981', isLocked: false },
    { hex: '#F59E0B', isLocked: false }
  ];

  function validateFile(file) {
    if (!file.type.startsWith('image/')) {
      return { valid: false, error: 'Not an image file' };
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

  // Extract palette from image using k-means
  async function extractColorsFromImage(file, k) {
    const tempUrl = URL.createObjectURL(file);
    const img = await loadImage(tempUrl);
    URL.revokeObjectURL(tempUrl);

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = 100;
    canvas.height = 100;
    ctx.drawImage(img, 0, 0, 100, 100);
    const imgData = ctx.getImageData(0, 0, 100, 100).data;

    const pixels = [];
    for (let i = 0; i < imgData.length; i += 16) {
      const r = imgData[i];
      const g = imgData[i + 1];
      const b = imgData[i + 2];
      const a = imgData[i + 3];
      if (a > 128) pixels.push([r, g, b]);
    }

    if (!pixels.length) return ['#6366F1', '#06B6D4', '#3B82F6', '#10B981', '#F59E0B'];

    const targetK = Math.min(k, pixels.length);
    const centroids = [];
    for (let i = 0; i < targetK; i++) {
      centroids.push(pixels[Math.floor(Math.random() * pixels.length)]);
    }

    for (let iter = 0; iter < 4; iter++) {
      const clusters = Array.from({ length: targetK }, () => []);
      for (const p of pixels) {
        let minDist = Infinity;
        let bestIdx = 0;
        for (let j = 0; j < targetK; j++) {
          const dist = Math.hypot(p[0] - centroids[j][0], p[1] - centroids[j][1], p[2] - centroids[j][2]);
          if (dist < minDist) {
            minDist = dist;
            bestIdx = j;
          }
        }
        clusters[bestIdx].push(p);
      }

      for (let j = 0; j < targetK; j++) {
        if (clusters[j].length) {
          let sumR = 0, sumG = 0, sumB = 0;
          clusters[j].forEach(p => { sumR += p[0]; sumG += p[1]; sumB += p[2]; });
          centroids[j] = [
            Math.round(sumR / clusters[j].length),
            Math.round(sumG / clusters[j].length),
            Math.round(sumB / clusters[j].length)
          ];
        }
      }
    }

    return centroids.map(c => rgbToHex(c[0], c[1], c[2]));
  }

  // Create Palette Card Blob
  async function generatePaletteCardBlob(colorHexList, subtitleText) {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 630;
    const ctx = canvas.getContext('2d');

    // Background
    ctx.fillStyle = '#0B0F14';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Title & Branding
    ctx.fillStyle = '#E6EDF3';
    ctx.font = 'bold 36px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('DesignBench Palette Card', 60, 80);

    ctx.fillStyle = '#8B98A5';
    ctx.font = '20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(subtitleText || '100% Client-Side Free Design Toolkit · designbench.netlify.app', 60, 115);

    // Swatches block
    const cardTop = 160;
    const cardHeight = 380;
    const cardWidth = 1080;
    const swatchW = cardWidth / colorHexList.length;

    colorHexList.forEach((hex, idx) => {
      const sx = 60 + idx * swatchW;
      ctx.fillStyle = hex;
      ctx.fillRect(sx, cardTop, swatchW, cardHeight);

      const isDark = getLuminance(hex) < 0.5;
      ctx.fillStyle = isDark ? '#FFFFFF' : '#0B0F14';
      ctx.font = 'bold 22px monospace';
      ctx.fillText(hex.toUpperCase(), sx + 20, cardTop + cardHeight - 50);

      ctx.font = '16px monospace';
      ctx.fillText(hexToRgbStr(hex), sx + 20, cardTop + cardHeight - 24);
    });

    return new Promise(res => canvas.toBlob(res, 'image/png'));
  }

  async function processFile(item) {
    const k = parseInt(colorCountSlider.value, 10) || 5;
    const hexList = await extractColorsFromImage(item.file, k);
    const cardBlob = await generatePaletteCardBlob(hexList, `Extracted from ${item.name} · DesignBench`);

    const baseName = item.name.replace(/\.[^/.]+$/, '');
    const outputName = `palette-${baseName}.png`;

    return {
      blob: cardBlob,
      outputName,
      meta: {
        hexList,
        details: `${hexList.join(', ')}`
      }
    };
  }

  const batch = new BatchManager({
    toolName: 'palette',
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
    onActiveSelect: (item) => {
      if (item.meta && item.meta.hexList) {
        swatches = item.meta.hexList.map(hex => ({ hex, isLocked: false }));
        renderSwatches();
        showToast(`Loaded palette from ${item.name}`, 'info');
      }
    },
    onChange: (items) => {
      const hasItems = items.length > 0;
      if (batchToolbar) batchToolbar.style.display = hasItems ? 'flex' : 'none';

      if (hasItems && items[batch.activeIndex] && items[batch.activeIndex].meta && items[batch.activeIndex].meta.hexList) {
        swatches = items[batch.activeIndex].meta.hexList.map(hex => ({ hex, isLocked: false }));
        renderSwatches();
      }
    }
  });

  // Harmony Mode generator
  function generateFromHarmony() {
    const mode = harmonySelect.value;
    const baseHex = baseColorPicker.value;
    const count = parseInt(colorCountSlider.value, 10);
    const { h, s, l } = hexToHsl(baseHex);

    const generated = [{ hex: baseHex, isLocked: false }];

    if (mode === 'complementary') {
      const compH = (h + 180) % 360;
      for (let i = 1; i < count; i++) {
        const targetH = i % 2 === 1 ? compH : h;
        const targetL = Math.max(15, Math.min(85, l + (Math.floor(i / 2) * 15 * (i % 4 > 1 ? -1 : 1))));
        generated.push({ hex: hslToHex(targetH, s, targetL), isLocked: false });
      }
    } else if (mode === 'analogous') {
      const step = 30;
      for (let i = 1; i < count; i++) {
        const targetH = (h + (i * step)) % 360;
        generated.push({ hex: hslToHex(targetH, s, l), isLocked: false });
      }
    } else if (mode === 'triadic') {
      for (let i = 1; i < count; i++) {
        const targetH = (h + (i * 120)) % 360;
        generated.push({ hex: hslToHex(targetH, s, l), isLocked: false });
      }
    } else if (mode === 'tetradic') {
      const angles = [0, 90, 180, 270];
      for (let i = 1; i < count; i++) {
        const targetH = (h + (angles[i % 4])) % 360;
        generated.push({ hex: hslToHex(targetH, s, l), isLocked: false });
      }
    } else if (mode === 'monochromatic') {
      const step = Math.floor(70 / count);
      for (let i = 1; i < count; i++) {
        const targetL = Math.max(10, Math.min(90, 15 + i * step));
        generated.push({ hex: hslToHex(h, s, targetL), isLocked: false });
      }
    }

    swatches = generated.map((gen, idx) => {
      if (swatches[idx] && swatches[idx].isLocked) {
        return swatches[idx];
      }
      return gen;
    });

    renderSwatches();
  }

  function shuffleUnlocked() {
    swatches = swatches.map(s => {
      if (s.isLocked) return s;
      return { hex: getRandomHex(), isLocked: false };
    });
    renderSwatches();
  }

  function renderSwatches() {
    paletteContainer.innerHTML = '';
    contrastSwatch1.innerHTML = '';
    contrastSwatch2.innerHTML = '';

    swatches.forEach((s, idx) => {
      const isDark = getLuminance(s.hex) < 0.5;
      const textColor = isDark ? '#FFFFFF' : '#0B0F14';

      const el = document.createElement('div');
      el.className = 'palette-swatch';
      el.style.backgroundColor = s.hex;
      el.style.color = textColor;

      el.innerHTML = `
        <button class="lock-btn" aria-label="${s.isLocked ? 'Unlock color' : 'Lock color'}" style="color: ${textColor};">
          ${s.isLocked ? '🔒' : '🔓'}
        </button>
        <div class="swatch-info">
          <div class="swatch-hex">${s.hex.toUpperCase()}</div>
          <div style="font-size: 0.75rem; opacity: 0.85;">${hexToRgbStr(s.hex)}</div>
          <div style="font-size: 0.75rem; opacity: 0.85;">${hexToHslStr(s.hex)}</div>
        </div>
        <div class="swatch-actions">
          <button class="btn btn-secondary btn-sm copy-hex-btn" style="color: ${textColor}; border-color: rgba(255,255,255,0.3); background: rgba(0,0,0,0.2);">
            Copy
          </button>
        </div>
      `;

      el.querySelector('.copy-hex-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        copyText(s.hex, `Copied ${s.hex}`);
      });

      el.querySelector('.lock-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        s.isLocked = !s.isLocked;
        renderSwatches();
      });

      paletteContainer.appendChild(el);

      const opt1 = new Option(`Color ${idx + 1} (${s.hex})`, s.hex);
      const opt2 = new Option(`Color ${idx + 1} (${s.hex})`, s.hex);
      if (idx === 0) opt1.selected = true;
      if (idx === 1) opt2.selected = true;
      contrastSwatch1.add(opt1);
      contrastSwatch2.add(opt2);
    });

    updateContrast();
  }

  function updateContrast() {
    const c1 = contrastSwatch1.value;
    const c2 = contrastSwatch2.value;
    if (!c1 || !c2) return;
    const ratio = getContrastRatio(c1, c2);

    contrastRatioEl.textContent = `${ratio.toFixed(2)}:1`;

    const passNormal = ratio >= 4.5;
    const passLarge = ratio >= 3.0;

    contrastBadgeNormal.textContent = passNormal ? 'PASS (AA)' : 'FAIL';
    contrastBadgeNormal.className = `file-badge-saved ${passNormal ? '' : 'fail'}`;
    contrastBadgeNormal.style.background = passNormal ? 'var(--success-light)' : 'var(--danger-light)';
    contrastBadgeNormal.style.color = passNormal ? 'var(--success)' : 'var(--danger)';

    contrastBadgeLarge.textContent = passLarge ? 'PASS (Large/AAA)' : 'FAIL';
    contrastBadgeLarge.style.background = passLarge ? 'var(--success-light)' : 'var(--danger-light)';
    contrastBadgeLarge.style.color = passLarge ? 'var(--success)' : 'var(--danger)';
  }

  // Adjust swatch count
  function adjustSwatchCount(targetCount) {
    if (swatches.length < targetCount) {
      while (swatches.length < targetCount) {
        swatches.push({ hex: getRandomHex(), isLocked: false });
      }
    } else if (swatches.length > targetCount) {
      while (swatches.length > targetCount) {
        const lastUnlockedIdx = swatches.map(s => s.isLocked).lastIndexOf(false);
        if (lastUnlockedIdx !== -1) {
          swatches.splice(lastUnlockedIdx, 1);
        } else {
          swatches.pop();
        }
      }
    }
    renderSwatches();
  }

  // Color math utilities
  function getRandomHex() {
    return '#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0');
  }

  function hexToRgb(hex) {
    const c = hex.replace('#', '');
    return [
      parseInt(c.substring(0, 2), 16),
      parseInt(c.substring(2, 4), 16),
      parseInt(c.substring(4, 6), 16)
    ];
  }

  function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
  }

  function hexToRgbStr(hex) {
    const [r, g, b] = hexToRgb(hex);
    return `rgb(${r}, ${g}, ${b})`;
  }

  function hexToHsl(hex) {
    let [r, g, b] = hexToRgb(hex);
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h, s, l = (max + min) / 2;

    if (max === min) {
      h = s = 0;
    } else {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h /= 6;
    }
    return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
  }

  function hexToHslStr(hex) {
    const { h, s, l } = hexToHsl(hex);
    return `hsl(${h}, ${s}%, ${l}%)`;
  }

  function hslToHex(h, s, l) {
    s /= 100;
    l /= 100;
    const a = s * Math.min(l, 1 - l);
    const f = n => {
      const k = (n + h / 30) % 12;
      const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
      return Math.round(255 * color).toString(16).padStart(2, '0');
    };
    return `#${f(0)}${f(8)}${f(4)}`;
  }

  function getLuminance(hex) {
    const [r, g, b] = hexToRgb(hex).map(v => {
      const val = v / 255;
      return val <= 0.03928 ? val / 12.92 : Math.pow((val + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function getContrastRatio(hex1, hex2) {
    const lum1 = getLuminance(hex1);
    const lum2 = getLuminance(hex2);
    const bright = Math.max(lum1, lum2);
    const dark = Math.min(lum1, lum2);
    return (bright + 0.05) / (dark + 0.05);
  }

  // Event handlers
  harmonySelect.addEventListener('change', generateFromHarmony);
  baseColorPicker.addEventListener('input', generateFromHarmony);

  colorCountSlider.addEventListener('input', () => {
    colorCountVal.textContent = colorCountSlider.value;
    adjustSwatchCount(parseInt(colorCountSlider.value, 10));
    if (batch.items.length > 0) {
      batch.reprocessAll();
    }
  });

  shuffleBtn.addEventListener('click', () => {
    shuffleUnlocked();
    showToast('Palette shuffled!', 'info', 1500);
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') {
      e.preventDefault();
      shuffleUnlocked();
      showToast('Palette shuffled!', 'info', 1500);
    }
  });

  contrastSwatch1.addEventListener('change', updateContrast);
  contrastSwatch2.addEventListener('change', updateContrast);

  if (copyCssBtn) {
    copyCssBtn.addEventListener('click', () => {
      const vars = swatches.map((s, idx) => `  --color-${idx + 1}: ${s.hex};`).join('\n');
      const css = `:root {\n${vars}\n}`;
      copyText(css, 'CSS Variables copied!');
    });
  }

  if (copyJsonBtn) {
    copyJsonBtn.addEventListener('click', () => {
      const data = swatches.map((s, idx) => ({
        index: idx + 1,
        hex: s.hex,
        rgb: hexToRgbStr(s.hex),
        hsl: hexToHslStr(s.hex)
      }));
      copyText(JSON.stringify(data, null, 2), 'JSON palette copied!');
    });
  }

  if (copyTailwindBtn) {
    copyTailwindBtn.addEventListener('click', () => {
      const colors = swatches.reduce((acc, s, idx) => {
        acc[`palette-${idx + 1}`] = s.hex;
        return acc;
      }, {});
      const tw = `module.exports = {\n  theme: {\n    extend: {\n      colors: ${JSON.stringify(colors, null, 8)}\n    }\n  }\n};`;
      copyText(tw, 'Tailwind colors config copied!');
    });
  }

  if (downloadPngCardBtn) {
    downloadPngCardBtn.addEventListener('click', async () => {
      const blob = await generatePaletteCardBlob(swatches.map(s => s.hex));
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `designbench-palette-${Date.now()}.png`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Downloaded Palette Card PNG!', 'success');
    });
  }

  renderSwatches();
}

document.addEventListener('DOMContentLoaded', initColorPaletteGenerator);
