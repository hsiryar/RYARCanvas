// =============================================================
// RYAR Clipping — Main application controller
// Fully client-side. No backend, no API, zero cost.
// =============================================================
import { initAds, withSmartlink } from './ads.js';
import { LIBS, CLIP } from './config.js';
import { extractAudio, transcribe, detectClips, suggestClipCount, buildMetadata } from './analysis.js';
import { sampleFaces, buildCropFilter, loadFaceDetector } from './reframe.js';
import { renderCaptionPreview, TEMPLATES, escapeHtml } from './captions.js';
import { allBrollOptions, sceneToDataUri, loadBrollManifest } from './broll.js';
import { LANGUAGES } from './i18n.js';
import { exportClip } from './export.js';
import { translateText, synthesizeDub, dubAvailability } from './dubbing.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

const state = {
  file: null, blobUrl: null, duration: 0, srcW: 0, srcH: 0,
  transcript: null, clips: [], clipCount: 1, selected: [],
  templateId: 'bold-highlight', lang: 'en',
  brollSrc: null, brollIsScene: false, brollIsImage: false, logoBlob: null, handle: '', musicBlob: null,
  cropFilter: null, manualMode: false, currentClip: 0,
  dubEnabled: false, dubLang: 'ur', dubUrl: null, dubForLang: null,
};

// ---------------------------------------------------------------
// Boot
// ---------------------------------------------------------------
// Exposed for debugging/tests (everything is client-side; no secrets here).
window.__ryarState = state;

window.addEventListener('DOMContentLoaded', () => {
  initAds();
  buildTemplateGrid();
  buildLangSelect();
  buildBrollSelect();
  buildDubSelect();
  wireEvents();
  selectTemplate(state.templateId);
  showStep('input');
});

function showStep(name) {
  $$('.step').forEach(s => s.classList.remove('active'));
  $('#step-' + name).classList.add('active');
  $$('.step-nav button').forEach(b => b.classList.toggle('active', b.dataset.step === name));
  window.scrollTo({ top: 0, behavior: 'smooth' });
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
  $('#yt-btn').addEventListener('click', handleYT);
  const directBtn = $('#direct-url-btn');
  if (directBtn) directBtn.addEventListener('click', loadDirectUrl);
  const manualToggle = $('#manual-toggle');
  if (manualToggle) manualToggle.addEventListener('click', () => { enableManualTranscript(); });
  const clipPicker = $('#clip-picker');
  if (clipPicker) clipPicker.addEventListener('change', (e) => { state.currentClip = +e.target.value || 0; loadEditor(); });
  $('#analyze-btn').addEventListener('click', analyze);
  $('#clip-count').addEventListener('input', (e) => { state.clipCount = +e.target.value; $('#clip-count-val').textContent = state.clipCount; });
  $('#to-template').addEventListener('click', () => { pickClips(); showStep('template'); });
  $$('.tpl-btn').forEach(b => b.addEventListener('click', () => selectTemplate(b.dataset.id)));
  $('#to-editor').addEventListener('click', () => { showStep('editor'); loadEditor(); });
  $('#trim-start').addEventListener('input', updateTrim);
  $('#trim-end').addEventListener('input', updateTrim);
  $('#caption-edit').addEventListener('input', updateCaptionPreview);
  const dubEnabledEl = $('#dub-enabled');
  if (dubEnabledEl) dubEnabledEl.addEventListener('change', (e) => {
    state.dubEnabled = e.target.checked;
    $('#dub-controls').style.display = e.target.checked ? 'block' : 'none';
  });
  const dubLangEl = $('#dub-lang');
  if (dubLangEl) dubLangEl.addEventListener('change', (e) => {
    state.dubLang = e.target.value;
    invalidateDub(`Dub language: ${e.target.selectedOptions[0]?.textContent || state.dubLang} — click Generate Dub.`);
  });
  const dubGenBtn = $('#dub-generate');
  if (dubGenBtn) dubGenBtn.addEventListener('click', generateDub);
  $('#lang-select').addEventListener('change', (e) => { state.lang = e.target.value; invalidateDub('Caption language changed — regenerate the dub if you still want it.'); });
  $('#broll-select').addEventListener('change', onBrollChange);
  $('#logo-input').addEventListener('change', (e) => { state.logoBlob = e.target.files[0] ? URL.createObjectURL(e.target.files[0]) : null; });
  $('#music-input').addEventListener('change', (e) => { state.musicBlob = e.target.files[0] ? URL.createObjectURL(e.target.files[0]) : null; });
  $('#handle-input').addEventListener('input', (e) => { state.handle = e.target.value; });
  $('#export-btn').addEventListener('click', doExport);
  $('#back-input').addEventListener('click', () => showStep('input'));
  $('#back-analyze').addEventListener('click', () => showStep('analyze'));
  $('#back-template').addEventListener('click', () => showStep('template'));
  $('#back-editor').addEventListener('click', () => showStep('editor'));
}

function loadFile(file) {
  if (!/video\//.test(file.type)) { setStatus('Please choose a video file.', true); return; }
  state.file = file;
  state.blobUrl = URL.createObjectURL(file);
  const v = document.createElement('video');
  v.preload = 'metadata'; v.muted = true; v.src = state.blobUrl;
  v.addEventListener('loadedmetadata', () => {
    state.duration = v.duration; state.srcW = v.videoWidth; state.srcH = v.videoHeight;
    $('#meta-info').textContent = `${Math.round(v.duration)}s · ${v.videoWidth}×${v.videoHeight} · ${file.name}`;
    $('#analyze-btn').disabled = false;
    setStatus('');
  });
  v.addEventListener('error', () => setStatus('Could not read this video file.', true));
}

function handleYT() {
  const url = $('#yt-input').value.trim();
  const id = parseYT(url);
  if (!id) { $('#yt-note').textContent = 'Invalid YouTube link.'; return; }
  // Honest limitation: browsers cannot fetch YouTube media (CORS/ToS).
  $('#yt-note').innerHTML = `Detected video <b>${id}</b>. Direct YouTube processing is blocked by the browser (CORS/ToS), so please <b>upload the file</b> or paste a direct <b>.mp4 URL</b> below.`;
  $('#direct-url-row').style.display = 'block';
}

function parseYT(url) {
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/);
  return m ? m[1] : null;
}

// Load a direct .mp4/.webm URL (must allow CORS, otherwise the
// browser blocks reading it — file upload always works).
function loadDirectUrl() {
  const url = $('#direct-url-input').value.trim();
  if (!url) return;
  state.file = null;
  state.blobUrl = url;
  const v = document.createElement('video');
  v.preload = 'metadata'; v.muted = true; v.crossOrigin = 'anonymous'; v.src = url;
  v.addEventListener('loadedmetadata', () => {
    state.duration = v.duration; state.srcW = v.videoWidth; state.srcH = v.videoHeight;
    $('#meta-info').textContent = `${Math.round(v.duration)}s · ${v.videoWidth}×${v.videoHeight} · ${url}`;
    $('#analyze-btn').disabled = false;
    setStatus('');
  });
  v.addEventListener('error', () => setStatus('This URL blocks browser access (CORS). Please download it and upload the file instead.', true));
}

function fmtT(sec) {
  const s = Math.floor(sec || 0);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// ---------------------------------------------------------------
// Analyze (transcribe + clip detection + viral score)
// ---------------------------------------------------------------
async function analyze() {
  if (!state.blobUrl) return;
  setStatus('Reading audio…'); toggleBusy(true);
  try {
    const buf = await (await fetch(state.blobUrl)).arrayBuffer();
    const audio = await extractAudio(buf);
    setStatus('Loading AI model (first time only, ~50MB)…');
    const onProg = (p) => { if (p.status === 'progress') $('#analyze-progress').value = Math.round((p.loaded / p.total) * 100) || 0; };
    const transcript = await transcribe(audio, state.lang, onProg);
    finishAnalysis(transcript);
  } catch (err) {
    console.error(err);
    setStatus('Auto-transcription failed. You can paste the transcript manually.', true);
    enableManualTranscript();
  } finally { toggleBusy(false); }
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
  state.clips = detectClips(transcript);
  const suggested = suggestClipCount(state.duration, state.clips);
  $('#clip-count').max = Math.max(1, state.clips.length || 1);
  $('#clip-count').value = suggested;
  state.clipCount = suggested;
  $('#clip-count-val').textContent = suggested;
  $('#suggestion-text').textContent = state.clips.length
    ? `We found ${state.clips.length} potential clips. We suggest ${suggested} based on length & content. Pick how many you want:`
    : 'No clear speech segments found. Try a different video or paste the transcript manually.';
  setStatus('');
  renderClipList();
  showStep('analyze');
}

function renderClipList() {
  const el = $('#clip-list');
  if (!el) return;
  if (!state.clips.length) { el.innerHTML = '<p class="muted">No speech segments detected yet.</p>'; return; }
  el.innerHTML = state.clips.map((c, i) => `
    <article class="clip-card">
      <div class="clip-score" title="Viral Score">${c.score}<small>/100</small></div>
      <div class="clip-body">
        <div class="clip-meta">#${i + 1} · ${fmtT(c.start)} – ${fmtT(c.end)} · ${Math.round(c.duration)}s</div>
        <p>${escapeHtml((c.text || '').slice(0, 160))}${(c.text || '').length > 160 ? '…' : ''}</p>
      </div>
    </article>`).join('');
}

function pickClips() {
  state.currentClip = 0;
  state.selected = state.clips.slice(0, state.clipCount);
  if (!state.selected.length && state.transcript) {
    // fallback: equal splits
    const n = state.clipCount;
    for (let i = 0; i < n; i++) {
      const s = (state.duration * i) / n, e = (state.duration * (i + 1)) / n;
      state.selected.push({ start: s, end: e, words: state.transcript.words.filter(w => w.start >= s && w.end <= e), text: '', duration: e - s, score: 50 });
    }
  }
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
  const prev = $('#editor-preview-caption');
  if (prev) updateCaptionPreview();
}

// ---------------------------------------------------------------
// Editor
// ---------------------------------------------------------------
function loadEditor() {
  const clip = state.selected[state.currentClip] || state.selected[0];
  if (!clip) return;
  // clip picker (switch between the picked clips)
  const picker = $('#clip-picker');
  if (picker) {
    picker.innerHTML = state.selected.map((c, i) =>
      `<option value="${i}">Clip ${i + 1} — ${fmtT(c.start)}–${fmtT(c.end)} · score ${c.score ?? 50}/100</option>`).join('');
    picker.value = String(state.currentClip || 0);
  }
  const v = $('#editor-video');
  if (v.getAttribute('src') !== state.blobUrl) { v.src = state.blobUrl; }
  $('#trim-start').max = $('#trim-end').max = Math.max(1, Math.floor(state.duration));
  $('#trim-start').value = Math.floor(clip.start);
  $('#trim-end').value = Math.max(Math.floor(clip.start) + 1, Math.floor(clip.end));
  $('#caption-edit').value = (clip.text || state.transcript?.text || '').slice(0, 500);
  const scoreEl = $('#viral-score');
  if (scoreEl) scoreEl.textContent = (clip.score ?? 50) + '/100';
  updateTrim();
  updateCaptionPreview();
}
function activeClip() { return state.selected[state.currentClip] || state.selected[0] || {}; }

function updateTrim() {
  let s = +$('#trim-start').value, e = +$('#trim-end').value;
  if (e <= s) { e = s + 1; $('#trim-end').value = e; }
  $('#trim-label').textContent = `${s}s – ${e}s`;
  $('#editor-video').currentTime = s;
}

function updateCaptionPreview() {
  const clip = activeClip();
  const text = $('#caption-edit').value || clip.text || '';
  const words = clip.words || [];
  $('#editor-preview-caption').innerHTML = renderCaptionPreview(text, state.templateId, words);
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
    if (prev) { prev.style.backgroundImage = ''; }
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
// AI Dubbing (translate captions + on-device TTS voice)
// ---------------------------------------------------------------
function buildDubSelect() {
  const el = $('#dub-lang');
  if (!el) return;
  el.innerHTML = LANGUAGES.map(l => {
    const av = dubAvailability(l.code);
    return `<option value="${l.code}">${l.flag} ${l.label}${av.ok ? '' : ' — captions only'}</option>`;
  }).join('');
  el.value = state.dubLang;
}

function invalidateDub(note) {
  state.dubUrl = null;
  state.dubForLang = null;
  const a = $('#dub-preview-audio');
  if (a) { a.removeAttribute('src'); a.style.display = 'none'; }
  const n = $('#dub-note');
  if (n && note) n.textContent = note;
}

async function generateDub() {
  const text = ($('#caption-edit').value || '').trim();
  if (text.length < 3) { setStatus('Write caption text first, then generate the dub.', true); return; }
  const btn = $('#dub-generate');
  const progEls = { bar: $('#dub-progress') };
  const onProg = (p) => {
    if (!progEls.bar) return;
    if (p && p.status === 'progress' && p.total) progEls.bar.value = Math.round((p.loaded / p.total) * 100);
    else if (p && p.fraction != null) progEls.bar.value = Math.round(p.fraction * 100);
  };
  btn.disabled = true;
  try {
    setStatus(`Translating captions into ${state.dubLang}… (first dub downloads the translation model, then it's cached on this device)`);
    const translated = await translateText(text, state.lang, state.dubLang, onProg);
    const ta = $('#dub-text');
    if (ta) ta.value = translated;
    setStatus('Recording dub voice… (voice model downloads once per language, then cached)');
    const synth = await synthesizeDub(translated, state.dubLang, onProg);
    state.dubUrl = synth.url;
    state.dubForLang = state.dubLang;
    const a = $('#dub-preview-audio');
    a.src = synth.url;
    a.style.display = 'block';
    const note = $('#dub-note');
    if (note) note.textContent = `Dub ready — ${synth.duration.toFixed(1)}s in ${state.dubLang}. Press play to listen; Export will use this voice.`;
    setStatus('Dub generated ✔ — listen to the preview, then Export.');
  } catch (err) {
    console.error(err);
    const note = $('#dub-note');
    if (note) note.textContent = 'Dub failed: ' + (err.message || err) + ' — Export will keep the original audio.';
    setStatus('Dubbing failed — original audio will be used in export.', true);
  } finally {
    btn.disabled = false;
    if (progEls.bar) progEls.bar.value = 0;
  }
}


// ---------------------------------------------------------------
// Export
// ---------------------------------------------------------------
async function doExport() {
  const clip = activeClip();
  if (!clip || !clip.text && !state.transcript) return;
  const start = +$('#trim-start').value, end = +$('#trim-end').value;
  toggleBusy(true);
  setStatus('Preparing reframe…');
  try {
    // auto-reframe: sample faces INSIDE the clip range, build crop
    try {
      await loadFaceDetector();
      const samples = await sampleFaces(state.blobUrl, 14, start, end);
      state.cropFilter = buildCropFilter(samples, state.srcW, state.srcH);
    } catch (e) {
      console.warn('Face detection unavailable, using center crop.', e);
      state.cropFilter = `crop=${Math.round(state.srcH * 9 / 16)}:${state.srcH}:(iw-ow)/2:0`;
    }

    // rebuild words from edited caption text, mapped across [start,end]
    const edited = $('#caption-edit').value.trim();
    const toks = edited.split(/\s+/).filter(Boolean);
    const words = toks.map((w, i, arr) => ({
      word: w, start: start + ((i) / arr.length) * (end - start),
      end: start + ((i + 1) / arr.length) * (end - start),
    }));

    const clipForMeta = { ...clip, start, end, text: edited, words, duration: end - start };
    const meta = buildMetadata(clipForMeta, state.lang);
    $('#viral-score').textContent = (clip.score ?? 50) + '/100';
    $('#meta-title').value = meta.title;
    $('#meta-desc').value = meta.description + (state.handle ? `\nFollow ${state.handle}` : '');
    $('#meta-hash').value = meta.hashtags;

    const dubReady = state.dubEnabled && state.dubUrl && state.dubForLang === state.dubLang;
    if (state.dubEnabled && !dubReady) {
      const note = $('#dub-note');
      if (note) note.textContent = 'Dubbing is ON but no dub was generated for this clip/language yet — exporting with original audio. Click “Generate Dub” first for a dubbed export.';
    }
    setStatus('Rendering video (this runs in your browser)…');
    const outUrl = await exportClip({
      videoBlobUrl: state.blobUrl, start, end, words, templateId: state.templateId,
      cropFilter: state.cropFilter, brollSrc: state.brollSrc, brollIsImage: state.brollIsImage,
      logoBlobUrl: state.logoBlob, dubBlobUrl: dubReady ? state.dubUrl : null, musicBlobUrl: state.musicBlob,
    }, { onProgress: (p) => { $('#export-progress').value = Math.round((p || 0) * 100); } });

    const a = $('#download-btn');
    a.href = outUrl; a.download = `ryar-clip-${Date.now()}.mp4`;
    withSmartlink(a);
    $('#download-row').style.display = 'block';
    setStatus('Done! Your clip is ready.');
  } catch (err) {
    console.error(err);
    setStatus('Export failed: ' + (err.message || err), true);
  } finally { toggleBusy(false); }
}

// ---------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------
function setStatus(msg, isErr = false) {
  const el = $('#status-msg');
  el.textContent = msg || '';
  el.className = 'status' + (isErr ? ' err' : '');
}
function toggleBusy(on) {
  $$('button').forEach(b => { if (b.id !== 'file-input') b.disabled = on && b.dataset.noBusy !== '1'; });
  $('#busy').style.display = on ? 'flex' : 'none';
}
