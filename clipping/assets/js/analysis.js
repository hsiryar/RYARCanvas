// =============================================================
// RYAR Clipping — Smart AI analysis
// 1) Audio decode to 16 kHz mono (chunked, memory-light)
// 2) In-browser transcription (Whisper via Transformers.js) run in a
//    dedicated Web Worker, so the page never freezes while it works
// 3) Viral score + metadata (rule-based / heuristic)
// All free, all client-side. Clip suggestions live in suggest.js.
// =============================================================
import { LIBS, ASR_MODEL, CLIP } from './config.js';
import { romanizeUrdu, romanizeHindi, getLang, EMOJI_MAP } from './i18n.js';

const TARGET_RATE = 16000;
const tick = () => new Promise(r => setTimeout(r, 0));

// Decode a media file's audio track -> mono Float32Array @16 kHz.
// `durationSec` lets us decode directly at 16 kHz (no full-rate copy).
export async function extractAudio(arrayBuffer, durationSec = 0) {
  const AOC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (AOC && durationSec > 0) {
    try {
      const ctx = new AOC(1, Math.ceil(durationSec * TARGET_RATE), TARGET_RATE);
      const buf = await ctx.decodeAudioData(arrayBuffer.slice(0));
      return await downmix(buf);
    } catch (e) {
      console.warn('16 kHz decode unavailable, using fallback decoder:', e);
    }
  }
  const AC = new (window.AudioContext || window.webkitAudioContext)();
  try {
    const buf = await AC.decodeAudioData(arrayBuffer.slice(0));
    return await downmix(buf);
  } finally {
    AC.close();
  }
}

// Mix to mono and resample to 16 kHz in small slices, yielding between
// slices so the UI keeps painting during long files.
async function downmix(buf) {
  const chans = [];
  for (let c = 0; c < buf.numberOfChannels; c++) chans.push(buf.getChannelData(c));
  const len = buf.length;
  const ratio = buf.sampleRate / TARGET_RATE;
  const outLen = Math.floor(len / ratio);
  const out = new Float32Array(outLen);
  const SLICE = 1 << 18;
  for (let o = 0; o < outLen; o += SLICE) {
    const end = Math.min(outLen, o + SLICE);
    for (let i = o; i < end; i++) {
      const src = Math.floor(i * ratio);
      let v = 0;
      for (let c = 0; c < chans.length; c++) v += chans[c][src];
      out[i] = v / chans.length;
    }
    await tick();
  }
  return out;
}

// ---------------------------------------------------------------
// Speech-to-text worker client
// ---------------------------------------------------------------
let _worker = null;
let _loaded = false;
let _seq = 0;
const _pending = new Map();

function failAll(err) {
  for (const p of _pending.values()) p.reject(err);
  _pending.clear();
}

function getWorker() {
  if (_worker) return _worker;
  const w = new Worker(new URL('./asr-worker.js', import.meta.url), { type: 'module' });
  w.onmessage = (e) => {
    const { type, id } = e.data || {};
    const p = _pending.get(id);
    if (!p) return;
    if (type === 'progress') { if (p.onProgress) p.onProgress(e.data.p); return; }
    _pending.delete(id);
    if (type === 'error') p.reject(new Error(e.data.message || 'Transcription failed'));
    else p.resolve(e.data);
  };
  w.onerror = (e) => {
    failAll(new Error(e.message || 'Speech worker crashed'));
    cancelTranscription();
  };
  _worker = w;
  return w;
}

function call(msg, transfer = [], onProgress = null) {
  const w = getWorker();
  const id = ++_seq;
  return new Promise((resolve, reject) => {
    _pending.set(id, { resolve, reject, onProgress });
    w.postMessage({ ...msg, id }, transfer);
  });
}

// Stop any running analysis right away (cancel button / new upload).
export function cancelTranscription() {
  if (_worker) { _worker.terminate(); _worker = null; }
  _loaded = false;
  const err = new Error('Analysis cancelled');
  err.name = 'AbortError';
  failAll(err);
}

export async function loadTranscriber(onProgress) {
  if (_loaded) return;
  await call({ type: 'load', transformersUrl: `${LIBS.transformers}/dist/transformers.js`, model: ASR_MODEL }, [], onProgress);
  _loaded = true;
}

// lang: app language code from i18n.js. Roman variants transcribe with
// the base-script model, then get romanised here on the main thread.
export async function transcribe(audioF32, lang, onProgress) {
  await loadTranscriber(onProgress);
  const entry = getLang(lang);
  const res = await call({ type: 'transcribe', audio: audioF32, whisperLang: entry.whisper },
    [audioF32.buffer]);
  const out = res.out || { text: '', chunks: [] };
  let words = [];
  for (const chunk of out.chunks || []) {
    const cText = chunk.text || '';
    const [s, e] = chunk.timestamp || [0, 0];
    if (chunk.timestamps) {
      for (const wt of chunk.timestamps) {
        words.push({ word: wt.text, start: wt.timestamp[0], end: wt.timestamp[1] });
      }
    } else {
      const w = cText.trim().split(/\s+/).filter(Boolean);
      const dur = (e - s) / Math.max(1, w.length);
      w.forEach((tok, i) => words.push({ word: tok, start: s + i * dur, end: s + (i + 1) * dur }));
    }
  }
  let text = (out.text || '').trim();
  if (entry.roman === 'ur') { text = romanizeUrdu(text); words = words.map(w => ({ ...w, word: romanizeUrdu(w.word) })); }
  else if (entry.roman === 'hi') { text = romanizeHindi(text); words = words.map(w => ({ ...w, word: romanizeHindi(w.word) })); }
  return { text, words, lang: entry.code };
}

// -------------------------------------------------------------
// Heuristic viral score (0-100) + metadata.
// -------------------------------------------------------------
const POWER_WORDS = /(why|how|secret|never|always|best|worst|truth|shock|reveal|mistake|win|success|مت|کبھی|راز|کامیابی|سچ|غلطی|कभी|राज|सच|गलती)/i;

export function scoreClip(clip, totalDur = 0) {
  const text = clip.text || '';
  const words = clip.words || [];
  const start = clip.start || 0;
  const duration = clip.duration || ((clip.end || 0) - start);
  const breakdown = {};
  // 1. Hook strength (first 4 words)
  const head = text.slice(0, 60);
  let hook = 0;
  if (/\?|!/.test(head)) hook += 35;
  if (POWER_WORDS.test(head)) hook += 30;
  else hook += 10;
  breakdown.hook = clamp(hook);
  // 2. Pace (words per second)
  const wps = duration > 0 ? words.length / duration : 0;
  breakdown.pace = clamp(wps >= 1.6 && wps <= 3.6 ? 90 : wps < 1.0 ? 40 : 65);
  // 3. Emotion / emoji-able keywords
  let emo = 0; EMOJI_MAP.forEach(([re]) => { if (re.test(text)) emo += 8; });
  breakdown.emotion = clamp(emo);
  // 4. Length fit to ideal window
  const mid = CLIP.idealSec;
  const dist = Math.abs(duration - mid);
  breakdown.length = clamp(duration < CLIP.minSec ? 30 : 100 - dist * 2);
  // 5. Position (earlier clips act as stronger hooks)
  if (totalDur > 0) { const pos = start / totalDur; breakdown.position = clamp(90 - pos * 40); }
  else breakdown.position = 70;
  // 6. Low redundancy / novelty (unique word ratio)
  const uniq = new Set(words.map(w => w.word.toLowerCase())).size / Math.max(1, words.length);
  breakdown.novelty = clamp(uniq * 100);

  const weights = { hook: 0.25, pace: 0.15, emotion: 0.15, length: 0.15, position: 0.15, novelty: 0.15 };
  let score = 0;
  for (const k in weights) score += breakdown[k] * weights[k];
  return Math.round(clamp(score));
}

export function buildMetadata(clip, lang) {
  const text = clip.text || '';
  const words = text.split(/\s+/).filter(Boolean);
  const keywords = words.filter(w => w.length > 3 && !STOPWORDS.has(w.toLowerCase()))
    .slice(0, 6);
  const tagged = autoEmojis(text.slice(0, 120));
  const title = (tagged.split(/\s+/).slice(0, 9).join(' ') || 'Untitled Clip').slice(0, 90);
  const description = tagged.slice(0, 200);
  const hashtags = [
    '#shorts', '#viral', '#trending',
    ...keywords.slice(0, 4).map(k => '#' + k.toLowerCase().replace(/[^a-z0-9]/gi, '')),
    ({ ur: '#urdu', hi: '#hindi', 'roman-ur': '#romanurdu', roman: '#romanurdu', 'roman-hi': '#romanhindi', bn: '#bangla' }[lang] || '#fyp'),
  ].filter(Boolean).slice(0, 10);
  return { title, description, hashtags: hashtags.join(' ') };
}

const STOPWORDS = new Set(['this','that','with','from','your','have','will','they','them','then','than','what','when','were','been','here','there','about','would','could','should','because','which','their','said','just','like','really','بھی','اور','کا','کی','کے','میں','ہے','کو','سے','پر','ایک','ہی','تو','ہو','نا','کہ','में','का','और','है','से','को','एक','पर','भी','तो','की']);

function clamp(n) { return Math.max(0, Math.min(100, n)); }
