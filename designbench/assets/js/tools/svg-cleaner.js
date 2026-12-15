/**
 * DesignBench - SVG Cleaner & Optimizer with BatchManager support
 * Max 5 files per batch, sequential processing, smart ZIP download
 */
import { copyText, formatBytes, showToast } from '../app.js';
import { BatchManager } from '../batch.js';

export function initSvgCleaner() {
  const dropzoneEl = document.getElementById('svg-dropzone');
  const fileInputEl = document.getElementById('svg-file-input');
  const counterEl = document.getElementById('batch-counter');
  const listContainerEl = document.getElementById('file-list');
  const progressBarEl = document.getElementById('batch-progress-bar');
  const progressContainerEl = document.getElementById('batch-progress-container');
  const downloadAllBtn = document.getElementById('download-all-btn');
  const clearAllBtn = document.getElementById('clear-all-btn');
  const batchToolbar = document.getElementById('batch-toolbar');

  const pasteTextarea = document.getElementById('svg-paste-input');
  const optimizeBtn = document.getElementById('optimize-svg-btn');
  const clearBtn = document.getElementById('clear-svg-btn');
  const copyBtn = document.getElementById('copy-svg-btn');
  const downloadSingleBtn = document.getElementById('download-svg-btn');

  // Checkboxes & settings
  const optComments = document.getElementById('opt-comments');
  const optMetadata = document.getElementById('opt-metadata');
  const optTitles = document.getElementById('opt-titles');
  const optEmptyGroups = document.getElementById('opt-empty-groups');
  const optNamespaces = document.getElementById('opt-namespaces');
  const optRemoveDims = document.getElementById('opt-remove-dims');
  const optPrecision = document.getElementById('opt-precision');

  // Preview & Diff Elements
  const previewContainer = document.getElementById('svg-rendered-preview');
  const diffOrigCode = document.getElementById('diff-orig-code');
  const diffOptCode = document.getElementById('diff-opt-code');
  const origSizeEl = document.getElementById('svg-orig-size');
  const optSizeEl = document.getElementById('svg-opt-size');
  const savedPercentEl = document.getElementById('svg-saved-percent');

  if (!pasteTextarea) return;

  let currentRawSvg = '';
  let activeOptimizedSvg = '';
  let activeFileName = 'optimized.svg';

  function validateFile(file) {
    if (!file.name.match(/\.svg$/i) && file.type !== 'image/svg+xml') {
      return { valid: false, error: 'Only .svg files are supported' };
    }
    return { valid: true };
  }

  function cleanSvgCode(rawSvg) {
    if (!rawSvg) return '';
    let svg = rawSvg;
    const precision = parseInt(optPrecision.value, 10) || 2;

    // 1. Remove comments
    if (optComments.checked) {
      svg = svg.replace(/<!--[\s\S]*?-->/g, '');
    }

    // 2. Remove metadata
    if (optMetadata.checked) {
      svg = svg.replace(/<metadata[\s\S]*?<\/metadata>/gi, '');
    }

    // 3. Remove title & desc
    if (optTitles.checked) {
      svg = svg.replace(/<title[\s\S]*?<\/title>/gi, '');
      svg = svg.replace(/<desc[\s\S]*?<\/desc>/gi, '');
    }

    // 4. Remove editor namespaces
    if (optNamespaces.checked) {
      svg = svg.replace(/\s*(?:xmlns:inkscape|xmlns:sodipodi|xmlns:sketch|xmlns:adobe|xmlns:i|xmlns:graph)="[^"]*"/gi, '');
      svg = svg.replace(/\s*(?:inkscape|sodipodi|sketch|adobe|i):[a-z0-9_-]+="[^"]*"/gi, '');
      svg = svg.replace(/<(?:\/?)(?:inkscape|sodipodi):[a-z0-9_-]+[^>]*>/gi, '');
    }

    // 5. Remove redundant attributes
    svg = svg.replace(/\s*(?:version="1\.1"|version="1\.0"|xml:space="preserve")/gi, '');

    // 6. Remove empty groups
    if (optEmptyGroups.checked) {
      svg = svg.replace(/<g[^>]*>\s*<\/g>/gi, '');
      svg = svg.replace(/<g\s*>\s*<\/g>/gi, '');
    }

    // 7. Remove width and height if viewBox exists
    if (optRemoveDims.checked) {
      if (/viewBox="[^"]*"/i.test(svg)) {
        svg = svg.replace(/(<svg\b[^>]*?)\s+width="[^"]*"/i, '$1');
        svg = svg.replace(/(<svg\b[^>]*?)\s+height="[^"]*"/i, '$1');
      }
    }

    // 8. Round coordinates
    if (precision >= 1 && precision <= 4) {
      const numRegex = /([0-9]+\.[0-9]{3,})/g;
      svg = svg.replace(numRegex, (match) => parseFloat(match).toFixed(precision));
    }

    // 9. Collapse whitespace
    svg = svg.replace(/\r?\n|\r/g, ' ');
    svg = svg.replace(/\s{2,}/g, ' ');
    svg = svg.replace(/>\s+</g, '><');
    return svg.trim();
  }

  async function processFile(item) {
    const rawText = await item.file.text();
    const optSvg = cleanSvgCode(rawText);

    const origBytes = new TextEncoder().encode(rawText).length;
    const optBytes = new TextEncoder().encode(optSvg).length;
    const savedBytes = origBytes - optBytes;
    const percent = origBytes > 0 ? Math.round((savedBytes / origBytes) * 100) : 0;

    const blob = new Blob([optSvg], { type: 'image/svg+xml' });
    const baseName = item.name.replace(/\.svg$/i, '');
    const outputName = `${baseName}-clean.svg`;

    // Data URI for preview thumbnail
    const thumbUrl = `data:image/svg+xml;utf8,${encodeURIComponent(optSvg)}`;

    return {
      blob,
      outputName,
      thumbUrl,
      meta: {
        rawSvg: rawText,
        optSvg,
        origBytes,
        optBytes,
        percent,
        badge: `-${percent}%`,
        details: `${formatBytes(origBytes)} → ${formatBytes(optBytes)} (-${percent}%)`
      }
    };
  }

  const batch = new BatchManager({
    toolName: 'svg-cleaner',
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
      displayActiveItem(item);
    },
    onChange: (items) => {
      const hasItems = items.length > 0;
      if (batchToolbar) batchToolbar.style.display = hasItems ? 'flex' : 'none';

      if (hasItems) {
        const active = items[batch.activeIndex || 0];
        displayActiveItem(active);
      }
    }
  });

  function displayActiveItem(item) {
    if (!item) return;
    const raw = (item.meta && item.meta.rawSvg) || '';
    const opt = (item.meta && item.meta.optSvg) || cleanSvgCode(raw);

    activeOptimizedSvg = opt;
    activeFileName = item.outputName || item.name;

    pasteTextarea.value = raw;
    previewContainer.innerHTML = opt;

    const origBytes = item.size || new TextEncoder().encode(raw).length;
    const optBytes = opt ? new TextEncoder().encode(opt).length : 0;
    const savedBytes = origBytes - optBytes;
    const percent = origBytes > 0 ? Math.round((savedBytes / origBytes) * 100) : 0;

    origSizeEl.textContent = formatBytes(origBytes);
    optSizeEl.textContent = formatBytes(optBytes);
    savedPercentEl.textContent = `${percent}% saved (${formatBytes(savedBytes)})`;

    renderHighlighted(raw, diffOrigCode);
    renderHighlighted(opt, diffOptCode);
  }

  function renderSingleRaw() {
    currentRawSvg = pasteTextarea.value;
    if (!currentRawSvg.trim()) {
      previewContainer.innerHTML = '';
      diffOrigCode.textContent = '';
      diffOptCode.textContent = '';
      origSizeEl.textContent = '0 B';
      optSizeEl.textContent = '0 B';
      savedPercentEl.textContent = '0%';
      return;
    }

    const opt = cleanSvgCode(currentRawSvg);
    activeOptimizedSvg = opt;
    activeFileName = 'optimized.svg';

    const origBytes = new TextEncoder().encode(currentRawSvg).length;
    const optBytes = new TextEncoder().encode(opt).length;
    const savedBytes = origBytes - optBytes;
    const percent = origBytes > 0 ? Math.round((savedBytes / origBytes) * 100) : 0;

    origSizeEl.textContent = formatBytes(origBytes);
    optSizeEl.textContent = formatBytes(optBytes);
    savedPercentEl.textContent = `${percent}% saved (${formatBytes(savedBytes)})`;

    previewContainer.innerHTML = opt;
    renderHighlighted(currentRawSvg, diffOrigCode);
    renderHighlighted(opt, diffOptCode);
  }

  function renderHighlighted(code, targetEl) {
    if (!targetEl) return;
    const escaped = code
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    const formatted = escaped
      .replace(/(&lt;\/?[a-z0-9_-]+)/gi, '<span class="code-tag">$1</span>')
      .replace(/([a-z0-9_-]+)=(&quot;[^&]*&quot;)/gi, '<span class="code-attr">$1</span>=<span class="code-val">$2</span>');

    targetEl.innerHTML = formatted;
  }

  // Buttons & events
  pasteTextarea.addEventListener('input', () => {
    if (batch.items.length === 0) {
      renderSingleRaw();
    }
  });

  optimizeBtn.addEventListener('click', () => {
    if (batch.items.length > 0) {
      batch.reprocessAll();
    } else {
      renderSingleRaw();
      showToast('SVG Optimized!', 'success');
    }
  });

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      pasteTextarea.value = '';
      currentRawSvg = '';
      activeOptimizedSvg = '';
      diffOrigCode.textContent = '';
      diffOptCode.textContent = '';
      previewContainer.innerHTML = '';
      origSizeEl.textContent = '0 B';
      optSizeEl.textContent = '0 B';
      savedPercentEl.textContent = '0%';
      if (batch.items.length > 0) {
        batch.clearAll();
      }
      showToast('Cleared SVG editor', 'info');
    });
  }

  if (copyBtn) {
    copyBtn.addEventListener('click', () => {
      if (!activeOptimizedSvg) {
        showToast('No optimized SVG to copy', 'warning');
        return;
      }
      copyText(activeOptimizedSvg, 'Optimized SVG copied!');
    });
  }

  if (downloadSingleBtn) {
    downloadSingleBtn.addEventListener('click', () => {
      if (!activeOptimizedSvg) {
        showToast('No optimized SVG to download', 'warning');
        return;
      }
      const blob = new Blob([activeOptimizedSvg], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = activeFileName;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Downloaded ${activeFileName}!`, 'success');
    });
  }

  // Settings change reprocess
  [optComments, optMetadata, optTitles, optNamespaces, optEmptyGroups, optRemoveDims, optPrecision].forEach(el => {
    if (!el) return;
    el.addEventListener('change', () => {
      if (batch.items.length > 0) {
        batch.reprocessAll();
      } else {
        renderSingleRaw();
      }
    });
  });

  // Default sample if empty
  if (!pasteTextarea.value) {
    pasteTextarea.value = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" version="1.1" width="120" height="120" viewBox="0 0 120 120">
  <!-- Created by Inkscape 1.2 with unnecessary metadata -->
  <metadata id="metadata1234">
    <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"></rdf:RDF>
  </metadata>
  <title>Sample Star Vector</title>
  <g inkscape:groupmode="layer" id="layer1">
    <g id="emptyGroup123"></g>
    <polygon points="60.000000,10.123456 75.456789,41.234567 110.123456,46.789123 85.000000,71.234567 90.987654,105.123456 60.000000,89.123456 29.012345,105.123456 35.000000,71.234567 9.876543,46.789123 44.543210,41.234567" fill="#6366F1" stroke="#06B6D4" stroke-width="3.000000"/>
  </g>
</svg>`;
    renderSingleRaw();
  }
}

document.addEventListener('DOMContentLoaded', initSvgCleaner);
