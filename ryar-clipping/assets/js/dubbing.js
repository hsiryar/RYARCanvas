// =============================================================
// RYAR Clipping — AI Dubbing (100% client-side, no API key)
//
// Pipeline: caption text -> translate -> text-to-speech -> WAV.
//
// Translation (on-device, downloaded once & cached):
//   1. Small Marian pair models (Xenova/opus-mt-*) when the pair
//      exists — direct, or via English pivot (~106 MB per model).
//   2. Fallback: Xenova/m2m100_418M — one multilingual model that
//      translates between ~100 languages in every direction
//      (~630 MB quantized, one-time, only on first dub use).
//
// Voices (on-device TTS, ~38 MB each, downloaded on demand):
//   - Urdu: bundled local model (assets/models/mms-tts-urd/),
//     converted from Meta MMS TTS — works offline, same-origin.
//   - 12 languages: Xenova/mms-tts-<lang> (Meta MMS voices).
//   - Italian/Japanese/Chinese: Kokoro-82M voices.
//   Languages without an on-device voice keep the original audio
//   (the UI marks them "captions only") — no fake results.
// =============================================================
import { LIBS } from './config.js';
import { getLang, baseLangCode } from './i18n.js';

// Marian (opus-mt) pairs actually available as Xenova ONNX models.
const MARIAN_PAIRS = new Set(
  'ROMANCE-en,af-en,ar-en,bat-en,cs-en,da-de,da-en,de-en,de-es,de-fr,en-ROMANCE,en-af,en-ar,en-cs,en-da,en-de,en-es,en-fi,en-fr,en-hi,en-hu,en-id,en-it,en-jap,en-mul,en-nl,en-ro,en-ru,en-sv,en-uk,en-vi,en-xh,en-zh,es-de,es-en,es-fr,es-it,es-ru,et-en,fi-de,fi-en,fr-de,fr-en,fr-es,fr-ro,fr-ru,gem-gem,gmw-gmw,hi-en,hu-en,id-en,it-en,it-es,it-fr,ja-en,jap-en,ko-en,mul-en,nl-en,nl-fr,no-de,pl-en,ro-fr,ru-en,ru-es,ru-fr,ru-uk,sv-en,tc-big-tr-en,th-en,tr-en,uk-en,uk-ru,vi-en,xh-en,zh-en'.split(',')
);

let _tf = null;
async function tf() {
  if (!_tf) _tf = await import(/* @vite-ignore */ `${LIBS.transformers}/dist/transformers.js`);
  return _tf;
}

// ---------------------------------------------------------------
// Text helpers (pure — unit tested)
// ---------------------------------------------------------------
export function splitSentences(text, maxLen = 160) {
  const raw = (text || '').replace(/\s+/g, ' ').trim();
  if (!raw) return [];
  const parts = raw.split(/(?<=[.!?۔؟।…])\s+/).filter(Boolean);
  const out = [];
  for (const p of parts) {
    if (p.length <= maxLen) { out.push(p); continue; }
    let cur = '';
    for (const w of p.split(' ')) {
      if (cur && (cur + ' ' + w).length > maxLen) { out.push(cur); cur = w; }
      else cur = cur ? cur + ' ' + w : w;
    }
    if (cur) out.push(cur);
  }
  return out.filter(Boolean);
}

export function encodeWav(samples, sampleRate) {
  const n = samples.length;
  const buffer = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buffer);
  const wstr = (off, s) => { for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); };
  wstr(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); wstr(8, 'WAVE'); wstr(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  wstr(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const s = Math.max(-1, Math.min(1, samples[i] || 0));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

// ---------------------------------------------------------------
// Translation
// ---------------------------------------------------------------
const _marianCache = new Map();
const _m2mPromiseHolder = { p: null };

function marianPair(src, tgt) {
  const variants = (c) => (c === 'ja' ? ['ja', 'jap'] : [c]);
  for (const a of variants(src)) for (const b of variants(tgt)) {
    if (MARIAN_PAIRS.has(`${a}-${b}`)) return `Xenova/opus-mt-${a}-${b}`;
  }
  return null;
}

async function getMarian(modelId, onProgress) {
  if (!_marianCache.has(modelId)) {
    const { pipeline } = await tf();
    _marianCache.set(modelId, pipeline('translation', modelId, {
      device: 'wasm', progress_callback: onProgress,
    }));
  }
  return _marianCache.get(modelId);
}

async function marianTranslate(modelId, text, onProgress) {
  const tr = await getMarian(modelId, onProgress);
  const out = await tr(text);
  return (out && out[0] && out[0].translation_text) || text;
}

async function getM2M(onProgress) {
  if (!_m2mPromiseHolder.p) {
    const { pipeline } = await tf();
    _m2mPromiseHolder.p = pipeline('translation', 'Xenova/m2m100_418M', {
      device: 'wasm', dtype: 'q8', progress_callback: onProgress,
    });
  }
  return _m2mPromiseHolder.p;
}

// Translate `text` from srcCode language to tgtCode language.
// src/tgt are app language codes (roman-ur -> ur internally).
export async function translateText(text, srcCode, tgtCode, onProgress = () => {}) {
  const src = baseLangCode(srcCode);
  const tgt = baseLangCode(tgtCode);
  if (src === tgt || !text || !text.trim()) return text;
  const chunks = splitSentences(text, 170);
  if (!chunks.length) return text;

  const direct = marianPair(src, tgt);
  const hops = (!direct && src !== 'en' && tgt !== 'en')
    ? [marianPair(src, 'en'), marianPair('en', tgt)]
    : null;

  const outs = [];
  if (direct || (hops && hops[0] && hops[1])) {
    for (let i = 0; i < chunks.length; i++) {
      let t = chunks[i];
      if (hops && !direct) t = await marianTranslate(hops[0], t, onProgress);
      t = await marianTranslate(direct || hops[1], t, onProgress);
      outs.push(t);
      onProgress({ status: 'chunk', fraction: (i + 1) / chunks.length });
    }
    return outs.join(' ');
  }

  // Fallback: one multilingual model for every other pair.
  const tr = await getM2M(onProgress);
  for (let i = 0; i < chunks.length; i++) {
    const out = await tr(chunks[i], { src_lang: src, tgt_lang: tgt });
    outs.push((out && out[0] && out[0].translation_text) || chunks[i]);
    onProgress({ status: 'chunk', fraction: (i + 1) / chunks.length });
  }
  return outs.join(' ');
}

// ---------------------------------------------------------------
// Text-to-speech voices
// ---------------------------------------------------------------
function voiceEntry(code) {
  const e = getLang(code);
  if (e.code === 'roman-ur') return getLang('ur');
  if (e.code === 'roman-hi') return getLang('hi');
  return e;
}

export function dubAvailability(code) {
  const e = voiceEntry(code);
  if (e.mms === 'urd-local' || e.code === 'ur') return { ok: true, engine: 'Bundled Urdu voice (offline)' };
  if (e.mms) return { ok: true, engine: 'MMS voice' };
  if (e.kokoro) return { ok: true, engine: 'Kokoro voice' };
  return { ok: false, engine: null };
}

const _ttsCache = new Map();

async function loadTTS(code, onProgress) {
  const e = voiceEntry(code);
  const key = e.code;
  if (_ttsCache.has(key)) return _ttsCache.get(key);
  const { pipeline, env } = await tf();

  let promise;
  if (e.mms === 'urd-local' || e.code === 'ur') {
    // Bundled same-origin model: point transformers.js at our
    // /assets/models/ folder only for this load, then restore —
    // every other model keeps downloading from Hugging Face.
    const prevRemote = env.remotePath;
    env.remotePath = new URL('../models/', import.meta.url).href;
    promise = pipeline('text-to-speech', 'mms-tts-urd', {
      device: 'wasm', dtype: 'q8', progress_callback: onProgress,
    }).finally(() => { env.remotePath = prevRemote; });
  } else if (e.mms) {
    promise = pipeline('text-to-speech', `Xenova/mms-tts-${e.mms}`, {
      device: 'wasm', progress_callback: onProgress,
    });
  } else if (e.kokoro) {
    promise = pipeline('text-to-speech', 'onnx-community/Kokoro-82M-v1.0-ONNX', {
      device: 'wasm', dtype: 'q8f16', progress_callback: onProgress,
    });
  } else {
    throw new Error(`No on-device dubbing voice for ${e.label} yet — original audio will be kept.`);
  }
  _ttsCache.set(key, promise);
  return promise;
}

// Synthesize the full dubbed track for `text` in `targetCode`.
// Returns { blob, url, sampleRate, duration }.
export async function synthesizeDub(text, targetCode, onProgress = () => {}) {
  const entry = voiceEntry(targetCode);
  const tts = await loadTTS(targetCode, onProgress);
  const chunks = splitSentences(text, 120);
  if (!chunks.length) throw new Error('No text to dub — caption text is empty.');
  const useKokoro = !entry.mms && !!entry.kokoro;
  const parts = [];
  let sr = null;
  for (let i = 0; i < chunks.length; i++) {
    const out = useKokoro
      ? await tts(chunks[i], { voice: entry.kokoro.voice, language: entry.kokoro.lang })
      : await tts(chunks[i]);
    const audio = out.audio;
    const rate = out.sampling_rate;
    if (sr === null) sr = rate;
    else if (rate !== sr) throw new Error('Voice sample-rate mismatch.');
    parts.push(audio);
    if (i < chunks.length - 1) parts.push(new Float32Array(Math.round(sr * 0.12))); // 120ms pause
    onProgress({ status: 'chunk', fraction: (i + 1) / chunks.length });
  }
  const total = parts.reduce((a, p) => a + p.length, 0);
  const mix = new Float32Array(total);
  let off = 0;
  for (const p of parts) { mix.set(p, off); off += p.length; }
  const blob = encodeWav(mix, sr);
  return { blob, url: URL.createObjectURL(blob), sampleRate: sr, duration: total / sr };
}
