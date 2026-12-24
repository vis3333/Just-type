import { HINGLISH_TO_DEVANAGARI } from '../data/languages';
import {
  GestureMatchResult,
  GesturePoint,
  KeyRect,
  LanguagePack,
} from '../types/keyboard';

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = new Uint16Array(n + 1);
  for (let j = 0; j <= n; j++) dp[j] = j;
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = tmp;
    }
  }
  return dp[n];
}

export function getCurrentWordToken(text: string, caret: number): {
  word: string;
  prevWord: string;
  start: number;
  end: number;
} {
  const safeCaret = Math.max(0, Math.min(text.length, caret));
  let start = safeCaret;
  while (start > 0 && !/[\s\n.,!?;:()[\]{}"']/.test(text[start - 1])) {
    start--;
  }
  let end = safeCaret;
  while (end < text.length && !/[\s\n.,!?;:()[\]{}"']/.test(text[end])) {
    end++;
  }
  const word = text.slice(start, safeCaret);

  let prevEnd = start;
  while (prevEnd > 0 && /[\s\n.,!?;:()[\]{}"']/.test(text[prevEnd - 1])) {
    prevEnd--;
  }
  let prevStart = prevEnd;
  while (prevStart > 0 && !/[\s\n.,!?;:()[\]{}"']/.test(text[prevStart - 1])) {
    prevStart--;
  }
  const prevWord = text.slice(prevStart, prevEnd).toLowerCase();

  return { word, prevWord, start, end };
}

export function getPredictions(
  lang: LanguagePack,
  currentWord: string,
  prevWord: string,
  userWords: Record<string, number>,
  limit = 4,
  personalVocab: string[] = []
): string[] {
  const clean = currentWord.trim();
  const lower = clean.toLowerCase();

  if (!lower) {
    const next = lang.bigrams[prevWord];
    if (next && next.length > 0) return next.slice(0, limit);
    return lang.dictionary.slice(0, limit);
  }

  const results: { word: string; score: number }[] = [];
  const seen = new Set<string>();

  const push = (word: string, score: number) => {
    const key = word.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    results.push({ word, score });
  };

  // Hinglish smart Devanagari suggestion right in the bar
  if (lang.id === 'hinglish' && HINGLISH_TO_DEVANAGARI[lower]) {
    push(HINGLISH_TO_DEVANAGARI[lower], 1200);
  }

  // Personal vocabulary gets top priority with exact casing
  for (const term of personalVocab) {
    const t = term.trim();
    const tl = t.toLowerCase();
    if (!t) continue;
    if (tl === lower) {
      push(t, 1300);
    } else if (tl.startsWith(lower)) {
      push(t, 1080 - (tl.length - lower.length) * 3);
    } else if (lower.length >= 2 && Math.abs(tl.length - lower.length) <= 2) {
      const dist = levenshtein(lower, tl);
      if (dist <= (lower.length <= 4 ? 1 : 2)) {
        push(t, 920 - dist * 100);
      }
    }
  }

  // User learned frequency dictionary
  for (const [w, count] of Object.entries(userWords)) {
    const wl = w.toLowerCase();
    if (wl.startsWith(lower)) {
      push(w, 800 + Math.min(200, count * 20) - (wl.length - lower.length) * 4);
    }
  }

  // Prefix & fuzzy matches from offline language pack
  for (let i = 0; i < lang.dictionary.length; i++) {
    const w = lang.dictionary[i];
    const wl = w.toLowerCase();
    const freqBoost = Math.max(0, 140 - i * 0.6);

    if (wl === lower) {
      push(w, 950 + freqBoost);
    } else if (wl.startsWith(lower)) {
      push(w, 550 + freqBoost - (wl.length - lower.length) * 6);
    } else if (lower.length >= 2 && Math.abs(wl.length - lower.length) <= 2) {
      const dist = levenshtein(lower, wl);
      if (dist <= (lower.length <= 4 ? 1 : 2)) {
        push(w, 320 + freqBoost - dist * 110);
      }
    }
  }

  results.sort((a, b) => b.score - a.score);
  const top = results.slice(0, limit).map((r) => r.word);

  if (clean && !seen.has(lower) && top.length < limit) {
    top.unshift(clean);
  }

  return top.slice(0, limit);
}

/**
 * Decodes a continuous pointer glide path across key centers into ranked dictionary matches.
 */
export function decodeGesturePath(
  points: GesturePoint[],
  keys: KeyRect[],
  lang: LanguagePack,
  userWords: Record<string, number>,
  personalVocab: string[] = []
): GestureMatchResult[] {
  if (points.length < 2 || keys.length === 0) return [];

  const totalDist = points.reduce((acc, p, i) => {
    if (i === 0) return 0;
    return acc + Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y);
  }, 0);
  if (totalDist < 24) return [];

  const keyByChar = new Map<string, KeyRect>();
  for (const k of keys) {
    const ch = k.value.toLowerCase();
    if (ch.length >= 1) keyByChar.set(ch, k);
  }

  const nearestChar = (pt: GesturePoint): string => {
    let best = '';
    let bestD = Infinity;
    for (const k of keys) {
      const d = Math.hypot(pt.x - k.cx, pt.y - k.cy);
      if (d < bestD) {
        bestD = d;
        best = k.value.toLowerCase();
      }
    }
    return best;
  };

  // Sample path into compact sequence of visited keys (deduplicated consecutive repeats)
  const visited: string[] = [];
  for (let i = 0; i < points.length; i++) {
    const ch = nearestChar(points[i]);
    if (ch && visited[visited.length - 1] !== ch) {
      visited.push(ch);
    }
  }
  const pathStr = visited.join('');
  if (!pathStr) return [];

  const firstKey = keyByChar.get(visited[0]);
  const lastKey = keyByChar.get(visited[visited.length - 1]);
  const startPt = points[0];
  const endPt = points[points.length - 1];

  // Build candidate pool
  const pool = new Set<string>([
    ...lang.dictionary,
    ...Object.keys(userWords),
    ...personalVocab.map((v) => v.trim()).filter((v) => v && !v.includes(' ')),
  ]);

  // Resample user gesture to N evenly spaced points for geometric shape comparison
  const sampleCount = 16;
  const resampled: { x: number; y: number }[] = [];
  for (let i = 0; i < sampleCount; i++) {
    const target = (i / (sampleCount - 1)) * (points.length - 1);
    const idx = Math.floor(target);
    const frac = target - idx;
    const p1 = points[idx];
    const p2 = points[Math.min(points.length - 1, idx + 1)];
    resampled.push({
      x: p1.x + (p2.x - p1.x) * frac,
      y: p1.y + (p2.y - p1.y) * frac,
    });
  }

  const candidates: GestureMatchResult[] = [];
  for (const rawWord of pool) {
    const w = rawWord.toLowerCase();
    if (w.length < 2) continue;

    const firstChar = w[0];
    const lastChar = w[w.length - 1];
    const wStart = keyByChar.get(firstChar);
    const wEnd = keyByChar.get(lastChar);
    if (!wStart || !wEnd) continue;

    const startDist = Math.hypot(startPt.x - wStart.cx, startPt.y - wStart.cy);
    const endDist = Math.hypot(endPt.x - wEnd.cx, endPt.y - wEnd.cy);
    const maxAnchorDist = Math.max(wStart.w, wStart.h) * 2.1;
    if (startDist > maxAnchorDist || endDist > maxAnchorDist) continue;

    // Build ideal path points from word letters
    const idealPts: { x: number; y: number }[] = [];
    let valid = true;
    for (const ch of w) {
      const k = keyByChar.get(ch);
      if (!k) {
        valid = false;
        break;
      }
      idealPts.push({ x: k.cx, y: k.cy });
    }
    if (!valid || idealPts.length === 0) continue;

    // Resample ideal word path
    let shapeErr = 0;
    for (let i = 0; i < sampleCount; i++) {
      const t = (i / (sampleCount - 1)) * (idealPts.length - 1);
      const idx = Math.floor(t);
      const frac = t - idx;
      const a = idealPts[idx];
      const b = idealPts[Math.min(idealPts.length - 1, idx + 1)];
      const ix = a.x + (b.x - a.x) * frac;
      const iy = a.y + (b.y - a.y) * frac;
      shapeErr += Math.hypot(resampled[i].x - ix, resampled[i].y - iy);
    }
    const avgShapeErr = shapeErr / sampleCount;

    // Subsequence match bonus
    let pIdx = 0;
    let hits = 0;
    for (let i = 0; i < w.length; i++) {
      const found = pathStr.indexOf(w[i], pIdx);
      if (found !== -1) {
        hits++;
        pIdx = found;
      }
    }
    const coverage = hits / w.length;
    const freqBonus = (userWords[rawWord] ?? 0) * 10;

    // Lower score = better match
    const score = avgShapeErr + startDist * 0.45 + endDist * 0.45 - coverage * 28 - freqBonus;
    if (firstKey && lastKey) {
      candidates.push({
        word: rawWord,
        score: Math.round(score * 10) / 10,
        matchedPath: pathStr,
      });
    }
  }

  candidates.sort((a, b) => a.score - b.score);
  return candidates.slice(0, 5);
}
