// =============================================================
// RYAR Clipping — Central configuration
// All free / open-source. No API keys, no backend.
// =============================================================

// ---- External libraries (loaded lazily from free CDNs) ----
export const LIBS = {
  // Transformers.js (Whisper speech-to-text, runs in-browser)
  transformers: 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.2',
  // ffmpeg.wasm (single-thread, no COOP/COEP headers needed -> keeps ads working)
  ffmpeg: 'https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.15/dist/esm/index.js',
  ffmpegUtil: 'https://cdn.jsdelivr.net/npm/@ffmpeg/util@0.12.1/dist/esm/index.js',
  ffmpegCore: 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/umd/ffmpeg-core.js',
  ffmpegWasm: 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/umd/ffmpeg-core.wasm',
  // MediaPipe Tasks Vision (face detection for auto-reframe)
  faceVision: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18',
  faceModel: 'https://storage.googleapis.com/mediapipe-models/face_detection/blaze_face_short_range/float16/latest/blaze_face_short_range.tflite',
};

// Whisper model — multilingual tiny (supports English, Urdu, Hindi...).
export const ASR_MODEL = 'Xenova/whisper-tiny';

// Limits that keep the browser responsive and inside WebAssembly memory.
// Checked before any heavy work starts (upload / URL load).
export const LIMITS = {
  maxFileBytes: 800 * 1024 * 1024,   // 800 MB upload
  maxDurationSec: 60 * 60,           // 60 minutes of source video
  minDurationSec: 20,                // need at least one 15s clip
  maxBatchClips: 12,                 // suggested clips per video
};

// Bundled free font (DejaVu, see assets/fonts/LICENSE-DejaVu.txt).
// Exported captions are rendered with libass, which has no system fonts
// in the browser build, so the font must be supplied explicitly.
export const CAPTION_FONTS = [
  { file: 'DejaVuSans.ttf', family: 'DejaVu Sans' },
  { file: 'DejaVuSans-Bold.ttf', family: 'DejaVu Sans' },
  { file: 'DejaVuSansMono.ttf', family: 'DejaVu Sans Mono' },
];

// Default output is vertical 9:16 (Reels / Shorts / TikTok)
export const OUTPUT = { width: 1080, height: 1920, fps: 30 };

// Ideal short-clip length window (seconds)
export const CLIP = { minSec: 15, idealSec: 35, maxSec: 60 };

// -------------------------------------------------------------
// AD CONFIG — Always-on, no toggle. Every visitor sees these.
// atOptions banners are rendered in isolated iframes (see ads.js).
// -------------------------------------------------------------
export const AD_CONFIG = {
  // Banners that use the global `atOptions` object -> MUST be isolated.
  atOptionsBanners: [
    { id: '32158139', key: '6b997e4bf996b1237973d98dee2d6d61', w: 320, h: 50,  host: 'bicea.org/22', slot: 'top-mobile' },
    { id: '32158140', key: '25e7c078d0fc4282500d2a5110caae32', w: 728, h: 90,  host: 'bicea.org/22', slot: 'top-desktop' },
    { id: '32158141', key: 'd11254917ad2a51dbf2c932e661f9484', w: 160, h: 600, host: 'bicea.org/22', slot: 'sidebar-tall' },
    { id: '32158137', key: 'd0c3a6040bca13c25fab1bd9e977b3fc', w: 468, h: 60,  host: 'bicea.org/22', slot: 'top-tablet' },
    { id: '32158138', key: '3844781a942d5d37ba42cade23b523d5', w: 160, h: 300, host: 'bicea.org/22', slot: 'sidebar-box' },
    { id: '32158142', key: '05e68d571b6cce5091be2fea04188cd8', w: 300, h: 250, host: 'bicea.org/22', slot: 'incontent' },
  ],
  nativeBanner: { id: '32158136', key: 'ef077883c68704acce27f91ac780ef95', host: 'bicea.org/21' },
  socialBar:   { id: '32158135', src: 'https://bicea.org/14/1d481e65ada539638a70bd66578b04dd' },
  popunder:    { id: '32158134', src: 'https://afders.org/1/fe15502fb6e9a65db86c96c3f7f93c67' },
  smartlink:   { id: '32158143', url: 'https://arwf.org/4/9e0df12829448ca5a185956b27bb1d21' },
};

// Slot -> which banner shows at that DOM placement (responsive).
// (Used by ads.js to decide visibility per breakpoint.)
export const AD_SLOTS = {
  'top-desktop':  { show: 'min-width:1024px' },
  'top-tablet':   { show: '(min-width:768px) and (max-width:1023px)' },
  'top-mobile':   { show: 'max-width:767px' },
  'sidebar-tall': { show: 'min-width:1024px' },
  'sidebar-box':  { show: 'min-width:1024px' },
  'incontent':    { show: 'all' },
};
