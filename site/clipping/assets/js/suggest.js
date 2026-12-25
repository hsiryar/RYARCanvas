// =============================================================
// RYAR Clipping — Auto-suggested clips
//
// From the timed transcript, propose short clips at 15, 30, 45 and
// 60 seconds. Each candidate starts at a natural boundary (a pause or
// a sentence start) and ends on a sentence end or pause when one is
// close to the target length, so clips don't cut words in half.
// Candidates are scored with the same viral heuristic as before, then
// the best non-overlapping ones are kept per length.
// =============================================================
import { LIMITS } from './config.js';
import { normalizeWords } from './captions.js';
import { scoreClip } from './analysis.js';

export const LENGTHS = [15, 30, 45, 60];
const PER_LENGTH = 3;            // suggestions per length (4 lengths x 3 = 12 max)
const PAUSE = 0.35;              // silence (s) that counts as a natural break
const SENTENCE_END = /[.?!…]["')\]]?$/;

export function suggestClips(words, duration = 0, opts = {}) {
  const W = normalizeWords(words);
  if (W.length < 3) return [];
  const lengths = opts.lengths || LENGTHS;
  const perLength = opts.perLength || PER_LENGTH;
  const cap = opts.maxTotal || LIMITS.maxBatchClips;
  const total = duration || W[W.length - 1].end;

  // Each length is its own set of alternatives: a 30s clip may overlap a 15s
  // one. Within one length, picks must not overlap (so they are distinct clips).
  const picks = [];
  for (const L of lengths) {
    const cands = candidatesFor(W, L, total).sort((a, b) => b.score - a.score);
    const mine = [];
    for (const c of cands) {
      if (mine.length >= perLength) break;
      if (mine.some(p => overlapRatio(p, c) > 0.2)) continue;
      mine.push(c);
    }
    picks.push(...mine);
  }
  return picks
    .sort((a, b) => a.lengthSec - b.lengthSec || a.start - b.start)
    .slice(0, cap)
    .map((c, i) => ({ ...c, id: `c${i + 1}` }));
}

function candidatesFor(W, L, total) {
  const out = [];
  let j = 0;
  for (let i = 0; i < W.length; i++) {
    if (i > 0 && !isStartBoundary(W, i)) continue;
    const s = W[i].start;
    if (j < i) j = i;
    while (j + 1 < W.length && W[j + 1].end - s <= L) j++;
    // prefer to end on a sentence end / pause within the last few words
    let e = j;
    for (let m = j; m > i && m >= j - 8; m--) {
      if (isEndBoundary(W, m)) { e = m; break; }
    }
    const dur = W[e].end - s;
    if (dur < 0.8 * L || dur > L) continue;
    const ws = W.slice(i, e + 1);
    const wps = ws.length / dur;
    if (wps < 0.8 || wps > 4.5) continue;                 // silence / music / noise
    const text = ws.map(w => w.word).join(' ');
    const base = scoreClip({ start: s, end: W[e].end, words: ws, text, duration: dur }, total);
    const bonus = (isStartBoundary(W, i) ? 5 : 0) + (isEndBoundary(W, e) ? 5 : 0);
    out.push({
      lengthSec: L,
      start: round2(s),
      end: round2(W[e].end),
      duration: round2(dur),
      text,
      words: ws,
      score: Math.min(100, base + bonus),
    });
  }
  return out;
}

function isStartBoundary(W, i) {
  if (i === 0) return true;
  const gap = W[i].start - W[i - 1].end;
  return gap >= PAUSE || SENTENCE_END.test(W[i - 1].word);
}

function isEndBoundary(W, m) {
  if (SENTENCE_END.test(W[m].word)) return true;
  return m + 1 < W.length && W[m + 1].start - W[m].end >= PAUSE;
}

function overlapRatio(a, b) {
  const o = Math.min(a.end, b.end) - Math.max(a.start, b.start);
  if (o <= 0) return 0;
  return o / Math.min(a.duration, b.duration);
}

function round2(n) { return Math.round(n * 100) / 100; }

// Human label for a suggestion, e.g. "30s · 0:12 – 0:42"
export function suggestionLabel(c) {
  return `${c.lengthSec}s · ${fmt(c.start)} – ${fmt(c.end)}`;
}

function fmt(sec) {
  const s = Math.floor(sec || 0);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
