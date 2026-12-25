// =============================================================
// RYAR Clipping — Main application controller
// Fully client-side. No backend, no API, zero cost.
//
// Heavy work never runs on the page's main thread for long:
// - speech-to-text runs in a Web Worker (asr-worker.js)
// - audio downmix is chunked; frame sampling is throttled
// - ffmpeg.wasm (render + preview proxy) loads only when needed
// - Cancel / new upload aborts the running job
// =============================================================
import { initAds, withSmartlink } from './ads.js';
import { LIMITS } from './config.js';
import { extractAudio, transcribe, cancelTranscription, buildMetadata } from './analysis.js';
import { sampleFaces, buildCropFilter, loadFaceDetector } from './reframe.js';
import { mountCaptionPreview, TEMPLATES, escapeHtml, normalizeWords } from './captions.js';
import { allBrollOptions, sceneToDataUri, loadBrollManifest } from './broll.js';
import { LANGUAGES } from './i18n.js';
import { exportClip, makeProxy, abortExport } from './export.js';
import { suggestClips, suggestionLabel, LENGTHS } from './suggest.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

const PROXY_MIN_BYTES = 60 * 1024 * 1024;   // only big files get a scrub proxy

const state = {
  file: null, blobUrl: null, proxyUrl: null, duration: 0, srcW: 0, srcH: 0,
  transcript: null, suggestions: [], lengths: [...LENGTHS], checked: new Set(),
  activeId: null, captionDirty: false, preview: null,
  templateId: 'bold-highlight', lang: 'en',
  brollSrc: null, brollIsScene: false, brollIsImage: false, logoBlob: null, handle: '', musicBlob: null,
  batchUrls: [], job: null, proxyToken: 0, proxyBusy: false,
};

// Exposed for debugging/tests (everything is client-side; no secrets here).
window.__ryarState = state;

// ---------------------------------------------------------------
// Boot
// ---------------------------------------------------------------
window.addEventListener('DOMContentLoaded', () => {
  // Show Step 1 FIRST, so a failure in any later setup step can never leave
  // every step hidden (that is what happens with a mixed old/new cache).
  showStep('input');
  try { initAds(); } catch (err) { console.error('ads init failed', err); }
  buildTemplateGrid();
  buildLangSelect();
  buildBrollSelect();
  wireEvents();
  selectTemplate(state.templateId);
});

function showStep(name, opts = {}) {
  $$('.step').forEach(s => s.classList.remove('active'));
  const target = document.getElementById('step-' + name);
  if (!target) return;
  target.classList.add('active');
  $$('.step-nav button').forEach(b => b.classList.toggle('active', b.dataset.step === name));
  // Clicks from the step nav scroll to the tool itself, not to the page top.
  const anchor = opts.scroll ? document.getElementById('tool') : null;
  if (anchor && anchor.scrollIntoView) anchor.scrollIntoView({ behavior: 'smooth', block: 'start' });
  else window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Step nav (1 · Upload / 2 · Smart Clips / 3 · Captions / 4 · Edit & Export).
// A later step opens only once the step before it has produced its result.
function wireStepNav() {
  $$('.step-nav button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const name = btn.dataset.step;
      if (name === 'input') return showStep('input', { scroll: true });
      if (name === 'analyze') {
        if (!state.blobUrl) return setStatus('Upload a video first (Step 1).', true);
        return showStep('analyze', { scroll: true });
      }
      if (!state.suggestions.length && !state.transcript) {
        return setStatus('Analyse the video first (Step 2).', true);
      }
      if (name === 'template') return showStep('template', { scroll: true });
      if (name === 'editor') { showStep('editor', { scroll: true }); loadEditor(); }
    });
  });
}

// ---------------------------------------------------------------
// Input
// ---------------------------------------------------------------
function wireEvents() {
  $('#file-input').addEventListener('change', (e) => { if (e.target.files[0]) loadFile(e.target.files[0]); });
  $('#drop-zone').addEventListener('dragover', (e) => { e.preventDefault(); $('#drop-zone').classList.add('drag'); });
  $('#drop-zone').addEventListener('dragleave', () => $('#drop-zone').classList.remove('drag'));
  $('#drop-zone').addEventListener('drop', (e) => {
    e.preventDefault(); $('#drop-zone').classList.remove('drag');
    if (e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]);
  });
  $('#direct-url-btn').addEventListener('click', loadDirectUrl);
  $('#manual-toggle').addEventListener('click', enableManualTranscript);
  $('#analyze-btn').addEventListener('click', analyze);
  $('#cancel-btn').addEventListener('click', cancelJob);
  $$('.len-btn').forEach(b => b.addEventListener('click', () => toggleLength(+b.dataset.len, b)));
  $('#toggle-all').addEventListener('click', toggleAllChecks);
  $('#batch-btn').addEventListener('click', generateAll);
  $('#to-template').addEventListener('click', () => showStep('template'));
  $('#to-editor').addEventListener('click', () => { showStep('editor'); loadEditor(); });
  $$('.tpl-btn').forEach(b => b.addEventListener('click', () => selectTemplate(b.dataset.id)));
  $('#clip-picker').addEventListener('change', (e) => { state.activeId = e.target.value; loadEditor(); });
  $('#trim-start').addEventListener('input', onTrimInput);
  $('#trim-end').addEventListener('input', onTrimInput);
  $('#caption-edit').addEventListener('input', () => { state.captionDirty = true; refreshPreview(); });
  $('#lang-select').addEventListener('change', (e) => { state.lang = e.target.value; });
  $('#broll-select').addEventListener('change', onBrollChange);
  $('#logo-input').addEventListener('change', (e) => { state.logoBlob = e.target.files[0] ? URL.createObjectURL(e.target.files[0]) : null; });
  $('#music-input').addEventListener('change', (e) => { state.musicBlob = e.target.files[0] ? URL.createObjectURL(e.target.files[0]) : null; });
  $('#handle-input').addEventListener('input', (e) => { state.handle = e.target.value; });
  $('#export-btn').addEventListener('click', doExport);
  $('#editor-video').addEventListener('play', startPreviewLoop);
  $('#editor-video').addEventListener('seeked', () => refreshPreview());
  $('#editor-video').addEventListener('timeupdate', () => { if ($('#editor-video').paused) refreshPreview(); });
  wireStepNav();
  $('#back-input').addEventListener('click', () => showStep('input'));
  $('#back-analyze').addEventListener('click', () => showStep('analyze'));
  $('#back-template').addEventListener('click', () => showStep('template'));
  $('#back-editor').addEventListener('click', () => showStep('editor'));
}

// Size and duration guards run before any heavy work starts.
function guardFile(sizeBytes, duration) {
  if (sizeBytes > LIMITS.maxFileBytes) {
    return `This file is over ${Math.round(LIMITS.maxFileBytes / 1048576)} MB. Please trim it and upload again.`;
  }
  if (duration > LIMITS.maxDurationSec) {
    return `This video is longer than ${Math.round(LIMITS.maxDurationSec / 60)} minutes. Please upload a shorter one.`;
  }
  if (duration < LIMITS.minDurationSec) {
    return `This video is shorter than ${LIMITS.minDurationSec} seconds. Clips need at least one 15s window.`;
  }
  return null;
}

function probeVideo(url, crossOrigin) {
  return new Promise((resolve, reject) => {
    const v = document.createElement('video');
    v.preload = 'metadata'; v.muted = true;
    if (crossOrigin) v.crossOrigin = 'anonymous';
    v.src = url;
    v.addEventListener('loadedmetadata', () => resolve({ duration: v.duration, w: v.videoWidth, h: v.videoHeight }));
    v.addEventListener('error', () => reject(new Error('read')));
  });
}

async function loadFile(file) {
  if (!/video\//.test(file.type)) { setStatus('Please choose a video file.', true); return; }
  resetForNewSource();
  const url = URL.createObjectURL(file);
  try {
    const m = await probeVideo(url);
    const err = guardFile(file.size, m.duration);
    if (err) { URL.revokeObjectURL(url); setStatus(err, true); return; }
    state.file = file;
    setSource(url, m, file.name);
  } catch (_) {
    URL.revokeObjectURL(url);
    setStatus('Could not read this video file.', true);
  }
}

// Load a direct .mp4/.webm URL (must allow CORS, otherwise the
// browser blocks reading it — file upload always works).
async function loadDirectUrl() {
  const url = $('#direct-url-input').value.trim();
  if (!url) return;
  if (!/^https:\/\//i.test(url) || !/\.(mp4|webm)(\?|#|$)/i.test(url)) {
    setStatus('Enter a direct https link to an .mp4 or .webm file.', true); return;
  }
  resetForNewSource();
  try {
    const m = await probeVideo(url, true);
    const err = guardFile(0, m.duration);
    if (err) { setStatus(err, true); return; }
    state.file = null;
    setSource(url, m, url);
  } catch (_) {
    setStatus('This URL blocks browser access (CORS). Please download it and upload the file instead.', true);
  }
}

function setSource(url, m, label) {
  state.blobUrl = url;
  state.duration = m.duration; state.srcW = m.w; state.srcH = m.h;
  $('#meta-info').textContent = `${Math.round(m.duration)}s · ${m.w}×${m.h} · ${label}`;
  $('#analyze-btn').disabled = false;
  setStatus('');
}

// A new upload stops any running job and clears everything derived from the old one.
function resetForNewSource() {
  cancelAll();
  if (state.blobUrl && state.blobUrl.startsWith('blob:')) URL.revokeObjectURL(state.blobUrl);
  if (state.proxyUrl) URL.revokeObjectURL(state.proxyUrl);
  revokeBatch();
  Object.assign(state, {
    proxyToken: (state.proxyToken || 0) + 1, proxyBusy: false,
    file: null, blobUrl: null, proxyUrl: null, duration: 0, srcW: 0, srcH: 0,
    transcript: null, suggestions: [], checked: new Set(), activeId: null,
    captionDirty: false, preview: null,
  });
  $('#clip-list').innerHTML = '';
  $('#batch-btn').disabled = true;
  $('#batch-results').hidden = true;
  $('#download-row').style.display = 'none';
  $('#manual-row').style.display = 'none';
  $('#analyze-btn').disabled = true;
  $('#analyze-progress').value = 0;
  $('#suggestion-text').textContent = '—';
}

// ---------------------------------------------------------------
// Job control: one long job at a time. Cancel or a new upload aborts it.
// ---------------------------------------------------------------
function beginJob(kind) {
  cancelAll();
  const job = { kind, cancelled: false };
  state.job = job;
  return job;
}

function cancelAll() {
  const job = state.job;
  if (job) job.cancelled = true;
  if (job && job.kind === 'analyze') cancelTranscription();
  if (job && (job.kind === 'export' || job.kind === 'batch')) abortExport();
  state.job = null;
}

function cancelJob() {
  if (!state.job) return;
  cancelAll();
  toggleBusy(false);
  setStatus('Cancelled.');
}

function assertLive(job) {
  if (job.cancelled) { const e = new Error('cancelled'); e.name = 'AbortError'; throw e; }
}

function fmtT(sec) {
  const s = Math.floor(sec || 0);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// ---------------------------------------------------------------
// Analyse: audio -> Web Worker Whisper -> word timings -> suggestions
// ---------------------------------------------------------------
async function analyze() {
  if (!state.blobUrl) return;
  const job = beginJob('analyze');
  toggleBusy(true, 'Reading audio…');
  try {
    const buf = state.file ? await state.file.arrayBuffer()
      : await (await fetch(state.blobUrl)).arrayBuffer();
    assertLive(job);
    const audio = await extractAudio(buf, state.duration);
    assertLive(job);
    setBusyText('Loading speech model (first run only)…');
    const onProg = (p) => {
      if (job.cancelled || p.status !== 'progress') return;
      const pct = Math.round((p.loaded / (p.total || 1)) * 100) || 0;
      $('#analyze-progress').value = pct;
      setBusyText(`Loading speech model… ${pct}%`);
    };
    const transcript = await transcribe(audio, state.lang, onProg);
    assertLive(job);
    finishAnalysis(transcript);
  } catch (err) {
    if (job.cancelled) return;
    console.error(err);
    setStatus('Auto-transcription failed. You can paste the transcript manually.', true);
    enableManualTranscript();
  } finally {
    if (state.job === job) state.job = null;
    toggleBusy(false);
  }
}

function enableManualTranscript() {
  const row = $('#manual-row');
  row.style.display = 'block';
  if (row.dataset.wired) return;
  row.dataset.wired = '1';
  $('#manual-transcript').addEventListener('input', () => {
    const text = $('#manual-transcript').value.trim();
    if (text.length < 5) return;
    const words = text.split(/\s+/).map((w, i, arr) => ({
      word: w, start: (i / arr.length) * state.duration, end: ((i + 1) / arr.length) * state.duration,
    }));
    finishAnalysis({ text, words, lang: state.lang, manual: true });
  });
}

function finishAnalysis(transcript) {
  state.transcript = transcript;
  runSuggestions();
  setStatus('');
  showStep('analyze', { scroll: true });
}

// Re-run candidate search for the current length toggles (no new ASR needed).
function runSuggestions() {
  const words = normalizeWords(state.transcript ? state.transcript.words : []);
  state.suggestions = suggestClips(words, state.duration, { lengths: state.lengths });
  state.checked = new Set(state.suggestions.map(c => c.id));
  state.activeId = state.suggestions[0] ? state.suggestions[0].id : null;
  const n = state.suggestions.length;
  $('#suggestion-text').textContent = n
    ? `Found ${n} suggested clip${n === 1 ? '' : 's'} at ${state.lengths.map(l => l + 's').join(', ')}. Untick any you don't want, then generate.`
    : 'No clear speech windows found for these lengths. Try other lengths, or paste the transcript manually.';
  renderClipList();
}

function toggleLength(len, btn) {
  const on = state.lengths.includes(len);
  if (on && state.lengths.length === 1) return setStatus('Keep at least one length on.', true);
  state.lengths = on ? state.lengths.filter(l => l !== len) : [...state.lengths, len].sort((a, b) => a - b);
  btn.classList.toggle('active', !on);
  btn.setAttribute('aria-pressed', String(!on));
  if (state.transcript) runSuggestions();
}

function renderClipList() {
  const el = $('#clip-list');
  if (!state.suggestions.length) { el.innerHTML = ''; updateBatchBtn(); return; }
  el.innerHTML = state.suggestions.map((c) => `
    <label class="clip-card">
      <input type="checkbox" class="clip-check" data-id="${c.id}" ${state.checked.has(c.id) ? 'checked' : ''} aria-label="Include ${escapeHtml(suggestionLabel(c))}">
      <div class="clip-score" title="Viral score">${c.score}<small>/100</small></div>
      <div class="clip-body">
        <div class="clip-meta">${escapeHtml(suggestionLabel(c))} · ${Math.round(c.duration)}s</div>
        <p>${escapeHtml(c.text.slice(0, 160))}${c.text.length > 160 ? '…' : ''}</p>
        <button type="button" class="btn btn-ghost btn-sm edit-clip" data-id="${c.id}">Fine-tune in editor</button>
      </div>
    </label>`).join('');
  el.querySelectorAll('.clip-check').forEach(cb => cb.addEventListener('change', () => {
    if (cb.checked) state.checked.add(cb.dataset.id); else state.checked.delete(cb.dataset.id);
    updateBatchBtn();
  }));
  el.querySelectorAll('.edit-clip').forEach(b => b.addEventListener('click', () => {
    state.activeId = b.dataset.id;
    showStep('editor', { scroll: true });
    loadEditor();
  }));
  updateBatchBtn();
}

function toggleAllChecks() {
  const all = state.checked.size < state.suggestions.length;
  state.checked = all ? new Set(state.suggestions.map(c => c.id)) : new Set();
  renderClipList();
}

function updateBatchBtn() {
  const n = state.checked.size;
  $('#batch-btn').disabled = n === 0;
  $('#batch-btn').textContent = n ? `⚡ Generate All Suggested Clips (${n})` : '⚡ Generate All Suggested Clips';
}

// ---------------------------------------------------------------
// Template
// ---------------------------------------------------------------
function buildTemplateGrid() {
  const grid = $('#template-grid');
  grid.innerHTML = TEMPLATES.map(t => `
    <button class="tpl-btn" data-id="${t.id}">
      <span class="tpl-swatch ${t.cls}">Aa</span>
      <span class="tpl-name">${t.name}</span>
    </button>`).join('');
}

function selectTemplate(id) {
  state.templateId = id;
  $$('.tpl-btn').forEach(b => b.classList.toggle('active', b.dataset.id === id));
  refreshPreview(true);
}

// ---------------------------------------------------------------
// Editor (trim, captions, live preview)
// ---------------------------------------------------------------
function activeClip() {
  return state.suggestions.find(c => c.id === state.activeId)
    || state.suggestions[0]
    || defaultClip();
}

// No suggestions (manual transcript): edit the first minute.
function defaultClip() {
  const end = Math.min(state.duration || 60, 60);
  return { id: 'manual', start: 0, end, lengthSec: Math.round(end), duration: end, score: 50, text: state.transcript ? state.transcript.text.slice(0, 500) : '', words: [] };
}

function loadEditor() {
  const clip = activeClip();
  if (!clip) return;
  const picker = $('#clip-picker');
  const list = state.suggestions.length ? state.suggestions : [clip];
  picker.innerHTML = list.map((c, i) =>
    `<option value="${c.id}">${escapeHtml(suggestionLabel(c))} · score ${c.score}/100</option>`).join('');
  picker.value = clip.id;
  state.captionDirty = false;

  const v = $('#editor-video');
  const src = state.proxyUrl || state.blobUrl;
  if (src && v.getAttribute('src') !== src) v.src = src;
  $('#trim-start').max = $('#trim-end').max = Math.max(1, Math.floor(state.duration));
  $('#trim-start').value = Math.floor(clip.start);
  $('#trim-end').value = Math.max(Math.floor(clip.start) + 1, Math.ceil(clip.end));
  $('#caption-edit').value = clipWords(clip).map(w => w.word.trim()).join(' ');
  $('#viral-score').textContent = (clip.score ?? 50) + '/100';
  updateTrimLabel();
  refreshPreview(true);
  maybeStartProxy();
}

function trimRange() {
  let s = +$('#trim-start').value, e = +$('#trim-end').value;
  if (e <= s) { e = s + 1; $('#trim-end').value = e; }
  return { start: s, end: e };
}

function updateTrimLabel() {
  const { start, end } = trimRange();
  $('#trim-label').textContent = `${start}s – ${end}s`;
}

function onTrimInput() {
  updateTrimLabel();
  // when the caption text is untouched, it follows the trimmed words
  if (!state.captionDirty) {
    const { start, end } = trimRange();
    $('#caption-edit').value = wordsInRange(start, end).map(w => w.word.trim()).join(' ');
  }
  const v = $('#editor-video');
  v.currentTime = trimRange().start;
  refreshPreview(true);
}

// Words from the transcript whose midpoint falls inside [start, end].
function wordsInRange(start, end) {
  const src = normalizeWords(state.transcript ? state.transcript.words : []);
  return src.filter(w => { const m = (w.start + w.end) / 2; return m >= start && m <= end; });
}

function clipWords(clip) {
  return wordsInRange(clip.start, clip.end);
}

// Caption timing used by BOTH the live preview and the export.
// Untouched text keeps real word timings; edited text is spread across the range.
function captionWords(start, end) {
  const text = $('#caption-edit').value.trim();
  if (!state.captionDirty) return wordsInRange(start, end);
  const toks = text.split(/\s+/).filter(Boolean);
  if (!toks.length) return [];
  const dur = Math.max(0.1, end - start);
  return toks.map((w, i) => ({
    word: w,
    start: start + (i / toks.length) * dur,
    end: start + ((i + 1) / toks.length) * dur,
  }));
}

function refreshPreview(force = false) {
  const { start, end } = trimRange();
  const words = captionWords(start, end);
  const sig = `${state.templateId}|${start}|${end}|${words.length}|${words[0] ? words[0].word : ''}`;
  if (force || !state.preview || state.preview.sig !== sig) {
    const mount = mountCaptionPreview($('#editor-preview-caption'), words, state.templateId);
    state.preview = { sig, words, start, end, api: mount };
  }
  const v = $('#editor-video');
  const t = v.currentTime;
  state.preview.api.update(t);
}

// Animate captions while the video plays (rAF, not timeupdate, for smoothness).
let _rafPreview = 0;
function startPreviewLoop() {
  cancelAnimationFrame(_rafPreview);
  const tick = () => {
    const v = $('#editor-video');
    if (v.paused || v.ended) return;
    refreshPreview();
    _rafPreview = requestAnimationFrame(tick);
  };
  _rafPreview = requestAnimationFrame(tick);
}

// Low-res scrub proxy for big files. Built only when the editor opens.
// It does not use the job slot, so opening the editor never cancels a running export.
function maybeStartProxy() {
  if (state.proxyUrl || state.proxyBusy || !state.file || state.file.size < PROXY_MIN_BYTES) return;
  const token = state.proxyToken;
  state.proxyBusy = true;
  setStatus('Preparing a fast 360p preview for scrubbing…');
  makeProxy(state.blobUrl, { onProgress: (p) => { if (token === state.proxyToken) setStatus(`Preparing fast preview… ${Math.round((p || 0) * 100)}%`); } })
    .then((url) => {
      if (token !== state.proxyToken) { URL.revokeObjectURL(url); return; }
      state.proxyUrl = url;
      const v = $('#editor-video');
      const t = v.currentTime;
      v.src = url; v.currentTime = t;
      setStatus('Fast preview ready.');
    })
    .catch((err) => { if (token === state.proxyToken) { console.warn(err); setStatus('Using the original file for preview.'); } })
    .finally(() => { if (token === state.proxyToken) state.proxyBusy = false; });
}

function buildLangSelect() {
  $('#lang-select').innerHTML = LANGUAGES.map(l => `<option value="${l.code}">${l.label}</option>`).join('');
  $('#lang-select').value = state.lang;
}

function buildBrollSelect() {
  const opts = [{ id: '', label: 'None' }, ...allBrollOptions()];
  $('#broll-select').innerHTML = opts.map(o => `<option value="${o.id}">${o.label}</option>`).join('');
}

async function onBrollChange(e) {
  const id = e.target.value;
  const opt = allBrollOptions().find(o => o.id === id);
  const prev = $('#editor-preview-caption');
  if (!opt) {
    state.brollSrc = null; state.brollIsScene = false; state.brollIsImage = false;
    if (prev) prev.style.backgroundImage = '';
    return;
  }
  if (opt.kind === 'video') {
    state.brollSrc = opt.src; state.brollIsScene = false; state.brollIsImage = false;
    if (prev) prev.style.backgroundImage = '';
  } else {
    // SVG scene: preview as CSS background AND rasterise to a PNG blob
    // so ffmpeg can loop it as a blurred background in the export.
    state.brollIsScene = true; state.brollIsImage = true;
    const uri = sceneToDataUri(opt.id);
    if (prev) { prev.style.backgroundImage = `url("${uri}")`; prev.style.backgroundSize = 'cover'; }
    state.brollSrc = await rasteriseScene(uri);
  }
}

// Convert an SVG data-URI scene to a 1080x1920 PNG object URL.
function rasteriseScene(uri) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = 1080; c.height = 1920;
        c.getContext('2d').drawImage(img, 0, 0, 1080, 1920);
        c.toBlob(b => resolve(b ? URL.createObjectURL(b) : null), 'image/png');
      } catch (_) { resolve(null); }
    };
    img.onerror = () => resolve(null);
    img.src = uri;
  });
}

// ---------------------------------------------------------------
// Reframe (face-aware 9:16 crop) for one range. Falls back to centre crop.
// ---------------------------------------------------------------
async function cropFor(start, end, samples = 8) {
  try {
    await loadFaceDetector();
    const pts = await sampleFaces(state.blobUrl, samples, start, end);
    return buildCropFilter(pts, state.srcW, state.srcH);
  } catch (e) {
    console.warn('Face detection unavailable, using center crop.', e);
    return `crop=${Math.round(state.srcH * 9 / 16)}:${state.srcH}:(iw-ow)/2:0`;
  }
}

function renderOpts(extra) {
  return {
    videoBlobUrl: state.blobUrl, templateId: state.templateId, srcH: state.srcH,
    brollSrc: state.brollSrc, brollIsImage: state.brollIsImage,
    logoBlobUrl: state.logoBlob, musicBlobUrl: state.musicBlob, ...extra,
  };
}

// ---------------------------------------------------------------
// Single export (editor)
// ---------------------------------------------------------------
async function doExport() {
  const clip = activeClip();
  const { start, end } = trimRange();
  const words = captionWords(start, end);
  const job = beginJob('export');
  toggleBusy(true, 'Rendering…');
  setStatus('Preparing reframe…');
  try {
    const cropFilter = await cropFor(start, end);
    assertLive(job);
    const edited = $('#caption-edit').value.trim();
    const meta = buildMetadata({ ...clip, start, end, text: edited, words, duration: end - start }, state.lang);
    $('#viral-score').textContent = (clip.score ?? 50) + '/100';
    $('#meta-title').value = meta.title;
    $('#meta-desc').value = meta.description + (state.handle ? `\nFollow ${state.handle}` : '');
    $('#meta-hash').value = meta.hashtags;

    setStatus('Rendering video (this runs in your browser)…');
    const outUrl = await exportClip(renderOpts({ start, end, words, cropFilter }),
      { onProgress: (p) => { if (!job.cancelled) $('#export-progress').value = Math.round((p || 0) * 100); } });
    assertLive(job);

    const a = $('#download-btn');
    a.href = outUrl; a.download = `ryar-clip-${Date.now()}.mp4`;
    withSmartlink(a);
    $('#download-row').style.display = 'block';
    setStatus('Done! Your clip is ready.');
  } catch (err) {
    if (job.cancelled) return;
    console.error(err);
    setStatus('Export failed: ' + (err.message || err), true);
  } finally {
    if (state.job === job) state.job = null;
    toggleBusy(false);
  }
}

// ---------------------------------------------------------------
// Batch export: every checked suggestion, one after another.
// ---------------------------------------------------------------
async function generateAll() {
  const picks = state.suggestions.filter(c => state.checked.has(c.id));
  if (!picks.length) return setStatus('Select at least one clip.', true);
  const job = beginJob('batch');
  revokeBatch();
  $('#batch-list').innerHTML = '';
  $('#batch-results').hidden = false;
  toggleBusy(true, `Clip 1 of ${picks.length}…`);
  let done = 0;
  try {
    for (let i = 0; i < picks.length; i++) {
      assertLive(job);
      const c = picks[i];
      setBusyText(`Clip ${i + 1} of ${picks.length} (${c.lengthSec}s)…`);
      setStatus(`Rendering clip ${i + 1} of ${picks.length}…`);
      const cropFilter = await cropFor(c.start, c.end, 6);
      assertLive(job);
      const url = await exportClip(renderOpts({ start: c.start, end: c.end, words: c.words, cropFilter }),
        { onProgress: (p) => { if (!job.cancelled) $('#export-progress').value = Math.round(((i + (p || 0)) / picks.length) * 100); } });
      assertLive(job);
      state.batchUrls.push(url);
      addBatchItem(c, url, i + 1);
      done++;
    }
    setStatus(`All ${done} clip${done === 1 ? '' : 's'} ready below.`);
  } catch (err) {
    if (job.cancelled) { setStatus(`Stopped. ${done} of ${picks.length} done.`); return; }
    console.error(err);
    setStatus(`Batch stopped after ${done} clip${done === 1 ? '' : 's'}: ${err.message || err}`, true);
  } finally {
    if (state.job === job) state.job = null;
    toggleBusy(false);
  }
}

function addBatchItem(c, url, n) {
  const li = document.createElement('li');
  const a = document.createElement('a');
  a.href = url; a.download = `ryar-clip-${c.lengthSec}s-${n}.mp4`;
  a.className = 'btn btn-primary btn-sm';
  a.textContent = `Download clip ${n}`;
  withSmartlink(a);
  const label = document.createElement('span');
  label.className = 'muted';
  label.textContent = ` ${suggestionLabel(c)} · score ${c.score}`;
  li.append(a, label);
  $('#batch-list').appendChild(li);
}

function revokeBatch() {
  state.batchUrls.forEach(u => URL.revokeObjectURL(u));
  state.batchUrls = [];
}

// ---------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------
function setStatus(msg, isErr = false) {
  const el = $('#status-msg');
  el.textContent = msg || '';
  el.className = 'status' + (isErr ? ' err' : '');
}
function setBusyText(msg) { const el = $('#busy-text'); if (el) el.textContent = msg; }
function toggleBusy(on, text) {
  $$('button').forEach(b => { if (b.id !== 'file-input') b.disabled = on && b.dataset.noBusy !== '1'; });
  if (on && text) setBusyText(text);
  $('#busy').style.display = on ? 'flex' : 'none';
  if (!on) {
    // re-apply the states that depend on data, not on the busy overlay
    $('#analyze-btn').disabled = !state.blobUrl;
    updateBatchBtn();
  }
}
