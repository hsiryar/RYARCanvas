// =============================================================
// RYAR Clipping — Animated caption engine
//
// ONE source of truth for the look of captions. The live 9:16
// preview (HTML/CSS) and the exported video (ASS via libass) are
// both generated from the same preset, the same line grouping and
// the same word timings, so the animation timing matches.
//
// Animation (per preset):
//   - line enters with a rise + fade (first 0.18 s of each line)
//   - the spoken word is highlighted in the preset's active colour
//     and pops to `activeScale` for 0.15 s when it starts
//   - the other words keep the base colour
//
// Caveat: glyph shapes and exact text width come from the font
// engine (browser vs libass), so the two renders can differ by a
// few pixels. Timing, colours, scale and placement are identical.
// =============================================================

export const CANVAS = { W: 1080, H: 1920 };
// Keep captions out of the bottom ~20% (platform UI) and side edges.
export const SAFE = { marginLR: 90, marginV: 384 };
const HOLD = 0.35;          // line stays on screen this long after its last word
const MAX_GAP = 0.7;        // a silence longer than this starts a new line
const RISE_PX = 40;         // entry slide distance (in 1080-wide units)
const ENTRY_MS = 180;
const POP_MS = 150;

// Template definitions. `cls` drives the HTML preview styling and the
// template swatches; everything else is shared by preview and export.
export const TEMPLATES = [
  { id: 'bold-highlight', name: 'Bold Highlight', cls: 'cap-bold',
    font: 'sans', bold: true, size: 72, base: '#FFFFFF', active: '#FDE047',
    outline: '#000000', outlineW: 5, shadow: 2, activeScale: 1.12, maxChars: 20, wordsPerLine: 4 },
  { id: 'word-pop', name: 'Word Pop', cls: 'cap-pop',
    font: 'sans', bold: true, size: 80, base: '#FFFFFF', active: '#FACC15',
    outline: '#000000', outlineW: 6, shadow: 3, activeScale: 1.25, maxChars: 14, wordsPerLine: 3 },
  { id: 'typewriter', name: 'Typewriter', cls: 'cap-type',
    font: 'mono', bold: false, size: 60, base: '#D1FAE5', active: '#34D399',
    outline: '#000000', outlineW: 3, shadow: 1, activeScale: 1.0, maxChars: 22, wordsPerLine: 5 },
  { id: 'neon-glow', name: 'Neon Glow', cls: 'cap-neon',
    font: 'sans', bold: true, size: 74, base: '#FFE4FF', active: '#FF4DFF',
    outline: '#7C3AED', outlineW: 6, shadow: 0, activeScale: 1.08, maxChars: 18, wordsPerLine: 4 },
];

export function getTemplate(id) {
  return TEMPLATES.find(t => t.id === id) || TEMPLATES[0];
}

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Clean word timings: drop empty tokens, keep end > start, sort by start.
export function normalizeWords(words = []) {
  return words
    .filter(w => w && w.word && String(w.word).trim())
    .map(w => {
      const start = Math.max(0, Number(w.start) || 0);
      const end = Math.max(start + 0.05, Number(w.end) || 0);
      return { word: String(w.word).trim(), start, end };
    })
    .sort((a, b) => a.start - b.start);
}

// Group timed words into on-screen lines. Times stay in the caller's
// clock (clip-relative for export and preview).
export function buildLines(words, tpl = TEMPLATES[0]) {
  const lines = [];
  let cur = [];
  const flush = () => {
    if (!cur.length) return;
    lines.push({ start: cur[0].start, end: cur[cur.length - 1].end + HOLD, words: cur });
    cur = [];
  };
  for (const w of normalizeWords(words)) {
    const prev = cur[cur.length - 1];
    const gap = prev ? w.start - prev.end : 0;
    const chars = cur.reduce((n, x) => n + x.word.length + 1, 0) + w.word.length;
    if (prev && (gap > MAX_GAP || cur.length >= tpl.wordsPerLine || chars > tpl.maxChars)) flush();
    cur.push(w);
  }
  flush();
  // a line must not stay on screen into the next line
  for (let i = 0; i + 1 < lines.length; i++) {
    lines[i].end = Math.min(lines[i].end, lines[i + 1].start);
  }
  return lines;
}

// Index of the word that is active at time t (-1 before the first word).
export function activeWordIndex(line, t) {
  let idx = -1;
  for (let k = 0; k < line.words.length; k++) {
    if (t >= line.words[k].start) idx = k; else break;
  }
  return idx;
}

// ---------------------------------------------------------------
// ASS subtitle generation (burned into the video by libass).
// One Dialogue event per active-word state of each line.
// ---------------------------------------------------------------
export function buildASS(clip, templateId) {
  const tpl = getTemplate(templateId);
  const { W, H } = CANVAS;
  const fontName = tpl.font === 'mono' ? 'DejaVu Sans Mono' : 'DejaVu Sans';
  const style = [
    `Style: ${tpl.id}`, fontName, tpl.size,
    assColor(tpl.base), assColor(tpl.active), assColor(tpl.outline), '&H64000000',
    tpl.bold ? -1 : 0, 0, 0, 0, 100, 100, 0, 0,
    1, tpl.outlineW, tpl.shadow, 2, SAFE.marginLR, SAFE.marginLR, SAFE.marginV, 1,
  ].join(',');
  const header = `[Script Info]
ScriptType: v4.00+
PlayResX: ${W}
PlayResY: ${H}
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
${style}

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
  const lines = buildLines(clip.words || [], tpl);
  const x = W / 2, y = H - SAFE.marginV;
  let events = '';
  for (const line of lines) {
    const n = line.words.length;
    for (let k = 0; k < n; k++) {
      const evStart = k === 0 ? line.start : line.words[k].start;
      const evEnd = k < n - 1 ? line.words[k + 1].start : line.end;
      if (evEnd <= evStart) continue;
      let text = '';
      if (k === 0) {
        // line entry: rise + fade (presets with 'rise'), fade-only for typewriter
        const entry = tpl.font === 'mono'
          ? `\\an2\\pos(${x},${y})\\fad(${ENTRY_MS},0)`
          : `\\an2\\move(${x},${y + RISE_PX},${x},${y},0,${ENTRY_MS})\\fad(${ENTRY_MS},0)`;
        text += `{${entry}}`;
      }
      line.words.forEach((w, j) => {
        if (j === k) {
          const s = Math.round(tpl.activeScale * 100);
          text += `{\\c${assColor(tpl.active)}\\fscx100\\fscy100\\t(0,${POP_MS},\\fscx${s}\\fscy${s})}${escapeAss(w.word)}{\\fscx100\\fscy100}`;
        } else {
          text += `{\\c${assColor(tpl.base)}}${escapeAss(w.word)}`;
        }
        if (j < n - 1) text += ' ';
      });
      events += `Dialogue: 0,${ts(evStart)},${ts(evEnd)},${tpl.id},,0,0,0,,${text}\n`;
    }
  }
  return header + events;
}

// -------------------------------------------------------------
// Live preview: mounts the same lines as the export into a 9:16
// container and shows the right line and word for a given time.
// -------------------------------------------------------------
export function mountCaptionPreview(container, words, templateId) {
  const tpl = getTemplate(templateId);
  const lines = buildLines(words, tpl);
  container.className = `preview-slot ${tpl.cls}`;
  // same colours / stroke / scale as the export, as CSS variables
  container.style.setProperty('--cap-base', tpl.base);
  container.style.setProperty('--cap-active', tpl.active);
  container.style.setProperty('--cap-outline', tpl.outline);
  container.style.setProperty('--cap-stroke', (tpl.outlineW / CANVAS.W * 100).toFixed(3) + 'cqw');
  container.style.setProperty('--cap-size', (tpl.size / CANVAS.W * 100).toFixed(3) + 'cqw');
  container.style.setProperty('--cap-scale', String(tpl.activeScale));
  container.innerHTML = lines.map((ln, i) =>
    `<div class="cap-line" data-i="${i}" hidden>${ln.words.map(w => `<span class="cap-word">${escapeHtml(w.word)}</span>`).join(' ')}</div>`
  ).join('');
  const els = [...container.querySelectorAll('.cap-line')];
  let shown = -1;
  let lastActive = -2;
  return {
    lines,
    update(t) {
      let idx = -1;
      for (let i = 0; i < lines.length; i++) {
        if (t >= lines[i].start && t < lines[i].end) { idx = i; break; }
      }
      if (idx !== shown) {
        if (shown >= 0) { els[shown].hidden = true; els[shown].classList.remove('cap-enter'); }
        shown = idx; lastActive = -2;
        if (idx >= 0) {
          const el = els[idx];
          el.hidden = false;
          void el.offsetWidth;              // restart the entry animation
          el.classList.add('cap-enter');
        }
      }
      if (shown < 0) return;
      const k = activeWordIndex(lines[shown], t);
      if (k === lastActive) return;
      lastActive = k;
      els[shown].querySelectorAll('.cap-word').forEach((wEl, j) => {
        wEl.classList.toggle('is-active', j === k);
      });
    },
  };
}

// -------------------------------------------------------------
// helpers
// -------------------------------------------------------------
// '#RRGGBB' -> ASS '&H00BBGGRR'
export function assColor(hex) {
  const h = hex.replace('#', '');
  const r = h.slice(0, 2), g = h.slice(2, 4), b = h.slice(4, 6);
  return `&H00${b}${g}${r}`;
}

function ts(sec) {
  const cs = Math.max(0, Math.round(sec * 100));
  const h = Math.floor(cs / 360000);
  const m = Math.floor((cs % 360000) / 6000);
  const s = Math.floor((cs % 6000) / 100);
  const c = cs % 100;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(c).padStart(2, '0')}`;
}

function escapeAss(s) {
  return s.replace(/\\/g, '\\\\').replace(/\{/g, '(').replace(/\}/g, ')');
}
