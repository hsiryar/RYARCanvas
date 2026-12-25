// =============================================================
// RYAR Clipping — Caption templates engine
// Bayaan / Samsam.io style: bold text, highlighted words,
// auto-emojis, karaoke-style progressive highlight.
// =============================================================
import { autoEmojis, romanizeUrdu } from './i18n.js';

// Template definitions. `cls` drives the HTML preview styling,
// `ass` drives the exported .ass subtitle look.
export const TEMPLATES = [
  { id: 'bold-highlight', name: 'Bold Highlight', cls: 'cap-bold',
    ass: { FontName: 'Arial', FontSize: 64, PrimaryColour: '&H00FFFFFF', Bold: 1,
           Outline: 4, OutlineColour: '&H00000000', BackColour: '&H00000000', Shadow: 2 } },
  { id: 'word-pop', name: 'Word Pop', cls: 'cap-pop',
    ass: { FontName: 'Arial Black', FontSize: 60, PrimaryColour: '&H0000FFFF', Bold: 1,
           Outline: 5, OutlineColour: '&H00000000', BackColour: '&H00000000', Shadow: 3 } },
  { id: 'typewriter', name: 'Typewriter', cls: 'cap-type',
    ass: { FontName: 'Courier New', FontSize: 56, PrimaryColour: '&H0000FF00', Bold: 0,
           Outline: 3, OutlineColour: '&H00000000', BackColour: '&H00000000', Shadow: 2 } },
  { id: 'neon-glow', name: 'Neon Glow', cls: 'cap-neon',
    ass: { FontName: 'Verdana', FontSize: 62, PrimaryColour: '&H00FF00FF', Bold: 1,
           Outline: 6, OutlineColour: '&H00FF00AA', BackColour: '&H00000000', Shadow: 4 } },
];

export function getTemplate(id) {
  return TEMPLATES.find(t => t.id === id) || TEMPLATES[0];
}

// Build HTML preview with sequential word highlight (karaoke).
export function renderCaptionPreview(text, templateId, words = []) {
  const tpl = getTemplate(templateId);
  const display = autoEmojis(applyLanguage(text, tpl));
  const tokens = display.split(/(\s+)/);
  let wi = 0;
  const html = tokens.map((tok) => {
    if (/^\s+$/.test(tok) || tok === '') return tok;
    const delay = words.length ? (words[wi]?.start || 0) : wi * 0.18;
    wi++;
    return `<span class="cap-word" style="--d:${delay}s">${escapeHtml(tok)}</span>`;
  }).join('');
  return `<div class="cap-preview ${tpl.cls}">${html}</div>`;
}

// Apply Roman Urdu romanisation when selected.
function applyLanguage(text, tpl) {
  return text; // romanisation handled upstream by caller via i18n
}

export function escapeHtml(s) {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// -------------------------------------------------------------
// ASS subtitle generation (burned into video by ffmpeg).
// Karaoke highlight: each word flashes as it is spoken.
// -------------------------------------------------------------
export function buildASS(clip, templateId) {
  const tpl = getTemplate(templateId);
  const style = tpl.ass;
  const W = 1080, H = 1920;
  const header = `[Script Info]
ScriptType: v4.00+
PlayResX: ${W}
PlayResY: ${H}
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: ${tpl.id},${style.FontName},${style.FontSize},${style.PrimaryColour},&H000000FF,${style.OutlineColour},${style.BackColour},${style.Bold},0,0,0,100,100,0,0,1,${style.Outline},${style.Shadow},2,40,40,${Math.round(H * 0.12)},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

  const lines = groupWords(clip.words || [], 7);
  let events = '';
  for (const line of lines) {
    const start = line.words[0].start;
    const end = line.words[line.words.length - 1].end;
    let text = '';
    for (const w of line.words) {
      const dur = Math.max(1, Math.round((w.end - w.start) * 100));
      text += `{\\k${dur}}${escapeAss(w.word)} `;
    }
    text = text.trim();
    events += `Dialogue: 0,${ts(start)},${ts(end)},${tpl.id},,0,0,0,,${text}\n`;
  }
  return header + events;
}

function groupWords(words, perLine) {
  const out = [];
  for (let i = 0; i < words.length; i += perLine) {
    out.push({ words: words.slice(i, i + perLine) });
  }
  return out;
}

function ts(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  const cs = Math.floor((sec * 100) % 100);
  return `${String(h).padStart(1, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function escapeAss(s) {
  return s.replace(/\\/g, '\\\\').replace(/\{/g, '\\(').replace(/\}/g, '\\)');
}
