import { QuestionItem } from '../types';
import { getQuestionSubject, getQuestionType } from './questionClassification';

/**
 * Canvas preprocessing for Test Maker PDF export.
 *
 * - prepareQuestionCanvas: strips baked-in bottom totals / rules and renumbers the root question number.
 * - prepareMarkSchemeCanvas: renumbers the root number in the MS "Question Number" column.
 *
 * Every edit is gated by geometric checks; if a gate fails the crop is left untouched
 * and the miss is recorded in the returned reports (and window.__PDF_PREP_DEBUG__ if present).
 */

export type PaperLayout = 'chem-mcq' | 'chem-theory' | 'phys-mcq' | 'phys-theory' | 'math';

export interface PrepReport {
  id: string;
  kind: 'qp-total' | 'qp-renumber' | 'qp-cont-erase' | 'ms-renumber';
  ok: boolean;
  note: string;
  bbox?: [number, number, number, number];
}

export interface FooterHint {
  rightXpx: number | null;
  capHeightPx: number | null;
}

export interface QpPrepResult {
  canvas: HTMLCanvasElement;
  footerHint: FooterHint;
  reports: PrepReport[];
}

export function getPaperLayout(q: QuestionItem): PaperLayout {
  const subject = getQuestionSubject(q);
  if (subject === 'mathematics') return 'math';
  const mcq = getQuestionType(q) === 'mcq';
  if (subject === 'physics') return mcq ? 'phys-mcq' : 'phys-theory';
  return mcq ? 'chem-mcq' : 'chem-theory';
}

export function getOriginalRoot(q: QuestionItem): string {
  const fromParent = (q.parentQuestion || '').match(/\d+/)?.[0];
  if (fromParent) return fromParent;
  return (q.questionNumber || '').match(/^\d+/)?.[0] || '';
}

export function isSerifLayout(layout: PaperLayout): boolean {
  return layout !== 'chem-mcq' && layout !== 'chem-theory';
}

const SANS_BOLD = '"Myriad Pro","Segoe UI",Arial,Helvetica,sans-serif';
const SERIF_BOLD = '"Times New Roman",Times,"Liberation Serif",serif';

function pushDebug(reports: PrepReport[]) {
  const w = window as unknown as { __PDF_PREP_DEBUG__?: PrepReport[] };
  if (w.__PDF_PREP_DEBUG__) w.__PDF_PREP_DEBUG__.push(...reports);
}

// ---------------------------------------------------------------------------
// Pixel helpers
// ---------------------------------------------------------------------------

interface Pix {
  data: Uint8ClampedArray;
  w: number;
  h: number;
}

function lum(p: Pix, x: number, y: number): number {
  const i = (y * p.w + x) * 4;
  return 0.299 * p.data[i] + 0.587 * p.data[i + 1] + 0.114 * p.data[i + 2];
}

function getPix(canvas: HTMLCanvasElement): Pix | null {
  const ctx = canvas.getContext('2d');
  if (!ctx || canvas.width <= 0 || canvas.height <= 0) return null;
  try {
    const id = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return { data: id.data, w: id.width, h: id.height };
  } catch {
    return null;
  }
}

interface Band {
  y0: number; // inclusive
  y1: number; // exclusive
  isSolidRule?: boolean;
}

/** Longest horizontal run of ink on a single row. */
function rowLongestRun(p: Pix, x0: number, x1: number, y: number, thr: number): number {
  let run = 0;
  let best = 0;
  for (let x = x0; x < x1; x++) {
    if (lum(p, x, y) < thr) {
      run++;
      if (run > best) best = run;
    } else {
      run = 0;
    }
  }
  return best;
}

/**
 * Row bands of ink within [x0,x1), merging gaps shorter than mergeGap.
 * When `splitSolidRuleMinRun > 0`, rows with a continuous run >= that length are
 * emitted as separate `isSolidRule` bands instead of merging with nearby text.
 */
function rowBands(
  p: Pix,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  thr: number,
  mergeGap: number,
  splitSolidRuleMinRun: number = 0
): Band[] {
  const out: Band[] = [];
  let cur: Band | null = null;
  let lastInk = -1000;
  for (let y = y0; y < y1; y++) {
    let c = 0;
    for (let x = x0; x < x1; x++) {
      if (lum(p, x, y) < thr) {
        c++;
        if (c >= 2) break;
      }
    }
    if (c < 2) continue;

    const isRuleRow =
      splitSolidRuleMinRun > 0 && rowLongestRun(p, x0, x1, y, thr) >= splitSolidRuleMinRun;

    if (cur && !!cur.isSolidRule === isRuleRow && y - lastInk <= mergeGap) {
      cur.y1 = y + 1;
    } else {
      cur = { y0: y, y1: y + 1, isSolidRule: isRuleRow };
      out.push(cur);
    }
    lastInk = y;
  }
  return out;
}

interface Glyph {
  x0: number; // inclusive
  x1: number; // exclusive
  y0: number;
  y1: number;
}

/** Column-connected glyph clusters of ink inside the rectangle. */
function glyphs(p: Pix, x0: number, x1: number, y0: number, y1: number, thr: number): Glyph[] {
  const out: Glyph[] = [];
  let cur: Glyph | null = null;
  for (let x = x0; x < x1; x++) {
    let top = -1;
    let bot = -1;
    for (let y = y0; y < y1; y++) {
      if (lum(p, x, y) < thr) {
        if (top < 0) top = y;
        bot = y;
      }
    }
    if (top >= 0) {
      if (!cur) {
        cur = { x0: x, x1: x + 1, y0: top, y1: bot + 1 };
        out.push(cur);
      } else {
        cur.x1 = x + 1;
        cur.y0 = Math.min(cur.y0, top);
        cur.y1 = Math.max(cur.y1, bot + 1);
      }
    } else {
      cur = null;
    }
  }
  return out;
}

/** Row where ink count falls below `peakFrac * peak` => text baseline (ignores descenders). */
function bandBaseline(
  p: Pix,
  x0: number,
  x1: number,
  band: Band,
  thr: number,
  peakFrac: number = 0.35
): { baseline: number; top: number } {
  const counts: number[] = [];
  let peak = 0;
  for (let y = band.y0; y < band.y1; y++) {
    let c = 0;
    for (let x = x0; x < x1; x++) if (lum(p, x, y) < thr) c++;
    counts.push(c);
    peak = Math.max(peak, c);
  }
  let baseline = band.y1;
  for (let i = counts.length - 1; i >= 0; i--) {
    if (counts[i] >= peak * peakFrac) {
      baseline = band.y0 + i + 1;
      break;
    }
  }
  let top = band.y0;
  for (let i = 0; i < counts.length; i++) {
    if (counts[i] >= peak * 0.15) {
      top = band.y0 + i;
      break;
    }
  }
  return { baseline, top };
}

/** Horizontal ink extent in [y0,y1) x [x0,x1) for threshold. */
function inkBounds(p: Pix, x0: number, x1: number, y0: number, y1: number, thr: number) {
  let minX = x1;
  let maxX = x0 - 1;
  let dark = 0;
  let total = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      if (lum(p, x, y) < thr) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        total++;
        if (lum(p, x, y) < 110) dark++;
      }
    }
  }
  return { minX, maxX: maxX + 1, dark, total };
}

/** Number of ink -> background transitions along the busiest row of the band (dotted-line detector). */
function maxTransitions(p: Pix, x0: number, x1: number, band: Band, thr: number): number {
  let best = 0;
  for (let y = band.y0; y < band.y1; y++) {
    let t = 0;
    let prev = false;
    for (let x = x0; x < x1; x++) {
      const d = lum(p, x, y) < thr;
      if (prev && !d) t++;
      prev = d;
    }
    best = Math.max(best, t);
  }
  return best;
}

/** Longest horizontal run of ink on any row of the band. */
function longestRun(p: Pix, x0: number, x1: number, band: Band, thr: number): number {
  let best = 0;
  for (let y = band.y0; y < band.y1; y++) {
    best = Math.max(best, rowLongestRun(p, x0, x1, y, thr));
  }
  return best;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

/** Background colour around a bbox: median of a 2px ring, falling back to white. */
function sampleBg(p: Pix, x0: number, y0: number, x1: number, y1: number): string {
  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];
  const add = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= p.w || y >= p.h) return;
    const i = (y * p.w + x) * 4;
    rs.push(p.data[i]);
    gs.push(p.data[i + 1]);
    bs.push(p.data[i + 2]);
  };
  for (let x = x0 - 3; x <= x1 + 3; x++) {
    add(x, y0 - 3);
    add(x, y1 + 3);
  }
  for (let y = y0 - 3; y <= y1 + 3; y++) {
    add(x0 - 3, y);
    add(x1 + 3, y);
  }
  if (rs.length === 0) return '#FFFFFF';
  const r = median(rs);
  const g = median(gs);
  const b = median(bs);
  if (r > 245 && g > 245 && b > 245) return '#FFFFFF';
  return `rgb(${r},${g},${b})`;
}

/** Median background luminance inside a horizontal cell band (ignoring dark text ink). */
function cellBgLuminance(p: Pix, x0: number, x1: number, y0: number, y1: number): number {
  const vals: number[] = [];
  for (let y = y0; y < y1; y += 2) {
    for (let x = x0; x < x1; x += 4) {
      const L = lum(p, x, y);
      if (L > 155) vals.push(L);
    }
  }
  return vals.length > 0 ? median(vals) : 255;
}

/** Average colour of the darkest pixels in a bbox (the text ink colour). */
function sampleInk(p: Pix, x0: number, y0: number, x1: number, y1: number): string {
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      if (x < 0 || y < 0 || x >= p.w || y >= p.h) continue;
      if (lum(p, x, y) < 90) {
        const i = (y * p.w + x) * 4;
        r += p.data[i];
        g += p.data[i + 1];
        b += p.data[i + 2];
        n++;
      }
    }
  }
  if (n === 0) return '#111111';
  return `rgb(${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)})`;
}

/** Columns to ignore (Maths page borders / hatched margins: continuous vertical runs, never MCQ checkboxes). */
function contentRange(p: Pix): { left: number; right: number } {
  const edge = Math.floor(p.w * 0.06);
  const longestVertRun = (x: number) => {
    let run = 0;
    let best = 0;
    for (let y = 0; y < p.h; y++) {
      if (lum(p, x, y) < 225) {
        run++;
        if (run > best) best = run;
      } else {
        run = 0;
      }
    }
    return best / p.h;
  };
  let left = 0;
  for (let x = 0; x < edge; x++) if (longestVertRun(x) > 0.65) left = x + 1;
  let right = p.w;
  for (let x = p.w - 1; x >= p.w - edge; x--) if (longestVertRun(x) > 0.65) right = x;
  return { left, right };
}

// ---------------------------------------------------------------------------
// Font helpers
// ---------------------------------------------------------------------------

function fontFamilyFor(layout: PaperLayout): string {
  return isSerifLayout(layout) ? SERIF_BOLD : SANS_BOLD;
}

/** Returns a px font size so that digit height equals digitHpx. */
function fitFontSize(ctx: CanvasRenderingContext2D, family: string, digitHpx: number): number {
  ctx.font = `bold 100px ${family}`;
  const asc = ctx.measureText('0').actualBoundingBoxAscent || 70;
  return (100 * digitHpx) / asc;
}

function inkWidth(ctx: CanvasRenderingContext2D, text: string): { w: number; left: number } {
  const m = ctx.measureText(text);
  return { w: m.actualBoundingBoxLeft + m.actualBoundingBoxRight, left: m.actualBoundingBoxLeft };
}

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return { canvas, ctx };
}

// ---------------------------------------------------------------------------
// QP: strip baked totals
// ---------------------------------------------------------------------------

interface StripResult {
  cropBottom: number; // new canvas height
  rightXpx: number | null;
  capHeightPx: number | null;
  note: string;
  found: boolean;
}

function detectBakedTotals(p: Pix, left: number, right: number): StripResult {
  const W = right - left;
  const none: StripResult = { cropBottom: p.h, rightXpx: null, capHeightPx: null, note: 'no baked total found', found: false };
  // Split solid full-width page rules cleanly from text lines so adjacent rules don't fuse with "(Total ...)".
  const bands = rowBands(p, left, right, 0, p.h, 215, 4, Math.floor(0.55 * W));
  if (bands.length === 0) return none;

  // Reference text-line height: median of normal text-sized bands (never tall tables/diagrams).
  const textHs = bands
    .filter((b) => !b.isSolidRule)
    .map((b) => b.y1 - b.y0)
    .filter((h) => h >= 0.011 * W && h <= 0.045 * W);
  const refH = textHs.length > 0 ? median(textHs) : Math.round(0.021 * W);

  let rightXpx: number | null = null;
  let capHeightPx: number | null = null;
  let foundTotal = false;
  const notes: string[] = [];
  let idx = bands.length - 1;
  let inspected = 0;

  while (idx >= 0 && inspected < 4) {
    const b = bands[idx];
    const h = b.y1 - b.y0;
    inspected++;
    // Only consider the bottom 45% of the image.
    if (b.y0 < p.h * 0.55) break;

    // 1) Solid full-width page rule (keep checking above it for "(Total ...)"!)
    if (b.isSolidRule && h <= 8) {
      notes.push('rule');
      idx--;
      continue;
    }

    const bounds = inkBounds(p, left, right, b.y0, b.y1, 215);
    const spanW = bounds.maxX - bounds.minX;

    // 2) "(Total for Question X = Y marks)" / "TOTAL FOR SECTION ..."
    const trans = maxTransitions(p, left, right, b, 215);
    const geometryOk =
      h >= 0.55 * refH &&
      h <= 1.9 * refH &&
      bounds.minX - left >= 0.3 * W &&
      bounds.maxX - left >= 0.78 * W &&
      spanW >= 0.12 * W &&
      spanW <= 0.62 * W &&
      trans <= 85 &&
      bounds.dark >= 40;
    if (!geometryOk) break;

    // Bracket signature: first and last glyph are noticeably taller than the median glyph.
    const gl = glyphs(p, bounds.minX, bounds.maxX, b.y0, b.y1, 215);
    const medH = median(gl.map((g) => g.y1 - g.y0));
    const first = gl[0];
    const last = gl[gl.length - 1];
    const bracketOk =
      gl.length >= 8 &&
      first &&
      last &&
      first.y1 - first.y0 >= 1.18 * medH &&
      last.y1 - last.y0 >= 1.18 * medH;
    const sectionOk = foundTotal && gl.length >= 8;
    if (!bracketOk && !sectionOk) break;

    rightXpx = rightXpx === null ? bounds.maxX : rightXpx;
    if (bracketOk) capHeightPx = Math.round((h / 1.28) * 100) / 100;
    notes.push(bracketOk ? 'total' : 'section-total');
    foundTotal = true;
    idx--;
  }

  if (!foundTotal && notes.length === 0) return none;
  const kept = idx >= 0 ? bands[idx].y1 : 0;
  const newBottom = Math.min(p.h, Math.max(kept + 6, 16));
  return { cropBottom: newBottom, rightXpx, capHeightPx, note: notes.join('+') || 'none', found: foundTotal || notes.includes('rule') };
}

// ---------------------------------------------------------------------------
// QP: renumber
// ---------------------------------------------------------------------------

function defaultRootX(layout: PaperLayout, w: number): number {
  if (layout === 'math') return w * 0.032;
  if (isSerifLayout(layout)) return w * 0.011;
  return w * 0.021;
}

/**
 * Measures the baseline and cap-height of the body text on a single text-line band,
 * using the median glyph bottom (immune to descenders and thin strokes).
 * Returns null for tall non-text bands (e.g. framed boxes / diagrams) or sparse bands.
 */
function measureBodyLineMetrics(
  p: Pix,
  bodyStartX: number,
  right: number,
  band: Band
): { baseline: number; capH: number } | null {
  const span = right - bodyStartX;
  if (span <= 0) return null;
  if (band.y1 - band.y0 > 0.045 * p.w) return null;

  const bgl = glyphs(p, bodyStartX, right, band.y0, band.y1, 150).filter(
    (g) => g.y1 - g.y0 >= 6
  );
  if (bgl.length < 5) return null;

  const bodyBaseline = median(bgl.map((g) => g.y1));
  const sortedY0 = bgl.map((g) => g.y0).sort((a, b) => a - b);
  const bodyTop = sortedY0[Math.floor(sortedY0.length * 0.1)];
  return { baseline: bodyBaseline, capH: Math.max(1, bodyBaseline - bodyTop) };
}

/**
 * Computes one uniform bold digit height for replacement question numbers,
 * locked to native Edexcel print proportions and clamped tightly around nominal.
 */
function computeUniformDigitH(
  pWidth: number,
  layout: PaperLayout,
  bodyCapH: number | null
): number {
  const nominal = pWidth * (layout === 'math' ? 0.0152 : 0.0155);
  if (bodyCapH !== null && bodyCapH >= 0.012 * pWidth && bodyCapH <= 0.024 * pWidth) {
    const fromBody = bodyCapH * (isSerifLayout(layout) ? 0.95 : 0.92);
    return Math.round(Math.min(nominal * 1.08, Math.max(nominal * 0.92, fromBody)));
  }
  return Math.round(nominal);
}

/**
 * Returns a (possibly left-padded) canvas with the root question number replaced by k.
 */
function renumberQp(
  src: HTMLCanvasElement,
  q: QuestionItem,
  layout: PaperLayout,
  k: number,
  reports: PrepReport[]
): { canvas: HTMLCanvasElement; padLeft: number; uniformH: number; firstBandY1: number } {
  const p = getPix(src);
  const id = q.id;
  const fallbackH = computeUniformDigitH(src.width || 2172, layout, null);
  if (!p) {
    reports.push({ id, kind: 'qp-renumber', ok: false, note: 'no pixel access' });
    return { canvas: src, padLeft: 0, uniformH: fallbackH, firstBandY1: 0 };
  }
  const { left, right } = contentRange(p);
  const bands = rowBands(p, left, right, 0, Math.min(p.h, Math.max(200, Math.floor(p.h * 0.5))), 150, 3)
    .filter((b) => b.y1 - b.y0 >= 8);
  if (bands.length === 0) {
    reports.push({ id, kind: 'qp-renumber', ok: false, note: 'no text band' });
    return { canvas: src, padLeft: 0, uniformH: fallbackH, firstBandY1: 0 };
  }
  const band = bands[0];
  const zoneRight = left + Math.floor((right - left) * 0.3);
  const { baseline } = bandBaseline(p, left, right, band, 150);
  const gl = glyphs(p, left, zoneRight, band.y0, band.y1, 150);
  const label = layout === 'math' ? `${k}.` : `${k}`;
  const family = fontFamilyFor(layout);
  const origRoot = getOriginalRoot(q);

  // Assemble the root token from leading glyphs (detecting any leading QWC asterisk '*').
  let token: { x0: number; x1: number; y0: number; y1: number } | null = null;
  let nextX = right;
  let reason = '';
  let hadStar = false;
  if (gl.length > 0 && origRoot) {
    let startIdx = 0;
    const bandTop = Math.min(...gl.map((g) => g.y0));
    // Detect raised QWC asterisk '*' before root number (e.g. "*16")
    if (
      gl.length >= 2 &&
      gl[0].y1 < bandTop + 0.72 * (baseline - bandTop) &&
      gl[1].y1 >= baseline - 0.15 * (baseline - bandTop) &&
      gl[0].x0 - left <= 0.08 * (right - left)
    ) {
      startIdx = 1;
      hadStar = true;
    }

    const g0 = gl[startIdx];
    const H = g0.y1 - g0.y0;
    const descends = g0.y1 > baseline + Math.max(2, 0.12 * H);
    const nearLeft = g0.x0 - left <= 0.08 * (right - left);
    if (descends) {
      reason = 'first glyph descends below baseline (paren => subpart)';
    } else if (!nearLeft) {
      reason = 'first glyph not in left margin';
    } else if (H < 0.45 * (baseline - bandTop)) {
      reason = 'first glyph too small for a root number';
    } else {
      let end = startIdx;
      for (let i = startIdx + 1; i < gl.length; i++) {
        const prev = gl[end];
        const g = gl[i];
        const gap = g.x0 - prev.x1;
        const gh = g.y1 - g.y0;
        const gw = g.x1 - g.x0;
        const digitLike = gh >= 0.78 * H && gh <= 1.2 * H && g.y1 <= baseline + 0.12 * H;
        // Include at most one trailing '.' (Math) or ':' (Chem) and stop immediately after it.
        const punct = gh <= 0.85 * H && gw <= 0.45 * H && gap <= 0.55 * H && g.y1 <= baseline + 0.12 * H;
        if (gap <= 0.55 * H && digitLike) {
          end = i;
        } else if (punct) {
          end = i;
          break;
        } else {
          break;
        }
      }
      const slice = gl.slice(startIdx, end + 1);
      const tok = {
        x0: slice[0].x0,
        x1: slice[slice.length - 1].x1,
        y0: Math.min(...slice.map((g) => g.y0)),
        y1: Math.max(...slice.map((g) => g.y1)),
      };
      nextX = end + 1 < gl.length ? gl[end + 1].x0 : Math.min(right, tok.x1 + Math.floor(H * 0.8) + 40);

      // Width gate against rendered original number (+ optional '.'/':').
      const ctxM = document.createElement('canvas').getContext('2d');
      let widthOk = false;
      let debugW = '';
      if (ctxM) {
        const fs = fitFontSize(ctxM, family, H);
        ctxM.font = `bold ${fs}px ${family}`;
        const tw = tok.x1 - tok.x0;
        const cands = [origRoot, `${origRoot}.`, `${origRoot}:`];
        const iws = cands.map((c) => Math.round(inkWidth(ctxM, c).w));
        debugW = `tw=${tw} H=${H} start=${startIdx} tok=[${tok.x0},${tok.x1}] iws=${iws.join(',')}`;
        for (const iw of iws) {
          if (iw > 0 && tw >= 0.45 * iw && tw <= 1.55 * iw) {
            widthOk = true;
            break;
          }
        }
      }
      if (!widthOk) reason = `token width does not match original root number (${debugW})`;
      else token = tok;
    }
  } else {
    reason = gl.length === 0 ? 'no glyphs in left zone' : 'no original root number';
  }

  const textStartX = token
    ? nextX
    : gl.length > 0
      ? gl[0].x0
      : left + Math.floor(0.06 * (right - left));
  const bodyMetrics = measureBodyLineMetrics(p, Math.max(left, textStartX), right, band);
  const uniformH = computeUniformDigitH(p.w, layout, bodyMetrics?.capH ?? null);
  const drawBaseline = bodyMetrics ? bodyMetrics.baseline : token ? token.y1 : baseline;

  const out = makeCanvas(p.w, p.h);
  if (!out) return { canvas: src, padLeft: 0, uniformH, firstBandY1: band.y1 };
  const { canvas, ctx } = out;
  ctx.drawImage(src, 0, 0);

  const minGap = Math.max(12, Math.round(0.45 * uniformH));

  if (token) {
    // Mask the entire root cluster (including QWC '*' when present) cleanly.
    const eraseX0 = Math.max(left + 1, (hadStar ? gl[0].x0 : token.x0) - 3);
    const eraseY0 = Math.max(0, Math.min(token.y0, hadStar ? gl[0].y0 : token.y0) - 3);
    const eraseX1 = Math.min(nextX - 2, token.x1 + 3);
    const eraseY1 = Math.min(p.h, Math.max(token.y1, drawBaseline) + 3);
    const bg = sampleBg(p, eraseX0 + 3, eraseY0 + 3, eraseX1 - 3, eraseY1 - 3);
    const ink = sampleInk(p, token.x0, token.y0, token.x1, token.y1);
    ctx.fillStyle = bg;
    ctx.fillRect(eraseX0, eraseY0, Math.max(1, eraseX1 - eraseX0), Math.max(1, eraseY1 - eraseY0));

    const drawLabel = hadStar ? `*${label}` : label;
    const size = fitFontSize(ctx, family, uniformH);
    ctx.font = `bold ${size}px ${family}`;
    ctx.textBaseline = 'alphabetic';
    const iw = inkWidth(ctx, drawLabel);

    let drawX = hadStar ? gl[0].x0 : token.x0;
    let padLeft = 0;
    if (drawX + iw.w + minGap > nextX) {
      const deficit = Math.ceil(drawX + iw.w + minGap - nextX);
      const shift = Math.min(deficit, Math.max(0, drawX - (left + 2)));
      drawX -= shift;
      padLeft = Math.max(0, deficit - shift);
    }

    if (padLeft > 0) {
      const padded = makeCanvas(p.w + padLeft, p.h);
      if (!padded) return { canvas, padLeft: 0, uniformH, firstBandY1: band.y1 };
      padded.ctx.drawImage(canvas, padLeft, 0);
      padded.ctx.font = `bold ${size}px ${family}`;
      padded.ctx.textBaseline = 'alphabetic';
      padded.ctx.fillStyle = ink;
      padded.ctx.fillText(drawLabel, drawX + iw.left, drawBaseline);
      reports.push({
        id,
        kind: 'qp-renumber',
        ok: true,
        note: `replaced root ${hadStar ? '*' : ''}${origRoot} -> ${drawLabel} (uniformH=${uniformH}, padLeft=${padLeft})`,
        bbox: [drawX, drawBaseline - uniformH, iw.w, uniformH],
      });
      return { canvas: padded.canvas, padLeft, uniformH, firstBandY1: band.y1 };
    }

    ctx.fillStyle = ink;
    ctx.fillText(drawLabel, drawX + iw.left, drawBaseline);
    reports.push({
      id,
      kind: 'qp-renumber',
      ok: true,
      note: `replaced root ${hadStar ? '*' : ''}${origRoot} -> ${drawLabel} (uniformH=${uniformH})`,
      bbox: [drawX, drawBaseline - uniformH, iw.w, uniformH],
    });
    return { canvas, padLeft: 0, uniformH, firstBandY1: band.y1 };
  }

  // Fallback: crop starts without a root number (e.g. indented body text or subpart "(a)")
  // Draw k at the exact same uniform size and body-text baseline in the left margin.
  const size = fitFontSize(ctx, family, uniformH);
  ctx.font = `bold ${size}px ${family}`;
  const iw = inkWidth(ctx, label);
  const firstX = textStartX;
  let x = Math.max(left + 2, defaultRootX(layout, p.w));
  let padLeft = 0;
  if (x + iw.w + minGap > firstX) {
    const deficit = Math.ceil(x + iw.w + minGap - firstX);
    const shift = Math.min(deficit, Math.max(0, x - (left + 2)));
    x -= shift;
    padLeft = Math.max(0, deficit - shift);
  }
  if (padLeft > 0) {
    const padded = makeCanvas(p.w + padLeft, p.h);
    if (!padded) return { canvas, padLeft: 0, uniformH, firstBandY1: band.y1 };
    padded.ctx.drawImage(canvas, padLeft, 0);
    padded.ctx.font = `bold ${size}px ${family}`;
    padded.ctx.textBaseline = 'alphabetic';
    padded.ctx.fillStyle = '#231F20';
    padded.ctx.fillText(label, x + iw.left, drawBaseline);
    reports.push({
      id,
      kind: 'qp-renumber',
      ok: true,
      note: `no root number (${reason}); drew ${label} in padded margin (uniformH=${uniformH})`,
      bbox: [x, drawBaseline - uniformH, iw.w, uniformH],
    });
    return { canvas: padded.canvas, padLeft, uniformH, firstBandY1: band.y1 };
  }
  ctx.fillStyle = '#231F20';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(label, x + iw.left, drawBaseline);
  reports.push({
    id,
    kind: 'qp-renumber',
    ok: true,
    note: `no root number (${reason}); drew ${label} in left margin (uniformH=${uniformH})`,
    bbox: [x, drawBaseline - uniformH, iw.w, uniformH],
  });
  return { canvas, padLeft: 0, uniformH, firstBandY1: band.y1 };
}

/**
 * Scans below the first text band for repeated mid-image continuation root numbers in the
 * left margin beside an indented subpart label (e.g. "18 (c)", "20 (a)", "3 (b)") and
 * whites out only the repeated root number while keeping the subpart label untouched.
 */
function eraseContinuationNumbers(
  canvas: HTMLCanvasElement,
  q: QuestionItem,
  layout: PaperLayout,
  firstBandY1: number,
  uniformH: number,
  padLeft: number,
  reports: PrepReport[]
): void {
  const p = getPix(canvas);
  const ctx = canvas.getContext('2d');
  const origRoot = getOriginalRoot(q);
  if (!p || !ctx || !origRoot || firstBandY1 <= 0) return;

  const { left: rawLeft, right } = contentRange(p);
  const left = Math.max(rawLeft, padLeft);
  const W = right - left;
  if (W <= 0) return;

  const minBandH = Math.round(0.5 * uniformH);
  const maxBandH = Math.round(2.4 * uniformH);
  const bands = rowBands(p, left, right, firstBandY1 + 4, p.h, 150, 3).filter((b) => {
    const bh = b.y1 - b.y0;
    return bh >= minBandH && bh <= maxBandH;
  });
  if (bands.length === 0) return;

  const ctxM = document.createElement('canvas').getContext('2d');
  if (!ctxM) return;
  const family = fontFamilyFor(layout);

  for (const b of bands) {
    const gl = glyphs(p, left, left + Math.floor(0.24 * W), b.y0, b.y1, 150);
    if (gl.length < 2) continue;

    const bodyMetrics = measureBodyLineMetrics(p, left + Math.floor(0.055 * W), right, b);
    const lineBaseline = bodyMetrics
      ? bodyMetrics.baseline
      : bandBaseline(p, left, right, b, 150).baseline;

    let startIdx = 0;
    let hadStar = false;
    if (
      gl.length >= 3 &&
      gl[0].y1 < b.y0 + 0.65 * (lineBaseline - b.y0) &&
      gl[1].y1 >= lineBaseline - 0.15 * uniformH
    ) {
      startIdx = 1;
      hadStar = true;
    }

    const g0 = gl[startIdx];
    if (g0.x0 - left > 0.045 * W) continue;

    const H = g0.y1 - g0.y0;
    if (H < 0.72 * uniformH || H > 1.28 * uniformH) continue;
    if (g0.y1 > lineBaseline + Math.max(2, 0.12 * H)) continue;

    // Assemble candidate root digits (up to origRoot.length digits + optional single '.' or ':')
    let end = startIdx;
    let digits = 1;
    for (let i = startIdx + 1; i < gl.length; i++) {
      const prev = gl[end];
      const g = gl[i];
      const gap = g.x0 - prev.x1;
      const gh = g.y1 - g.y0;
      const gw = g.x1 - g.x0;
      const digitLike = gh >= 0.78 * H && gh <= 1.22 * H && g.y1 <= lineBaseline + 0.12 * H;
      const punct = gh <= 0.85 * H && gw <= 0.45 * H && gap <= 0.5 * H && g.y1 <= lineBaseline + 0.12 * H;
      if (digits < origRoot.length && gap <= 0.5 * H && digitLike) {
        end = i;
        digits++;
      } else if (punct) {
        end = i;
        break;
      } else {
        break;
      }
    }

    const nextIdx = end + 1;
    if (nextIdx >= gl.length) continue;

    const slice = gl.slice(startIdx, end + 1);
    const tok = {
      x0: slice[0].x0,
      x1: slice[slice.length - 1].x1,
      y0: Math.min(...slice.map((g) => g.y0)),
      y1: Math.max(...slice.map((g) => g.y1)),
    };

    // Column-gap gate: must have real margin separation before the subpart label
    if (gl[nextIdx].x0 - tok.x1 < 0.45 * H) continue;

    // Subpart-label gate: opening '(' + 1..4 letters + closing ')'
    let pIdx = nextIdx;
    if (
      pIdx + 1 < gl.length &&
      gl[pIdx].y1 < b.y0 + 0.65 * (lineBaseline - b.y0)
    ) {
      pIdx++;
    }
    const isParen = (g: Glyph) =>
      g.y1 - g.y0 >= 1.05 * H && g.x1 - g.x0 <= 0.48 * H && g.y1 >= lineBaseline + 2;
    if (pIdx >= gl.length || !isParen(gl[pIdx])) continue;

    let closeIdx = -1;
    const maxClose = Math.min(gl.length - 1, pIdx + 5);
    for (let ci = pIdx + 2; ci <= maxClose; ci++) {
      let tight = true;
      for (let j = pIdx + 1; j <= ci; j++) {
        if (gl[j].x0 - gl[j - 1].x1 > 0.45 * H) {
          tight = false;
          break;
        }
      }
      if (!tight) break;
      if (isParen(gl[ci])) {
        closeIdx = ci;
        break;
      }
    }
    if (closeIdx < 0) continue;

    // Original root width gate
    const fs = fitFontSize(ctxM, family, H);
    ctxM.font = `bold ${fs}px ${family}`;
    const tw = tok.x1 - tok.x0;
    let widthOk = false;
    for (const cand of [origRoot, `${origRoot}.`, `${origRoot}:`]) {
      const iw = inkWidth(ctxM, cand).w;
      if (iw > 0 && tw >= 0.45 * iw && tw <= 1.55 * iw) {
        widthOk = true;
        break;
      }
    }
    if (!widthOk) continue;

    // Erase ONLY the repeated continuation number (never touching the subpart label)
    const eraseX0 = Math.max(left, (hadStar ? gl[0].x0 : tok.x0) - 3);
    const eraseX1 = Math.min(gl[nextIdx].x0 - 2, tok.x1 + 3);
    const eraseY0 = Math.max(0, Math.min(tok.y0, hadStar ? gl[0].y0 : tok.y0) - 3);
    const eraseY1 = Math.min(p.h, tok.y1 + 3);
    ctx.fillStyle = sampleBg(p, eraseX0 + 3, eraseY0 + 3, eraseX1 - 3, eraseY1 - 3);
    ctx.fillRect(eraseX0, eraseY0, Math.max(1, eraseX1 - eraseX0), Math.max(1, eraseY1 - eraseY0));

    reports.push({
      id: q.id,
      kind: 'qp-cont-erase',
      ok: true,
      note: `erased continuation root ${origRoot} at y=${b.y0}`,
      bbox: [eraseX0, eraseY0, eraseX1 - eraseX0, eraseY1 - eraseY0],
    });
  }
}

/**
 * Full QP prep: strip baked totals/rules, crop, renumber, erase continuation root numbers.
 * Returns a new canvas plus footer hints.
 */
export function prepareQuestionCanvas(src: HTMLCanvasElement, q: QuestionItem, k: number): QpPrepResult {
  const reports: PrepReport[] = [];
  const layout = getPaperLayout(q);
  const p = getPix(src);
  let work = src;
  let rightXpx: number | null = null;
  let capHeightPx: number | null = null;

  if (p) {
    const { left, right } = contentRange(p);
    const strip = detectBakedTotals(p, left, right);
    reports.push({ id: q.id, kind: 'qp-total', ok: strip.found, note: strip.note });
    if (strip.found && strip.cropBottom < p.h) {
      const cropped = makeCanvas(p.w, strip.cropBottom);
      if (cropped) {
        cropped.ctx.drawImage(src, 0, 0, p.w, strip.cropBottom, 0, 0, p.w, strip.cropBottom);
        work = cropped.canvas;
      }
    }
    rightXpx = strip.rightXpx;
    capHeightPx = strip.capHeightPx;
  }

  const { canvas, padLeft, uniformH, firstBandY1 } = renumberQp(work, q, layout, k, reports);
  if (rightXpx !== null) rightXpx += padLeft;

  eraseContinuationNumbers(canvas, q, layout, firstBandY1, uniformH, padLeft, reports);

  if (capHeightPx === null) {
    capHeightPx = uniformH;
  }

  pushDebug(reports);
  return { canvas, footerHint: { rightXpx, capHeightPx }, reports };
}

// ---------------------------------------------------------------------------
// MS: renumber
// ---------------------------------------------------------------------------

function findVerticalRules(p: Pix, maxY: number): number[] {
  const xs: number[] = [];
  const scanH = Math.min(p.h, maxY);
  const minRun = Math.min(90, Math.floor(scanH * 0.4));
  for (let x = 0; x < p.w; x++) {
    let run = 0;
    let best = 0;
    for (let y = 0; y < scanH; y++) {
      if (lum(p, x, y) < 150) {
        run++;
        if (run > best) best = run;
      } else {
        run = 0;
      }
    }
    if (best >= minRun) xs.push(x);
  }
  const rules: number[] = [];
  let groupStart = -1;
  let prev = -10;
  for (const x of xs) {
    if (x - prev > 4) {
      if (groupStart >= 0) rules.push(prev);
      groupStart = x;
    }
    prev = x;
  }
  if (groupStart >= 0) rules.push(prev);
  return rules;
}

export function prepareMarkSchemeCanvas(
  src: HTMLCanvasElement,
  q: QuestionItem,
  k: number
): { canvas: HTMLCanvasElement; reports: PrepReport[] } {
  const reports: PrepReport[] = [];
  const id = q.id;
  const fail = (note: string) => {
    reports.push({ id, kind: 'ms-renumber', ok: false, note });
    pushDebug(reports);
    return { canvas: src, reports };
  };
  const p = getPix(src);
  const origRoot = getOriginalRoot(q);
  if (!p || !origRoot) return fail('no pixel access or original root');

  const rules = findVerticalRules(p, 900);
  if (rules.length < 2) return fail('table vertical rules not found');
  const v0 = rules[0];
  // Pick the first rule after v0 that gives a plausible column-1 width (>= 4% of image width).
  const v1 = rules.find((r, idx) => idx > 0 && r - v0 >= p.w * 0.04);
  if (v1 === undefined) return fail('column 1 right border not found');
  const colW = v1 - v0;
  if (colW > p.w * 0.25) return fail(`column 1 width implausible (${colW}px)`);

  const cx0 = v0 + 3;
  const cx1 = v1 - 2;
  const layout = getPaperLayout(q);
  const family = SERIF_BOLD;
  const ctxM = document.createElement('canvas').getContext('2d');
  if (!ctxM) return fail('no 2d context');

  // Scan top bands in column 1; skip horizontal rules and the header ("Question" / "Number").
  const bands = rowBands(p, cx0, cx1, 0, p.h, 150, 3);
  const isRuleBand = (b: Band) => b.y1 - b.y0 <= 8 && longestRun(p, cx0, cx1, b, 150) >= 0.85 * (cx1 - cx0);

  let matched: {
    band: Band;
    top: number;
    root: { x0: number; x1: number; y0: number; y1: number };
    suffix: { x0: number; x1: number; y0: number; y1: number } | null;
    fs: number;
    hadStar: boolean;
  } | null = null;
  let lastReason = 'no text bands in column 1';
  let skipUntilRule = false;
  let checked = 0;

  for (const b of bands) {
    if (isRuleBand(b)) {
      skipUntilRule = false;
      continue;
    }
    if (skipUntilRule) continue;
    if (++checked > 5) break;

    const bgLum = cellBgLuminance(p, cx0, cx1, b.y0, b.y1);
    if (bgLum < 244) {
      lastReason = 'shaded header band';
      continue;
    }
    const gl = glyphs(p, cx0, cx1, b.y0, b.y1, 150);
    if (gl.length === 0) continue;

    const { baseline, top } = bandBaseline(p, cx0, cx1, b, 150, 0.15);
    let startIdx = 0;
    let hadStar = false;
    if (
      gl.length >= 2 &&
      gl[0].y1 < top + 0.72 * (baseline - top) &&
      gl[1].y1 >= baseline - 0.15 * (baseline - top)
    ) {
      startIdx = 1;
      hadStar = true;
    }

    const H = gl[startIdx].y1 - gl[startIdx].y0;
    if (gl[startIdx].y1 > baseline + Math.max(3, 0.15 * H)) {
      // e.g. 'Q' of unshaded "Question" header -> skip until the rule below "Number"
      skipUntilRule = true;
      lastReason = 'first glyph descends below baseline';
      continue;
    }
    // Unshaded "Question" / "Number" lines are wide multi-letter words without '(' or digits.
    const span = gl[gl.length - 1].x1 - gl[0].x0;
    const hasTallThinParen = gl.some((g) => g.y1 - g.y0 >= H * 0.95 && g.x1 - g.x0 <= H * 0.42);
    if (gl.length >= 5 && span > 0.55 * colW && !hasTallThinParen) {
      skipUntilRule = true;
      lastReason = 'header text band';
      continue;
    }

    const n = origRoot.length;
    if (gl.length - startIdx < n) {
      lastReason = 'fewer glyphs than original root digits';
      continue;
    }

    const rootGlyphs = gl.slice(startIdx, startIdx + n);
    const root = {
      x0: rootGlyphs[0].x0,
      x1: rootGlyphs[n - 1].x1,
      y0: Math.min(...rootGlyphs.map((g) => g.y0)),
      y1: Math.max(...rootGlyphs.map((g) => g.y1)),
    };

    const fs = fitFontSize(ctxM, family, H);
    ctxM.font = `bold ${fs}px ${family}`;
    const iwOrig = inkWidth(ctxM, origRoot).w;
    const tw = root.x1 - root.x0;
    if (!(tw >= 0.48 * iwOrig && tw <= 1.5 * iwOrig)) {
      lastReason = `root width ${tw}px vs expected ${iwOrig.toFixed(1)}px`;
      continue;
    }

    const suffixGlyphs = gl.slice(startIdx + n);
    const suffix = suffixGlyphs.length > 0
      ? {
          x0: suffixGlyphs[0].x0,
          x1: suffixGlyphs[suffixGlyphs.length - 1].x1,
          y0: Math.min(...suffixGlyphs.map((g) => g.y0)),
          y1: Math.max(...suffixGlyphs.map((g) => g.y1)),
        }
      : null;

    matched = { band: b, top, root, suffix, fs, hadStar };
    break;
  }

  if (!matched) return fail(lastReason);

  const { top, root, suffix, fs, hadStar } = matched;
  const labelX0 = root.x0;
  const labelX1 = suffix ? suffix.x1 : root.x1;
  const labelCenter = (labelX0 + labelX1) / 2;
  const colCenter = (v0 + v1) / 2;
  const centered = labelX0 - v0 > 0.2 * colW && Math.abs(labelCenter - colCenter) < 0.12 * colW;

  const out = makeCanvas(p.w, p.h);
  if (!out) return fail('canvas allocation failed');
  const { canvas, ctx } = out;
  ctx.drawImage(src, 0, 0);

  const yTop = Math.min(root.y0, suffix ? suffix.y0 : root.y0, top) - 3;
  const yBot = Math.max(root.y1, suffix ? suffix.y1 : root.y1) + 3;
  const bg = sampleBg(p, labelX0, yTop, labelX1, yBot);
  const ink = sampleInk(p, root.x0, root.y0, root.x1, root.y1);

  let suffixImg: HTMLCanvasElement | null = null;
  if (suffix) {
    const sw = suffix.x1 - suffix.x0;
    const sh = yBot - yTop;
    const tmp = makeCanvas(sw, sh);
    if (tmp) {
      tmp.ctx.drawImage(src, suffix.x0, yTop, sw, sh, 0, 0, sw, sh);
      suffixImg = tmp.canvas;
    }
  }

  ctx.fillStyle = bg;
  ctx.fillRect(Math.max(v0 + 3, labelX0 - 3), yTop, Math.min(cx1, labelX1 + 3) - Math.max(v0 + 3, labelX0 - 3), yBot - yTop);

  const label = String(k);
  ctx.font = `bold ${fs}px ${family}`;
  ctx.textBaseline = 'alphabetic';
  const iwNew = inkWidth(ctx, label);
  const gap = suffix ? Math.max(2, suffix.x0 - root.x1) : 0;
  const suffixW = suffix ? suffix.x1 - suffix.x0 : 0;
  const totalNew = iwNew.w + gap + suffixW;
  let newX0 = labelX0;
  if (centered && !hadStar) newX0 = Math.round(labelCenter - totalNew / 2);
  newX0 = Math.max(v0 + 4, newX0);

  ctx.fillStyle = ink;
  ctx.fillText(label, newX0 + iwNew.left, root.y1);
  if (suffixImg) {
    ctx.drawImage(suffixImg, Math.round(newX0 + iwNew.w + gap), yTop);
  }

  reports.push({
    id,
    kind: 'ms-renumber',
    ok: true,
    note: `replaced root ${hadStar ? '*' : ''}${origRoot} -> ${hadStar ? '*' : ''}${label}${suffix ? ' (suffix kept)' : ''}${centered ? ' [centered]' : ''} layout=${layout}`,
    bbox: [labelX0, yTop, labelX1 - labelX0, yBot - yTop],
  });
  pushDebug(reports);
  return { canvas, reports };
}
