// =============================================================
// RYAR Clipping — Smart AI analysis
// 1) In-browser transcription (Whisper via Transformers.js)
// 2) Clip detection (silence/speech segmentation)
// 3) Viral score + metadata (rule-based / heuristic)
// All free, all client-side.
// =============================================================
import { LIBS, ASR_MODEL, CLIP } from './config.js';
import { autoEmojis, romanizeUrdu, romanizeHindi, EMOJI_MAP, getLang } from './i18n.js';

let _transcriber = null;

// Decode any media file's audio track -> mono Float32Array @16kHz.
export async function extractAudio(arrayBuffer) {
  const AC = new (window.AudioContext || window.webkitAudioContext)();
  const buf = await AC.decodeAudioData(arrayBuffer.slice(0));
  const sr = buf.sampleRate;
  const ch = buf.numberOfChannels > 1 ? mixDown(buf) : buf.getChannelData(0);
  const target = 16000;
  const ratio = sr / target;
  const len = Math.floor(ch.length / ratio);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) out[i] = ch[Math.floor(i * ratio)];
  AC.close();
  return out;
}

function mixDown(buf) {
  const a = buf.getChannelData(0), b = buf.getChannelData(1);
  const out = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) out[i] = (a[i] + b[i]) / 2;
  return out;
}

export async function loadTranscriber(onProgress) {
  if (_transcriber) return _transcriber;
  const { pipeline, env } = await import(/* @vite-ignore */ `${LIBS.transformers}/dist/transformers.js`);
  env.allowLocalModels = false;
  env.useBrowserCache = true;
  let device = 'wasm';
  try {
    // navigator.gpu alone is not enough (headless/VM browsers may
    // expose the API without a usable adapter) — verify one first.
    if (navigator.gpu && await navigator.gpu.requestAdapter()) device = 'webgpu';
  } catch (_) {}
  const make = (dev) => pipeline('automatic-speech-recognition', ASR_MODEL, {
    device: dev, dtype: dev === 'webgpu' ? 'fp32' : 'q8',
    progress_callback: (p) => onProgress && onProgress(p),
  });
  try { _transcriber = await make(device); }
  catch (e) {
    if (device === 'webgpu') { console.warn('WebGPU ASR failed, falling back to WASM:', e); _transcriber = await make('wasm'); }
    else throw e;
  }
  return _transcriber;
}

// lang: app language code from i18n.js (en, ur, hi, roman-ur, roman-hi, ar, ...).
// Roman variants transcribe with the base-script model, then romanise.
export async function transcribe(audioF32, lang, onProgress) {
  const transcriber = await loadTranscriber(onProgress);
  const entry = getLang(lang);
  const run = (useLang) => transcriber(audioF32, {
    ...(useLang ? { language: entry.whisper } : {}),
    task: 'transcribe',
    return_timestamps: 'word', chunk_length_s: 30, stride_length_s: 5,
  });
  let out;
  try { out = await run(true); }
  catch (e) { console.warn('Whisper language failed, auto-detecting instead:', e); out = await run(false); }
  let words = [];
  for (const chunk of out.chunks || []) {
    const cText = chunk.text || '';
    const [s, e] = chunk.timestamp || [0, 0];
    // Whisper word timestamps may be nested when return_timestamps:'word'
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
// Clip detection — segment by speech density.
// -------------------------------------------------------------
export function detectClips(transcript, opts = {}) {
  const { minSec = CLIP.minSec, idealSec = CLIP.idealSec, maxSec = CLIP.maxSec } = opts;
  const words = transcript.words || [];
  if (!words.length) return [];
  const totalDur = words[words.length - 1].end;
  // group into speech runs (gap < 1.2s)
  const runs = [];
  let cur = { start: words[0].start, end: words[0].end, words: [words[0]] };
  for (let i = 1; i < words.length; i++) {
    const w = words[i];
    if (w.start - cur.end > 1.2) { runs.push(cur); cur = { start: w.start, end: w.end, words: [w] }; }
    else { cur.end = w.end; cur.words.push(w); }
  }
  runs.push(cur);
  // build candidate clips near ideal length
  const clips = [];
  for (const run of runs) {
    const dur = run.end - run.start;
    if (dur < minSec) continue;
    if (dur <= maxSec) { clips.push(makeClip(run.start, run.end, run.words, totalDur)); }
    else {
      let t = run.start;
      while (t < run.end - minSec) {
        const end = Math.min(t + idealSec, run.end);
        const ws = run.words.filter(w => w.start >= t && w.end <= end);
        clips.push(makeClip(t, end, ws, totalDur));
        t = end;
      }
    }
  }
  return clips.sort((a, b) => b.score - a.score);
}

function makeClip(start, end, words, totalDur) {
  const text = words.map(w => w.word).join(' ').trim();
  const duration = end - start;
  const score = scoreClip({ start, end, words, text, duration }, totalDur);
  return { start, end, words, text, duration, score };
}

export function suggestClipCount(durationSec, clips) {
  const byLen = Math.max(1, Math.round(durationSec / CLIP.idealSec));
  const byQuality = clips.filter(c => c.score > 45).length || 1;
  return Math.min(12, Math.max(1, Math.min(byLen, byQuality)));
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
