/**
 * DesignBench Shared Core Application Module
 * Pure Vanilla JavaScript (ES6+), Zero External Dependencies
 * Theme switching, toast notifications, mobile ads dismiss, FAQ accordion,
 * and pure-JS client-side ZIP generator.
 */

// 1. Theme Management (persisted in localStorage + prefers-color-scheme fallback)
export function initTheme() {
  const savedTheme = localStorage.getItem('designbench-theme');
  const prefersDark = false;
  const activeTheme = savedTheme || (prefersDark ? 'dark' : 'light');

  if (activeTheme === 'light') {
    document.documentElement.setAttribute('data-theme', 'light');
  } else {
    document.documentElement.removeAttribute('data-theme');
  }

  const toggleBtns = document.querySelectorAll('.theme-toggle-btn');
  toggleBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const isCurrentlyLight = document.documentElement.getAttribute('data-theme') === 'light';
      const newTheme = isCurrentlyLight ? 'dark' : 'light';
      if (newTheme === 'light') {
        document.documentElement.setAttribute('data-theme', 'light');
      } else {
        document.documentElement.removeAttribute('data-theme');
      }
      localStorage.setItem('designbench-theme', newTheme);
      showToast(`Switched to ${newTheme} mode`, 'info', 2000);
    });
  });
}

// 2. Mobile Nav Toggle
export function initNav() {
  const mobileToggle = document.querySelector('.mobile-nav-toggle');
  const navLinks = document.querySelector('.nav-links');

  if (mobileToggle && navLinks) {
    mobileToggle.addEventListener('click', () => {
      const isExpanded = mobileToggle.getAttribute('aria-expanded') === 'true';
      mobileToggle.setAttribute('aria-expanded', String(!isExpanded));
      if (!isExpanded) {
        navLinks.style.display = 'flex';
        navLinks.style.flexDirection = 'column';
        navLinks.style.position = 'absolute';
        navLinks.style.top = '84px';
        navLinks.style.left = '0';
        navLinks.style.right = '0';
        navLinks.style.background = 'var(--surface)';
        navLinks.style.padding = '20px';
        navLinks.style.borderBottom = '1px solid var(--border)';
        navLinks.style.boxShadow = 'var(--shadow-lg)';
      } else {
        navLinks.removeAttribute('style');
      }
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth > 768) {
        navLinks.removeAttribute('style');
        mobileToggle.setAttribute('aria-expanded', 'false');
      }
    }, { passive: true });
  }
}

// 3. Mobile 320x50 Sticky Ad Dismiss
export function initMobileAd() {
  const mobileAd = document.querySelector('.mobile-sticky-ad');
  const dismissBtn = document.querySelector('.mobile-ad-dismiss');

  if (mobileAd && dismissBtn) {
    const isDismissed = sessionStorage.getItem('designbench-mobile-ad-dismissed');
    if (isDismissed === 'true') {
      mobileAd.style.display = 'none';
      return;
    }

    dismissBtn.addEventListener('click', () => {
      mobileAd.style.display = 'none';
      sessionStorage.setItem('designbench-mobile-ad-dismissed', 'true');
    });
  }
}

// 4. FAQ Accordion
export function initFAQ() {
  const faqItems = document.querySelectorAll('.faq-item');
  faqItems.forEach((item) => {
    const btn = item.querySelector('.faq-question');
    if (btn) {
      btn.addEventListener('click', () => {
        const isOpen = item.classList.contains('open');
        // Optional accordion close others or toggle
        item.classList.toggle('open');
        btn.setAttribute('aria-expanded', !isOpen);
      });
    }
  });
}

// 5. Toast Notifications
export function showToast(message, type = 'info', duration = 3000) {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.setAttribute('aria-live', 'polite');
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.role = 'status';

  let icon = 'ℹ️';
  if (type === 'success') icon = '✓';
  if (type === 'error') icon = '✕';

  toast.innerHTML = `<span>${icon}</span> <span>${escapeHtml(message)}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = 'toastOut 0.25s forwards';
    setTimeout(() => toast.remove(), 250);
  }, duration);
}

// 6. Helpers: Format bytes, escape HTML, copy to clipboard
export function formatBytes(bytes, decimals = 1) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

export function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export async function copyText(text, successMsg = 'Copied to clipboard!') {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMsg, 'success');
    return true;
  } catch (err) {
    // Fallback
    const textarea = document.createElement('textarea');
    textarea.value = text;
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    textarea.remove();
    showToast(successMsg, 'success');
    return true;
  }
}

// 7. Pure-JS ZIP Writer (RFC 1951 store mode, zero dependencies)
export class TinyZip {
  constructor() {
    this.files = [];
  }

  addFile(filename, uint8Data) {
    this.files.push({
      name: filename,
      data: uint8Data instanceof Uint8Array ? uint8Data : new TextEncoder().encode(uint8Data),
      date: new Date()
    });
  }

  _crc32(buf) {
    let crc = 0 ^ (-1);
    for (let i = 0; i < buf.length; i++) {
      crc = (crc >>> 8) ^ TinyZip.crcTable[(crc ^ buf[i]) & 0xff];
    }
    return (crc ^ (-1)) >>> 0;
  }

  generateBlob() {
    const parts = [];
    const cdEntries = [];
    let offset = 0;

    for (const f of this.files) {
      const nameBytes = new TextEncoder().encode(f.name);
      const crc = this._crc32(f.data);
      const size = f.data.length;

      // Local File Header (30 bytes + name length)
      const lfh = new Uint8Array(30 + nameBytes.length);
      const lfhView = new DataView(lfh.buffer);

      lfhView.setUint32(0, 0x04034b50, true); // Local header signature
      lfhView.setUint16(4, 20, true);         // Version needed
      lfhView.setUint16(6, 0, true);          // General purpose bit flag
      lfhView.setUint16(8, 0, true);          // Compression method (0 = Store)
      lfhView.setUint16(10, 0, true);         // Mod time
      lfhView.setUint16(12, 0, true);         // Mod date
      lfhView.setUint32(14, crc, true);       // CRC-32
      lfhView.setUint32(18, size, true);      // Compressed size
      lfhView.setUint32(22, size, true);      // Uncompressed size
      lfhView.setUint16(26, nameBytes.length, true); // Filename length
      lfhView.setUint16(28, 0, true);         // Extra field length
      lfh.set(nameBytes, 30);

      parts.push(lfh);
      parts.push(f.data);

      // Central Directory entry (46 bytes + name length)
      const cdh = new Uint8Array(46 + nameBytes.length);
      const cdhView = new DataView(cdh.buffer);

      cdhView.setUint32(0, 0x02014b50, true); // Central header signature
      cdhView.setUint16(4, 20, true);         // Version made by
      cdhView.setUint16(6, 20, true);         // Version needed
      cdhView.setUint16(8, 0, true);          // Bit flag
      cdhView.setUint16(10, 0, true);         // Compression (0 = Store)
      cdhView.setUint16(12, 0, true);         // Mod time
      cdhView.setUint16(14, 0, true);         // Mod date
      cdhView.setUint32(16, crc, true);       // CRC-32
      cdhView.setUint32(20, size, true);      // Compressed size
      cdhView.setUint32(24, size, true);      // Uncompressed size
      cdhView.setUint16(28, nameBytes.length, true); // Filename length
      cdhView.setUint16(30, 0, true);         // Extra length
      cdhView.setUint16(32, 0, true);         // Comment length
      cdhView.setUint16(34, 0, true);         // Disk start
      cdhView.setUint16(36, 0, true);         // Internal attributes
      cdhView.setUint32(38, 0, true);         // External attributes
      cdhView.setUint32(42, offset, true);    // Relative offset of local header
      cdh.set(nameBytes, 46);

      cdEntries.push(cdh);
      offset += lfh.length + size;
    }

    const cdOffset = offset;
    let cdSize = 0;
    for (const entry of cdEntries) {
      parts.push(entry);
      cdSize += entry.length;
    }

    // End of Central Directory Record (22 bytes)
    const eocd = new Uint8Array(22);
    const eocdView = new DataView(eocd.buffer);

    eocdView.setUint32(0, 0x06054b50, true);  // EOCD signature
    eocdView.setUint16(4, 0, true);           // Disk number
    eocdView.setUint16(6, 0, true);           // Disk start
    eocdView.setUint16(8, this.files.length, true);  // Total entries on this disk
    eocdView.setUint16(10, this.files.length, true); // Total entries
    eocdView.setUint32(12, cdSize, true);     // Size of central directory
    eocdView.setUint32(16, cdOffset, true);   // Offset of central directory
    eocdView.setUint16(20, 0, true);          // Comment length

    parts.push(eocd);

    return new Blob(parts, { type: 'application/zip' });
  }
}

// Precompute CRC32 table
TinyZip.crcTable = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c;
  }
  return table;
})();

// Auto-run common UI hooks
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initNav();
  initMobileAd();
  initFAQ();
});
