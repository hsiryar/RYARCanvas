// =============================================================
// RYAR Clipping — Export pipeline (ffmpeg.wasm, client-side)
// Trim -> auto-reframe (9:16) -> burn captions -> optional B-roll
// background -> watermark/logo -> music -> HD mp4. No server.
//
// NOTE: the default @ffmpeg/core build includes libass, so the
// `subtitles=cap.ass` filter works for burning captions.
// =============================================================
import { LIBS, OUTPUT } from './config.js';
import { buildASS } from './captions.js';

let _ffmpeg = null;
let _util = null;

async function getUtil() {
  if (_util) return _util;
  _util = await import(/* @vite-ignore */ LIBS.ffmpegUtil);
  return _util;
}

export async function loadFFmpeg(onLog, onProgress) {
  if (_ffmpeg) return _ffmpeg;
  const { FFmpeg } = await import(/* @vite-ignore */ LIBS.ffmpeg);
  const ffmpeg = new FFmpeg();
  if (onLog) ffmpeg.on('log', ({ message }) => onLog(message));
  if (onProgress) ffmpeg.on('progress', ({ progress }) => onProgress(progress));
  const { toBlobURL } = await getUtil();
  await ffmpeg.load({
    coreURL: await toBlobURL(LIBS.ffmpegCore, 'text/javascript'),
    wasmURL: await toBlobURL(LIBS.ffmpegWasm, 'application/wasm'),
  });
  _ffmpeg = ffmpeg;
  return ffmpeg;
}

// opts: { videoBlobUrl, start, end, words, templateId, cropFilter,
//         brollSrc, brollIsImage, logoBlobUrl, musicBlobUrl }
export async function exportClip(opts, hooks = {}) {
  const ffmpeg = await loadFFmpeg(hooks.onLog, hooks.onProgress);
  const { videoBlobUrl, start, end, words, templateId, cropFilter, brollSrc, brollIsImage, logoBlobUrl, dubBlobUrl, musicBlobUrl } = opts;
  const { fetchFile } = await getUtil();
  const W = OUTPUT.width, H = OUTPUT.height;

  // ---- inputs ----
  await ffmpeg.writeFile('in.mp4', await fetchFile(videoBlobUrl));
  const inputs = ['-i', 'in.mp4'];
  let fi = 1;
  const hasBroll = !!brollSrc, hasLogo = !!logoBlobUrl, hasMusic = !!musicBlobUrl, hasDub = !!dubBlobUrl;
  let brollI = -1, logoI = -1, musicI = -1, dubI = -1;
  if (hasBroll && brollIsImage) {
    // still-image B-roll scene (from SVG): loop it for the whole clip
    await ffmpeg.writeFile('broll.png', await fetchFile(brollSrc));
    inputs.push('-loop', '1', '-i', 'broll.png'); brollI = fi++;
  } else if (hasBroll) {
    await ffmpeg.writeFile('broll.mp4', await fetchFile(brollSrc));
    inputs.push('-stream_loop', '-1', '-i', 'broll.mp4'); brollI = fi++;
  }
  if (hasLogo)  { await ffmpeg.writeFile('logo.png', await fetchFile(logoBlobUrl)); inputs.push('-i', 'logo.png'); logoI = fi++; }
  if (hasMusic) { await ffmpeg.writeFile('music.mp3', await fetchFile(musicBlobUrl)); inputs.push('-i', 'music.mp3'); musicI = fi++; }
  if (hasDub) { await ffmpeg.writeFile('dub.wav', await fetchFile(dubBlobUrl)); inputs.push('-i', 'dub.wav'); dubI = fi++; }

  // ---- captions ----
  // ffmpeg output-seek (& -t) resets timestamps to the clip start, so
  // ASS timings must be RELATIVE to the clip start, not absolute.
  const relWords = (words || []).map(w => ({
    word: w.word,
    start: Math.max(0, (w.start || 0) - start),
    end: Math.max(0.01, (w.end || 0) - start),
  }));
  const ass = buildASS({ words: relWords }, templateId);
  await ffmpeg.writeFile('cap.ass', new TextEncoder().encode(ass));

  const crop = cropFilter || `crop=${Math.round(H * 9 / 16)}:${H}:(iw-ow)/2:0`;
  const segs = [];

  // ---- video graph ----
  if (hasBroll) {
    segs.push(`[0:v]${crop},scale=${W}:${H},setsar=1,format=yuv420p[fg]`);
    segs.push(`[${brollI}:v]scale=${W}:${H},boxblur=30,format=yuv420p[bg]`);
    segs.push(`[bg][fg]overlay=(W-w)/2:(H-h)/2,subtitles=cap.ass[vc]`);
  } else {
    segs.push(`[0:v]${crop},scale=${W}:${H},setsar=1,format=yuv420p,subtitles=cap.ass[vc]`);
  }
  if (hasLogo) {
    segs.push(`[${logoI}:v]scale=180:-1[lg]`);
    segs.push(`[vc][lg]overlay=W-w-24:24,format=yuv420p[vout]`);
  } else {
    segs.push(`[vc]format=yuv420p[vout]`);
  }

  // ---- audio graph ----
  // Dub (when present) REPLACES the original voice; it is padded /
  // trimmed to exactly the clip length. Music (optional) is mixed
  // underneath at low volume in both dub and non-dub modes.
  const clipDur = Math.max(1, end - start);
  let amap = '[0:a]';
  if (hasDub && hasMusic) {
    segs.push(`[${dubI}:a]apad,atrim=0:${clipDur},asetpts=PTS-STARTPTS[aDub]`);
    segs.push(`[${musicI}:a]volume=0.3,aloop=loop=-1:size=2e9[aMus]`);
    segs.push(`[aDub][aMus]amix=inputs=2:duration=first,afade=t=out:st=${Math.max(0, clipDur - 1)}:d=1[aout]`);
    amap = '[aout]';
  } else if (hasDub) {
    segs.push(`[${dubI}:a]apad,atrim=0:${clipDur},asetpts=PTS-STARTPTS[aout]`);
    amap = '[aout]';
  } else if (hasMusic) {
    segs.push(`[0:a]volume=1[a0]`);
    segs.push(`[${musicI}:a]volume=0.3,aloop=loop=-1:size=2e9[a1]`);
    segs.push(`[a0][a1]amix=inputs=2:duration=first,afade=t=out:st=${Math.max(0, (end - start) - 1)}:d=1[aout]`);
    amap = '[aout]';
  }

  const fg = segs.join(';');
  const args = [
    ...inputs,
    '-ss', String(start),
    '-filter_complex', fg,
    '-t', String(Math.max(1, end - start)),
    '-map', '[vout]',
    '-map', amap,
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '128k',
    '-movflags', '+faststart',
    'out.mp4',
  ];

  await ffmpeg.exec(args);
  const data = await ffmpeg.readFile('out.mp4');
  const bytes = data instanceof Uint8Array
    ? data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)
    : data;
  return URL.createObjectURL(new Blob([bytes], { type: 'video/mp4' }));
}
