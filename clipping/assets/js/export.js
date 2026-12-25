// =============================================================
// RYAR Clipping — Export pipeline (ffmpeg.wasm, client-side)
// Trim -> auto-reframe (9:16) -> animated captions -> optional
// B-roll background -> logo -> music -> HD mp4. No server.
//
// ffmpeg.wasm is loaded only when the first render or preview proxy
// is needed. All ffmpeg work runs through one queue (one job at a
// time). abortExport() terminates a running job for Cancel.
// buildExportPlan() is pure, so the same filter graph can be tested
// against the real wasm core in Node.
// =============================================================
import { LIBS, OUTPUT, CAPTION_FONTS } from './config.js';
import { buildASS } from './captions.js';

let _ffmpeg = null;
let _util = null;
let _inputKey = null;          // which source file is already in the ffmpeg FS
let _fontsReady = false;
let _hooks = {};               // latest hooks; listeners are bound once
let _chain = Promise.resolve();

function enqueue(fn) {
  const p = _chain.then(fn);
  _chain = p.catch(() => {});
  return p;
}

async function getUtil() {
  if (_util) return _util;
  _util = await import(/* @vite-ignore */ LIBS.ffmpegUtil);
  return _util;
}

async function getFFmpeg() {
  if (_ffmpeg) return _ffmpeg;
  const { FFmpeg } = await import(/* @vite-ignore */ LIBS.ffmpeg);
  const ffmpeg = new FFmpeg();
  ffmpeg.on('log', ({ message }) => { if (_hooks.onLog) _hooks.onLog(message); });
  ffmpeg.on('progress', ({ progress }) => { if (_hooks.onProgress) _hooks.onProgress(progress); });
  const { toBlobURL } = await getUtil();
  await ffmpeg.load({
    coreURL: await toBlobURL(LIBS.ffmpegCore, 'text/javascript'),
    wasmURL: await toBlobURL(LIBS.ffmpegWasm, 'application/wasm'),
  });
  _ffmpeg = ffmpeg;
  _inputKey = null;
  _fontsReady = false;
  return ffmpeg;
}

// Stop a running render/proxy job right away. The next job reloads ffmpeg.
export function abortExport() {
  if (_ffmpeg) { try { _ffmpeg.terminate(); } catch (_) { /* already stopped */ } }
  _ffmpeg = null;
  _inputKey = null;
  _fontsReady = false;
  _chain = Promise.resolve();
}

// Build the ffmpeg command for one clip. Pure: no DOM, no I/O.
// opts.words are ABSOLUTE source times; they are shifted to clip time here.
export function buildExportPlan(opts) {
  const { start, end, words = [], templateId, srcH = 1080,
    brollIsImage, hasBroll = false, hasLogo = false, hasMusic = false } = opts;
  const W = OUTPUT.width, H = OUTPUT.height;
  const clipDur = Math.max(1, end - start);
  const crop = opts.cropFilter || `crop=${Math.round(srcH * 9 / 16)}:${srcH}:(iw-ow)/2:0`;

  // ASS timings are relative to the clip start (input seeking resets to 0).
  const relWords = words
    .filter(w => (w.end || 0) > start && (w.start || 0) < end)
    .map(w => ({
      word: w.word,
      start: Math.max(0, (w.start || 0) - start),
      end: Math.max(0.05, Math.min(clipDur, (w.end || 0) - start)),
    }));
  const ass = buildASS({ words: relWords }, templateId);
  const hasCaptions = relWords.length > 0;

  // inputs in a fixed order: 0 = source video (seeked), then optional
  const inputs = ['-ss', String(start), '-i', 'in.mp4'];
  let fi = 1;
  let brollI = -1, logoI = -1, musicI = -1;
  const files = [];
  if (hasBroll && brollIsImage) {
    inputs.push('-loop', '1', '-i', 'broll.png'); brollI = fi++; files.push('broll.png');
  } else if (hasBroll) {
    inputs.push('-stream_loop', '-1', '-i', 'broll.mp4'); brollI = fi++; files.push('broll.mp4');
  }
  if (hasLogo) { inputs.push('-i', 'logo.png'); logoI = fi++; files.push('logo.png'); }
  if (hasMusic) { inputs.push('-stream_loop', '-1', '-i', 'music.mp3'); musicI = fi++; files.push('music.mp3'); }

  const subs = hasCaptions ? `,subtitles=cap.ass:fontsdir=/fonts` : '';
  const segs = [];

  // ---- video graph ----
  if (hasBroll) {
    segs.push(`[0:v]${crop},scale=${W}:${H},setsar=1,format=yuv420p[fg]`);
    segs.push(`[${brollI}:v]scale=${W}:${H},boxblur=30,format=yuv420p[bg]`);
    segs.push(`[bg][fg]overlay=(W-w)/2:(H-h)/2,format=yuv420p${subs}[vc]`);
  } else {
    segs.push(`[0:v]${crop},scale=${W}:${H},setsar=1,format=yuv420p${subs}[vc]`);
  }
  if (hasLogo) {
    segs.push(`[${logoI}:v]scale=180:-1[lg]`);
    segs.push(`[vc][lg]overlay=W-w-24:24,format=yuv420p[vout]`);
  } else {
    segs.push(`[vc]format=yuv420p[vout]`);
  }

  // ---- audio graph ----
  // Source voice is kept; optional music is mixed underneath at 30 %.
  let amap = '0:a';
  if (hasMusic) {
    segs.push(`[0:a]volume=1[a0]`);
    segs.push(`[${musicI}:a]volume=0.3[a1]`);
    segs.push(`[a0][a1]amix=inputs=2:duration=first:dropout_transition=0,afade=t=out:st=${Math.max(0, clipDur - 1)}:d=1[aout]`);
    amap = '[aout]';
  }

  return {
    clipDur,
    ass,
    hasCaptions,
    files,
    args: [
      ...inputs,
      '-filter_complex', segs.join(';'),
      '-t', String(clipDur),
      '-map', '[vout]',
      '-map', amap,
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '128k',
      '-movflags', '+faststart',
      'out.mp4',
    ],
  };
}

// Caption fonts are fetched once, the first time a captioned clip renders.
let _fontBytes = null;
async function loadFontBytes() {
  if (_fontBytes) return _fontBytes;
  _fontBytes = await Promise.all(CAPTION_FONTS.map(async (f) => {
    const res = await fetch(new URL(`../fonts/${f.file}`, import.meta.url));
    if (!res.ok) throw new Error(`Caption font missing: ${f.file}`);
    return new Uint8Array(await res.arrayBuffer());
  }));
  return _fontBytes;
}

async function writeSource(ffmpeg, videoBlobUrl) {
  if (_inputKey === videoBlobUrl) return;
  const { fetchFile } = await getUtil();
  await ffmpeg.writeFile('in.mp4', await fetchFile(videoBlobUrl));
  _inputKey = videoBlobUrl;
}

// Low-res scrubbing proxy (360p, 12 fps, no audio). Same timeline as the
// source, so trim times and caption times match the original file.
export function makeProxy(videoBlobUrl, hooks = {}) {
  return enqueue(async () => {
    _hooks = hooks;
    const ffmpeg = await getFFmpeg();
    await writeSource(ffmpeg, videoBlobUrl);
    try { await ffmpeg.deleteFile('proxy.mp4'); } catch (_) { /* first run */ }
    const code = await ffmpeg.exec([
      '-i', 'in.mp4', '-vf', 'scale=-2:360,fps=12', '-an',
      '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '32', '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart', 'proxy.mp4',
    ]);
    if (code !== 0) throw new Error(`Preview proxy failed (code ${code})`);
    const data = await ffmpeg.readFile('proxy.mp4');
    try { await ffmpeg.deleteFile('proxy.mp4'); } catch (_) { /* ignore */ }
    return URL.createObjectURL(new Blob([data.slice ? data.slice() : data], { type: 'video/mp4' }));
  });
}

// opts: { videoBlobUrl, start, end, words, templateId, cropFilter, srcH,
//         brollSrc, brollIsImage, logoBlobUrl, musicBlobUrl }
export function exportClip(opts, hooks = {}) {
  return enqueue(async () => {
    _hooks = hooks;
    const ffmpeg = await getFFmpeg();
    const { fetchFile } = await getUtil();
    const { videoBlobUrl, brollSrc, logoBlobUrl, musicBlobUrl } = opts;

    await writeSource(ffmpeg, videoBlobUrl);
    if (brollSrc) await ffmpeg.writeFile(opts.brollIsImage ? 'broll.png' : 'broll.mp4', await fetchFile(brollSrc));
    if (logoBlobUrl) await ffmpeg.writeFile('logo.png', await fetchFile(logoBlobUrl));
    if (musicBlobUrl) await ffmpeg.writeFile('music.mp3', await fetchFile(musicBlobUrl));

    const plan = buildExportPlan({
      ...opts,
      hasBroll: !!brollSrc, hasLogo: !!logoBlobUrl, hasMusic: !!musicBlobUrl,
    });
    await ffmpeg.writeFile('cap.ass', new TextEncoder().encode(plan.ass));
    if (plan.hasCaptions && !_fontsReady) {
      const bytes = await loadFontBytes();
      await ffmpeg.createDir('/fonts');
      for (let i = 0; i < CAPTION_FONTS.length; i++) {
        await ffmpeg.writeFile(`/fonts/${CAPTION_FONTS[i].file}`, bytes[i]);
      }
      _fontsReady = true;
    }

    try { await ffmpeg.deleteFile('out.mp4'); } catch (_) { /* first run */ }
    const code = await ffmpeg.exec(plan.args);
    if (code !== 0) throw new Error(`Render failed (code ${code})`);
    const data = await ffmpeg.readFile('out.mp4');
    const out = URL.createObjectURL(new Blob([data.slice ? data.slice() : data], { type: 'video/mp4' }));
    try { await ffmpeg.deleteFile('out.mp4'); } catch (_) { /* ignore */ }
    return out;
  });
}
