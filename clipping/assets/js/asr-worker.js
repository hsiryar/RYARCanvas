// =============================================================
// RYAR Clipping — speech-to-text worker (module Web Worker)
// Loads Whisper through Transformers.js and transcribes audio here,
// so the page's main thread stays free (no "Page Unresponsive").
// Only started when the user presses Analyse.
// =============================================================

let pipe = null;

function post(msg) { self.postMessage(msg); }

self.onmessage = async (e) => {
  const msg = e.data || {};
  try {
    if (msg.type === 'load') {
      const { pipeline, env } = await import(msg.transformersUrl);
      env.allowLocalModels = false;
      env.useBrowserCache = true;
      let device = 'wasm';
      try {
        // navigator.gpu alone is not enough: confirm an adapter exists
        if (self.navigator && self.navigator.gpu && await self.navigator.gpu.requestAdapter()) device = 'webgpu';
      } catch (_) { /* stay on WASM */ }
      const make = (dev) => pipeline('automatic-speech-recognition', msg.model, {
        device: dev,
        dtype: dev === 'webgpu' ? 'fp32' : 'q8',
        progress_callback: (p) => post({ type: 'progress', id: msg.id, p }),
      });
      try {
        pipe = await make(device);
      } catch (err) {
        if (device !== 'webgpu') throw err;
        pipe = await make('wasm');
      }
      post({ type: 'loaded', id: msg.id });
    } else if (msg.type === 'transcribe') {
      if (!pipe) throw new Error('Speech model is not loaded yet');
      const audio = msg.audio;
      const opts = { task: 'transcribe', return_timestamps: 'word', chunk_length_s: 30, stride_length_s: 5 };
      let out;
      try {
        out = await pipe(audio, msg.whisperLang ? { ...opts, language: msg.whisperLang } : opts);
      } catch (err) {
        // language hint rejected by the model -> let Whisper detect it
        out = await pipe(audio, opts);
      }
      post({
        type: 'result',
        id: msg.id,
        out: {
          text: out.text || '',
          chunks: (out.chunks || []).map(c => ({ text: c.text, timestamp: c.timestamp, timestamps: c.timestamps })),
        },
      });
    } else {
      throw new Error('Unknown worker message: ' + msg.type);
    }
  } catch (err) {
    post({ type: 'error', id: msg.id, message: String((err && err.message) || err) });
  }
};
