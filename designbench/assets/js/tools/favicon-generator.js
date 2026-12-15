import { copyText, formatBytes, showToast, TinyZip } from '../app.js';

export function initFaviconGenerator() {
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('file-input');
  const emptyState = document.getElementById('empty-state');
  const workspace = document.getElementById('favicon-workspace');
  const downloadZipBtn = document.getElementById('download-favicon-zip');
  const downloadIcoBtn = document.getElementById('download-favicon-ico');
  const copyHtmlBtn = document.getElementById('copy-html-snippet-btn');
  const htmlSnippetCode = document.getElementById('html-snippet-code');
  const previewTabDarkImg = document.getElementById('tab-preview-dark-img');
  const previewTabLightImg = document.getElementById('tab-preview-light-img');
  const previewBookmarkImg = document.getElementById('bookmark-preview-img');
  const iconsGrid = document.getElementById('favicon-sizes-grid');

  if (!dropzone || !fileInput) return;

  const SIZES = [16, 32, 48, 96, 180, 192, 512];
  let generatedIcons = {}; // size -> { blob, dataUrl, buffer }
  let baseImage = null;

  ['dragenter', 'dragover'].forEach(n => dropzone.addEventListener(n, (e) => { e.preventDefault(); dropzone.classList.add('drag-active'); }));
  ['dragleave', 'drop'].forEach(n => dropzone.addEventListener(n, (e) => { e.preventDefault(); dropzone.classList.remove('drag-active'); }));
  dropzone.addEventListener('drop', (e) => {
    if (e.dataTransfer && e.dataTransfer.files.length) {
      loadSourceImage(e.dataTransfer.files[0]);
    }
  });
  dropzone.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    if (fileInput.files.length) {
      loadSourceImage(fileInput.files[0]);
    }
  });

  async function loadSourceImage(file) {
    if (!file.type.startsWith('image/')) {
      showToast('Please select an image file', 'error');
      return;
    }

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = async () => {
      baseImage = img;
      await generateAllSizes();
      emptyState.style.display = 'none';
      workspace.style.display = 'block';
      showToast('Favicon suite generated!', 'success');
    };
    img.src = url;
  }

  async function generateAllSizes() {
    generatedIcons = {};
    iconsGrid.innerHTML = '';

    for (const size of SIZES) {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      // Draw centered with aspect-fit or fill
      const s = Math.min(baseImage.naturalWidth, baseImage.naturalHeight);
      const sx = (baseImage.naturalWidth - s) / 2;
      const sy = (baseImage.naturalHeight - s) / 2;

      ctx.drawImage(baseImage, sx, sy, s, s, 0, 0, size, size);

      const blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
      const dataUrl = canvas.toDataURL('image/png');
      const arrayBuffer = await blob.arrayBuffer();

      generatedIcons[size] = {
        size,
        blob,
        dataUrl,
        uint8: new Uint8Array(arrayBuffer),
        filename: size === 180 ? 'apple-touch-icon.png' : `favicon-${size}x${size}.png`
      };

      // Add to icons grid preview
      const card = document.createElement('div');
      card.className = 'tool-card-box';
      card.style.textAlign = 'center';
      card.style.padding = '16px';
      card.innerHTML = `
        <div style="height: 64px; display: flex; align-items: center; justify-content: center; margin-bottom: 8px;">
          <img src="${dataUrl}" style="max-width: ${Math.min(size, 64)}px; max-height: ${Math.min(size, 64)}px;" alt="${size}x${size}">
        </div>
        <div style="font-weight: 700; font-size: 0.9rem;">${size} × ${size}</div>
        <div style="font-size: 0.75rem; color: var(--text-muted); margin-bottom: 8px;">${formatBytes(blob.size)}</div>
        <a class="btn btn-secondary btn-sm" href="${dataUrl}" download="${generatedIcons[size].filename}">Download</a>
      `;
      iconsGrid.appendChild(card);
    }

    // Update tab previews
    const preview32 = generatedIcons[32].dataUrl;
    if (previewTabDarkImg) previewTabDarkImg.src = preview32;
    if (previewTabLightImg) previewTabLightImg.src = preview32;
    if (previewBookmarkImg) previewBookmarkImg.src = preview32;

    // Generate HTML Snippet
    const snippet = `<!-- DesignBench Generated Favicon Icons -->
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="shortcut icon" href="/favicon.ico">`;

    if (htmlSnippetCode) {
      htmlSnippetCode.textContent = snippet;
    }
  }

  // Copy HTML Snippet
  if (copyHtmlBtn) {
    copyHtmlBtn.addEventListener('click', () => {
      if (htmlSnippetCode) {
        copyText(htmlSnippetCode.textContent, 'HTML snippet copied to clipboard!');
      }
    });
  }

  // Download All as ZIP
  if (downloadZipBtn) {
    downloadZipBtn.addEventListener('click', () => {
      const zip = new TinyZip();
      for (const size of SIZES) {
        const item = generatedIcons[size];
        if (item) {
          zip.addFile(item.filename, item.uint8);
        }
      }

      // Also add the generated favicon.ico
      const icoBlob = buildMultiIco([
        generatedIcons[16],
        generatedIcons[32],
        generatedIcons[48]
      ]);
      icoBlob.arrayBuffer().then(buf => {
        zip.addFile('favicon.ico', new Uint8Array(buf));
        zip.addFile('snippet.html', new TextEncoder().encode(htmlSnippetCode.textContent));

        const zipBlob = zip.generateBlob();
        const url = URL.createObjectURL(zipBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'favicon-package.zip';
        a.click();
        URL.revokeObjectURL(url);
        showToast('Downloaded complete Favicon package ZIP!', 'success');
      });
    });
  }

  // Download Single favicon.ico
  if (downloadIcoBtn) {
    downloadIcoBtn.addEventListener('click', () => {
      const icoBlob = buildMultiIco([
        generatedIcons[16],
        generatedIcons[32],
        generatedIcons[48]
      ]);
      const url = URL.createObjectURL(icoBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'favicon.ico';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Downloaded multi-resolution favicon.ico!', 'success');
    });
  }

  // Helper: Build multi-resolution ICO (16, 32, 48 PNG frames)
  function buildMultiIco(iconEntries) {
    const count = iconEntries.length;
    const header = new Uint8Array(6);
    const hView = new DataView(header.buffer);
    hView.setUint16(0, 0, true);
    hView.setUint16(2, 1, true); // type 1 = ICO
    hView.setUint16(4, count, true);

    const dirEntries = [];
    let offset = 6 + count * 16;
    const dataList = [];

    for (const entry of iconEntries) {
      const dir = new Uint8Array(16);
      const dView = new DataView(dir.buffer);
      dir[0] = entry.size === 256 ? 0 : entry.size;
      dir[1] = entry.size === 256 ? 0 : entry.size;
      dir[2] = 0; // color count
      dir[3] = 0; // reserved
      dView.setUint16(4, 1, true); // color planes
      dView.setUint16(6, 32, true); // 32 bpp
      dView.setUint32(8, entry.uint8.length, true);
      dView.setUint32(12, offset, true);

      dirEntries.push(dir);
      dataList.push(entry.uint8);
      offset += entry.uint8.length;
    }

    return new Blob([header, ...dirEntries, ...dataList], { type: 'image/x-icon' });
  }
}

document.addEventListener('DOMContentLoaded', initFaviconGenerator);
