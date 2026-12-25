// =============================================================
// RYAR Clipping — Auto-reframe (9:16)
// Detects the active speaker's face and keeps it centred while
// cropping a horizontal video to vertical. Uses MediaPipe Tasks
// Vision (face detection), fully in-browser.
// =============================================================
import { LIBS, OUTPUT } from './config.js';

let _detector = null;

export async function loadFaceDetector() {
  if (_detector) return _detector;
  const vision = await import(/* @vite-ignore */ `${LIBS.faceVision}/dist/vision_bundle.mjs`);
  const { FaceDetector, FilesetResolver } = vision;
  const fileset = await FilesetResolver.forVisionTasks(`${LIBS.faceVision}/wasm`);
  const make = (delegate) => FaceDetector.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: LIBS.faceModel, delegate },
    runningMode: 'VIDEO',
  });
  try {
    _detector = await make('GPU');
  } catch (e) {
    // GPU delegate unavailable on some devices/browsers -> CPU fallback
    _detector = await make('CPU');
  }
  return _detector;
}

// Sample face centres across [rangeStart, rangeEnd] of the video.
// Returns [{t, cx, cy}] where t is RELATIVE to rangeStart (so it can
// be used directly in ffmpeg expressions for the exported clip),
// and cx/cy are normalised [0..1] coordinates of the source frame.
export async function sampleFaces(videoSrc, sampleCount = 12, rangeStart = 0, rangeEnd = null) {
  return new Promise(async (resolve) => {
    const video = document.createElement('video');
    video.muted = true; video.src = videoSrc; video.crossOrigin = 'anonymous';
    video.preload = 'auto';
    const samples = [];
    let lastTs = 0;
    const onLoaded = async () => {
      try { await loadFaceDetector(); } catch (e) { resolve(samples); return; }
      const dur = video.duration || 0;
      const end = (rangeEnd === null || rangeEnd === undefined) ? dur : Math.min(rangeEnd, dur);
      const start = Math.max(0, Math.min(rangeStart, Math.max(0, end - 0.1)));
      for (let i = 0; i < sampleCount; i++) {
        const tAbs = start + (end - start) * (i / Math.max(1, sampleCount - 1));
        await seekTo(video, tAbs);
        // MediaPipe VIDEO mode needs strictly increasing timestamps
        lastTs = Math.max(lastTs + 1, performance.now());
        const center = detectCenter(video, lastTs);
        if (center) samples.push({ t: tAbs - start, ...center });
      }
      resolve(samples);
    };
    video.addEventListener('loadedmetadata', onLoaded, { once: true });
    video.addEventListener('error', () => resolve(samples), { once: true });
    video.load();
  });
}

function seekTo(video, t) {
  return new Promise((res) => {
    let done = false;
    const finish = () => { if (!done) { done = true; video.removeEventListener('seeked', onSeek); res(); } };
    const onSeek = () => finish();
    video.addEventListener('seeked', onSeek);
    // safety timeout: some browsers never fire 'seeked' for the same time
    setTimeout(finish, 1500);
    try { video.currentTime = t; } catch (_) { finish(); }
  });
}

function detectCenter(video, ts) {
  if (!_detector) return null;
  try {
    const res = _detector.detectForVideo(video, ts);
    if (res.detections && res.detections.length) {
      const b = res.detections[0].boundingBox;
      // MediaPipe boundingBox values are in IMAGE PIXELS -> normalise
      const vw = video.videoWidth || 1, vh = video.videoHeight || 1;
      return {
        cx: (b.originX + b.width / 2) / vw,
        cy: (b.originY + b.height / 2) / vh,
        hasFace: true,
      };
    }
  } catch (_) {}
  return null;
}

// Build an ffmpeg crop expression that tracks the face centre.
// Sample times (s.t) must be relative to the exported clip start.
export function buildCropFilter(samples, srcW, srcH) {
  const outW = OUTPUT.width, outH = OUTPUT.height;
  let cropW = Math.round((srcH * outW) / outH); // portrait window width
  cropW = Math.min(cropW, srcW);
  if (cropW % 2) cropW -= 1; // even dimensions keep encoders happy
  cropW = Math.max(2, cropW);
  if (!samples.length || !samples.some(s => s.hasFace)) {
    const x = Math.max(0, Math.round((srcW - cropW) / 2));
    return `crop=${cropW}:${srcH}:${x}:0`;
  }
  const pts = samples
    .filter(s => s.hasFace)
    .map(s => ({ t: s.t, x: clampX(s.cx, srcW, cropW) }))
    .sort((a, b) => a.t - b.t);
  // Piecewise-constant expression: if(lt(t,t1),x0, if(lt(t,t2),x1, ... xN))
  let expr = `${pts[pts.length - 1].x}`;
  for (let i = pts.length - 2; i >= 0; i--) {
    expr = `if(lt(t,${pts[i + 1].t.toFixed(2)}),${pts[i].x},${expr})`;
  }
  return `crop=${cropW}:${srcH}:${expr}:0`;
}

function clampX(cx, srcW, cropWc) {
  const px = cx * srcW;
  return Math.round(Math.max(0, Math.min(srcW - cropWc, px - cropWc / 2)));
}
