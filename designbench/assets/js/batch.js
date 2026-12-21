/**
 * DesignBench Shared Batch Processing Module (/assets/js/batch.js)
 * Enforces:
 * - Max 5 files per batch hard-cap with user notifications
 * - Individual file validation and non-blocking sequential processing
 * - Live status: queued -> processing -> done / error
 * - Smart Download: 1 file -> direct download; 2+ files -> in-browser TinyZip
 * - Keyboard accessible file list with 'X of 5 files' counter
 */

import { formatBytes, showToast, TinyZip } from './app.js';

export const MAX_BATCH_SIZE = 5;

export class BatchManager {
  /**
   * @param {Object} options
   * @param {string} options.toolName - Name of the tool (e.g., 'compressor', 'resizer', 'converter', 'svg-cleaner', 'palette')
   * @param {Function} options.validateFile - (file) => { valid: boolean, error?: string }
   * @param {Function} options.processFile - async (item, updateMeta) => { blob, outputName, previewUrl, meta }
   * @param {HTMLElement} [options.dropzoneEl] - Dropzone element
   * @param {HTMLInputElement} [options.fileInputEl] - File input element
   * @param {HTMLElement} [options.counterEl] - Counter badge element
   * @param {HTMLElement} [options.listContainerEl] - File list container
   * @param {HTMLElement} [options.progressBarEl] - Progress bar inner element
   * @param {HTMLElement} [options.progressContainerEl] - Progress container element
   * @param {HTMLButtonElement} [options.downloadAllBtn] - Download all button
   * @param {HTMLButtonElement} [options.clearAllBtn] - Clear all button
   * @param {Function} [options.onActiveSelect] - Callback when an item is clicked/selected for preview (item, index)
   * @param {Function} [options.onChange] - Callback when state changes
   */
  constructor(options) {
    this.toolName = options.toolName || 'tool';
    this.validateFile = options.validateFile || (() => ({ valid: true }));
    this.processFile = options.processFile;
    this.dropzoneEl = options.dropzoneEl;
    this.fileInputEl = options.fileInputEl;
    this.counterEl = options.counterEl;
    this.listContainerEl = options.listContainerEl;
    this.progressBarEl = options.progressBarEl;
    this.progressContainerEl = options.progressContainerEl;
    this.downloadAllBtn = options.downloadAllBtn;
    this.clearAllBtn = options.clearAllBtn;
    this.onActiveSelect = options.onActiveSelect || null;
    this.onChange = options.onChange || null;

    this.items = []; // Array of { id, file, name, size, thumbUrl, status, errorMsg, blob, outputName, resultUrl, meta }
    this.isProcessing = false;
    this.activeIndex = 0;

    this._bindEvents();
    this.updateUI();
  }

  _bindEvents() {
    // Dropzone drag & drop
    if (this.dropzoneEl) {
      ['dragenter', 'dragover'].forEach(evt => {
        this.dropzoneEl.addEventListener(evt, (e) => {
          e.preventDefault();
          if (this.items.length < MAX_BATCH_SIZE) {
            this.dropzoneEl.classList.add('drag-active');
          }
        });
      });

      ['dragleave', 'drop'].forEach(evt => {
        this.dropzoneEl.addEventListener(evt, (e) => {
          e.preventDefault();
          this.dropzoneEl.classList.remove('drag-active');
        });
      });

      this.dropzoneEl.addEventListener('drop', (e) => {
        if (e.dataTransfer && e.dataTransfer.files.length) {
          this.addFiles(Array.from(e.dataTransfer.files));
        }
      });

      this.dropzoneEl.addEventListener('click', () => {
        if (this.items.length < MAX_BATCH_SIZE && this.fileInputEl) {
          this.fileInputEl.click();
        }
      });
    }

    // File input change
    if (this.fileInputEl) {
      this.fileInputEl.multiple = true;
      this.fileInputEl.addEventListener('change', () => {
        if (this.fileInputEl.files.length) {
          this.addFiles(Array.from(this.fileInputEl.files));
          this.fileInputEl.value = '';
        }
      });
    }

    // Global clipboard paste
    window.addEventListener('paste', (e) => {
      if (e.clipboardData && e.clipboardData.files.length) {
        const files = Array.from(e.clipboardData.files);
        if (files.length) {
          this.addFiles(files);
          showToast(`Pasted ${files.length} file(s) from clipboard`, 'success');
        }
      }
    });

    // Clear All button
    if (this.clearAllBtn) {
      this.clearAllBtn.addEventListener('click', () => {
        this.clearAll();
      });
    }

    // Download All button
    if (this.downloadAllBtn) {
      this.downloadAllBtn.addEventListener('click', () => {
        this.downloadAll();
      });
    }
  }

  /**
   * Add new files with strict 5-file cap & validation
   * @param {File[]} fileList
   */
  async addFiles(fileList) {
    if (!fileList || !fileList.length) return;

    const remainingSlots = MAX_BATCH_SIZE - this.items.length;
    if (remainingSlots <= 0) {
      showToast(`Batch is full (Max ${MAX_BATCH_SIZE} files). Clear or remove items first.`, 'warning');
      return;
    }

    let filesToAdd = fileList;
    if (filesToAdd.length > remainingSlots) {
      filesToAdd = fileList.slice(0, remainingSlots);
      showToast(`Max ${MAX_BATCH_SIZE} files at a time — extra files were skipped.`, 'warning');
    }

    let addedCount = 0;
    for (const file of filesToAdd) {
      // 1. Per-file size check
      if (file.size > 50 * 1024 * 1024) {
        showToast(`"${file.name}" is ${formatBytes(file.size)}. Max allowed size is 50MB.`, 'error');
        continue;
      }
      if (file.size > 25 * 1024 * 1024) {
        showToast(`"${file.name}" is ${formatBytes(file.size)} — processing may take a few moments.`, 'warning');
      }

      // 2. Custom validation
      const validation = this.validateFile(file);
      if (!validation.valid) {
        showToast(`Skipped "${file.name}": ${validation.error || 'unsupported file type'}`, 'error');
        continue;
      }

      // Generate thumbnail
      let thumbUrl = '';
      if (file.type.startsWith('image/')) {
        thumbUrl = URL.createObjectURL(file);
      }

      const item = {
        id: Math.random().toString(36).substring(2, 9),
        file,
        name: file.name,
        size: file.size,
        thumbUrl,
        status: 'queued', // 'queued' | 'processing' | 'done' | 'error'
        errorMsg: '',
        blob: null,
        outputName: file.name,
        resultUrl: '',
        meta: {}
      };

      this.items.push(item);
      addedCount++;
    }

    if (addedCount > 0) {
      this.updateUI();
      // Start sequential processing
      this.processQueue();
    }
  }

  /**
   * Process all queued items sequentially without freezing UI
   */
  async processQueue() {
    if (this.isProcessing) return;
    this.isProcessing = true;

    if (this.progressContainerEl) {
      this.progressContainerEl.style.display = 'block';
    }

    const total = this.items.length;

    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i];
      if (item.status === 'done') {
        this._updateProgress(i + 1, total);
        continue;
      }

      item.status = 'processing';
      this.updateUI();

      // Yield thread to allow DOM repaint
      await new Promise(r => setTimeout(r, 20));

      try {
        if (this.processFile) {
          const result = await this.processFile(item, (metaUpdate) => {
            item.meta = { ...item.meta, ...metaUpdate };
            this.updateUI();
          });

          if (result) {
            item.blob = result.blob;
            item.outputName = result.outputName || item.name;
            if (item.resultUrl) URL.revokeObjectURL(item.resultUrl);
            item.resultUrl = result.resultUrl || URL.createObjectURL(result.blob);
            if (result.meta) item.meta = { ...item.meta, ...result.meta };
            if (result.thumbUrl) item.thumbUrl = result.thumbUrl;
          }
        }
        item.status = 'done';
      } catch (err) {
        console.error(`Error processing ${item.name}:`, err);
        item.status = 'error';
        item.errorMsg = err.message || 'Processing failed';
      }

      this._updateProgress(i + 1, total);
      this.updateUI();
    }

    this.isProcessing = false;
    if (this.progressContainerEl) {
      setTimeout(() => {
        if (!this.isProcessing) this.progressContainerEl.style.display = 'none';
      }, 600);
    }
    this.updateUI();
  }

  /**
   * Reprocess existing items with updated controls
   */
  async reprocessAll() {
    for (const item of this.items) {
      item.status = 'queued';
    }
    this.updateUI();
    await this.processQueue();
  }

  _updateProgress(current, total) {
    if (this.progressBarEl && total > 0) {
      const pct = Math.round((current / total) * 100);
      this.progressBarEl.style.width = `${pct}%`;
    }
  }

  /**
   * Smart Download:
   * 1 file -> direct download
   * 2+ files -> in-browser TinyZip
   */
  async downloadAll() {
    const doneItems = this.items.filter(it => it.status === 'done' && it.blob);
    if (!doneItems.length) {
      showToast('No completed files ready to download', 'warning');
      return;
    }

    // Single file done -> direct download
    if (doneItems.length === 1) {
      const item = doneItems[0];
      const a = document.createElement('a');
      a.href = item.resultUrl;
      a.download = item.outputName;
      a.click();
      showToast(`Downloaded 1 file (${formatBytes(item.blob.size)}).`, 'success');
      return;
    }

    // 2+ files done -> bundle into ZIP
    if (this.downloadAllBtn) {
      this.downloadAllBtn.disabled = true;
      this.downloadAllBtn.textContent = 'Packing ZIP...';
    }

    try {
      const zip = new TinyZip();
      let totalBytes = 0;

      for (const item of doneItems) {
        const ab = await item.blob.arrayBuffer();
        zip.addFile(item.outputName, new Uint8Array(ab));
        totalBytes += item.blob.size;
      }

      const zipBlob = zip.generateBlob();
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `designbench-${this.toolName}-${Date.now()}.zip`;
      a.click();
      URL.revokeObjectURL(url);

      showToast(`Downloaded ${doneItems.length} files (${formatBytes(totalBytes)}).`, 'success');
    } catch (err) {
      console.error(err);
      showToast('Failed to create ZIP package', 'error');
    } finally {
      if (this.downloadAllBtn) {
        this.downloadAllBtn.disabled = false;
        this.updateDownloadBtn();
      }
    }
  }

  /**
   * Remove single file by ID
   */
  removeFile(id) {
    const idx = this.items.findIndex(it => it.id === id);
    if (idx !== -1) {
      const removed = this.items.splice(idx, 1)[0];
      if (removed.thumbUrl && !removed.thumbUrl.startsWith('data:')) URL.revokeObjectURL(removed.thumbUrl);
      if (removed.resultUrl) URL.revokeObjectURL(removed.resultUrl);

      if (this.activeIndex >= this.items.length) {
        this.activeIndex = Math.max(0, this.items.length - 1);
      }
      this.updateUI();
      if (this.onActiveSelect && this.items.length) {
        this.onActiveSelect(this.items[this.activeIndex], this.activeIndex);
      }
    }
  }

  /**
   * Clear all files from batch
   */
  clearAll() {
    this.items.forEach(it => {
      if (it.thumbUrl && !it.thumbUrl.startsWith('data:')) URL.revokeObjectURL(it.thumbUrl);
      if (it.resultUrl) URL.revokeObjectURL(it.resultUrl);
    });
    this.items = [];
    this.activeIndex = 0;
    this.isProcessing = false;
    if (this.progressBarEl) this.progressBarEl.style.width = '0%';
    if (this.progressContainerEl) this.progressContainerEl.style.display = 'none';

    this.updateUI();
    showToast('Cleared all files from batch', 'info');
  }

  setActive(index) {
    if (index >= 0 && index < this.items.length) {
      this.activeIndex = index;
      this.updateUI();
      if (this.onActiveSelect) {
        this.onActiveSelect(this.items[index], index);
      }
    }
  }

  /**
   * Sync UI elements: counter, dropzone disabled state, rows list, download button
   */
  updateUI() {
    const count = this.items.length;
    const isFull = count >= MAX_BATCH_SIZE;

    // 1. Counter badge
    if (this.counterEl) {
      this.counterEl.textContent = `${count} of ${MAX_BATCH_SIZE} files`;
      this.counterEl.classList.toggle('is-full', isFull);
    }

    // 2. Dropzone & File picker disable state
    if (this.dropzoneEl) {
      this.dropzoneEl.classList.toggle('is-full', isFull);
      this.dropzoneEl.setAttribute('aria-disabled', String(isFull));
    }
    if (this.fileInputEl) {
      this.fileInputEl.disabled = isFull;
    }

    // 3. Download All Button
    this.updateDownloadBtn();

    // 4. Render file list
    if (this.listContainerEl) {
      this.renderList();
    }

    // 5. Change callback
    if (this.onChange) {
      this.onChange(this.items, this.activeIndex);
    }
  }

  updateDownloadBtn() {
    if (!this.downloadAllBtn) return;
    const doneCount = this.items.filter(it => it.status === 'done' && it.blob).length;
    this.downloadAllBtn.disabled = doneCount === 0 || this.isProcessing;

    if (doneCount <= 1) {
      this.downloadAllBtn.textContent = 'Download File';
    } else {
      this.downloadAllBtn.textContent = `Download All as ZIP (${doneCount})`;
    }
  }

  /**
   * Render file list rows
   */
  renderList() {
    this.listContainerEl.innerHTML = '';

    this.items.forEach((item, idx) => {
      const row = document.createElement('div');
      row.className = `file-row ${idx === this.activeIndex ? 'is-active' : ''}`;
      row.tabIndex = 0;
      row.setAttribute('role', 'button');
      row.setAttribute('aria-label', `Select ${item.name}`);

      // Thumbnail / Icon
      let thumbHtml = '';
      if (item.thumbUrl) {
        thumbHtml = `<img class="file-thumb" src="${item.thumbUrl}" alt="Thumbnail of ${item.name}">`;
      } else {
        thumbHtml = `<div class="file-thumb" style="display:flex;align-items:center;justify-content:center;font-size:1.4rem;">📄</div>`;
      }

      // Status pill
      let statusHtml = '';
      if (item.status === 'queued') {
        statusHtml = `<span class="status-badge queued">Queued</span>`;
      } else if (item.status === 'processing') {
        statusHtml = `<span class="status-badge processing">Processing…</span>`;
      } else if (item.status === 'done') {
        const badgeText = item.meta && item.meta.badge ? item.meta.badge : 'Done';
        statusHtml = `<span class="status-badge done">${badgeText}</span>`;
      } else if (item.status === 'error') {
        statusHtml = `<span class="status-badge error" title="${item.errorMsg || 'Error'}">Error</span>`;
      }

      // Secondary metadata info
      let metaDetails = formatBytes(item.size);
      if (item.meta && item.meta.details) {
        metaDetails = `${metaDetails} · ${item.meta.details}`;
      }

      row.innerHTML = `
        ${thumbHtml}
        <div class="file-info">
          <div class="file-name" title="${item.name}">${item.name}</div>
          <div class="file-meta">
            <span>${metaDetails}</span>
          </div>
        </div>
        <div>
          ${statusHtml}
        </div>
        <div class="file-actions" onclick="event.stopPropagation();">
          ${item.status === 'done' && item.resultUrl ? `
            <a class="btn btn-primary btn-sm" href="${item.resultUrl}" download="${item.outputName}" title="Download this file" aria-label="Download ${item.outputName}">
              Download
            </a>
          ` : ''}
          <button type="button" class="btn btn-secondary btn-sm remove-row-btn" data-id="${item.id}" aria-label="Remove ${item.name} from batch" title="Remove file">
            ✕
          </button>
        </div>
      `;

      // Select active item on click or Enter/Space
      row.addEventListener('click', () => {
        this.setActive(idx);
      });
      row.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.setActive(idx);
        }
      });

      // Remove button click
      const removeBtn = row.querySelector('.remove-row-btn');
      if (removeBtn) {
        removeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.removeFile(item.id);
        });
      }

      this.listContainerEl.appendChild(row);
    });
  }
}
