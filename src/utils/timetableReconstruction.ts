import type { OcrResult, OcrResultItem } from '@paddleocr/paddleocr-js';
import type { DayId } from '@/types';
import type { EditableTimetableData } from '@/app/components/TimetableEditablePreview';

const DAY_ORDER: DayId[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const DAY_PATTERN: Record<string, DayId> = {
  MON: 'Mon', MONDAY: 'Mon',
  TUE: 'Tue', TUES: 'Tue', TUESDAY: 'Tue',
  WED: 'Wed', WEDNESDAY: 'Wed',
  THU: 'Thu', THUR: 'Thu', THURSDAY: 'Thu',
  FRI: 'Fri', FRIDAY: 'Fri',
  SAT: 'Sat', SATURDAY: 'Sat',
  SUN: 'Sun', SUNDAY: 'Sun',
};

interface Positioned {
  item: OcrResultItem;
  x: number;
  y: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

function positionItem(item: OcrResultItem, sx: number, sy: number): Positioned {
  const xs = item.poly.map(([x]) => x * sx);
  const ys = item.poly.map(([, y]) => y * sy);
  const left = Math.min(...xs);
  const right = Math.max(...xs);
  const top = Math.min(...ys);
  const bottom = Math.max(...ys);
  return { item, x: (left + right) / 2, y: (top + bottom) / 2, left, right, top, bottom };
}

/** OCR boxes in the pixel space of the ImageData (handles a scaled OCR input). */
function toPositioned(result: OcrResult, image: ImageData): Positioned[] {
  const srcW = result.image?.width || image.width;
  const srcH = result.image?.height || image.height;
  const sx = image.width / srcW;
  const sy = image.height / srcH;
  return result.items
    .filter((item) => item.text.trim().length > 0)
    .map((item) => positionItem(item, sx, sy));
}

function normalizeText(value: string): string {
  return value.toUpperCase().replace(/\s+/g, ' ').trim();
}

function findDay(text: string): DayId | null {
  const normalized = normalizeText(text).replace(/[^A-Z]/g, '');
  return DAY_PATTERN[normalized] ?? null;
}

function cleanSubjectText(value: string): string {
  let text = normalizeText(value);

  // Teacher initials and other parenthetical annotations.
  text = text.replace(/\([^)]*\)/g, ' ');

  // Room / lab-location suffixes, including common OCR misreads (LAB-1 -> LABI, LAD-1).
  text = text.replace(/\bU\s*-?\s*\d+[A-Z]?\b/g, ' ');
  text = text.replace(/\bLA[BD]\s*-?\s*[1I]\b/g, ' ');
  text = text.replace(/\bLAB\s*-?\s*\d+[A-Z]?\b/g, ' ');

  // Standalone room numbers and dangling fragments such as "1-".
  text = text.replace(/\b\d{3,4}\b/g, ' ');
  text = text.replace(/\s\d?\s*-\s*$/g, ' ');

  // Small, safe OCR corrections.
  text = text.replace(/^1(?=[A-Z])/, 'I'); // 1OT -> IOT
  text = text.replace(/\b[O0]E-?[1I]\b/g, 'OE-I');

  // Empty cells ("---", "—", ".") and stray symbols.
  text = text.replace(/^[\s\-–—_.=]+$/, '');

  text = text.replace(/\s+/g, ' ').trim();
  return text.replace(/[^A-Z]/g, '').length < 2 ? '' : text;
}

/* ------------------------------------------------------------------ */
/* Grid detection                                                      */
/*  - OCR boxes (text, digits, labels) are masked out of line search   */
/*  - lines are found by local contrast, so thin and thick both work   */
/*  - the search area is built from the weekday + period-number anchors*/
/* ------------------------------------------------------------------ */

// Contrast levels tried from strongest (real borders only) to faintest.
const CONTRAST_LEVELS = [90, 60, 35];
const HLINE_RATIO = 0.5;  // share of visible pixels in a row that must be line
const VEDGE_RATIO = 0.85; // same for a column divider in the header row
const SEP_RATIO = 0.75;   // same for a divider inside a body row

interface GrayImage {
  width: number;
  height: number;
  gray: Uint8Array;
}

interface Layers {
  width: number;
  height: number;
  ink: Uint8Array;  // 1 = pixel is clearly darker than its surroundings
  mask: Uint8Array; // 1 = pixel is under OCR text, ignored
}

export interface GridCell {
  day: DayId;
  start: number; // 0-based period index, inclusive
  end: number;   // 0-based period index, inclusive
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface GridAnalysis {
  cells: GridCell[];
  periodCount: number;
  header: { top: number; bottom: number };
  colEdges: number[];
  rowEdges: number[];
  table: Rect;
  searchRegion: Rect;
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const m = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[m] : (sorted[m - 1] + sorted[m]) / 2;
}

/** Group sorted values that are within `gap` of each other into one averaged value. */
function cluster(values: number[], gap: number): number[] {
  const out: number[] = [];
  let run: number[] = [];
  const avg = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
  for (const v of values) {
    if (run.length && v - run[run.length - 1] > gap) {
      out.push(avg(run));
      run = [];
    }
    run.push(v);
  }
  if (run.length) out.push(avg(run));
  return out;
}

function toGray(img: ImageData): GrayImage {
  const { width, height, data } = img;
  const gray = new Uint8Array(width * height);
  let sum = 0;
  for (let i = 0, p = 0; p < gray.length; i += 4, p += 1) {
    const v = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
    gray[p] = v;
    sum += v;
  }
  // Dark-mode screenshot: flip so that lines are still the dark thing.
  if (sum / gray.length < 100) {
    for (let p = 0; p < gray.length; p += 1) gray[p] = 255 - gray[p];
  }
  return { width, height, gray };
}

/** A pixel is "ink" if it is at least `delta` darker than the average around it. */
function buildInk(img: GrayImage, radius: number, delta: number): Uint8Array {
  const { width: w, height: h, gray } = img;
  const sw = w + 1;
  const integral = new Float64Array(sw * (h + 1));

  for (let y = 0; y < h; y += 1) {
    let rowSum = 0;
    for (let x = 0; x < w; x += 1) {
      rowSum += gray[y * w + x];
      integral[(y + 1) * sw + (x + 1)] = integral[y * sw + (x + 1)] + rowSum;
    }
  }

  const ink = new Uint8Array(w * h);
  for (let y = 0; y < h; y += 1) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(h - 1, y + radius);
    for (let x = 0; x < w; x += 1) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(w - 1, x + radius);
      const area = (x1 - x0 + 1) * (y1 - y0 + 1);
      const sum =
        integral[(y1 + 1) * sw + (x1 + 1)] -
        integral[y0 * sw + (x1 + 1)] -
        integral[(y1 + 1) * sw + x0] +
        integral[y0 * sw + x0];
      if (gray[y * w + x] < sum / area - delta) ink[y * w + x] = 1;
    }
  }
  return ink;
}

function buildMask(width: number, height: number, boxes: Positioned[], pad: number): Uint8Array {
  const mask = new Uint8Array(width * height);
  for (const b of boxes) {
    const x0 = Math.max(0, Math.floor(b.left - pad));
    const x1 = Math.min(width - 1, Math.ceil(b.right + pad));
    const y0 = Math.max(0, Math.floor(b.top - pad));
    const y1 = Math.min(height - 1, Math.ceil(b.bottom + pad));
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) mask[y * width + x] = 1;
    }
  }
  return mask;
}

/** Share of visible (unmasked) pixels in row y, between x0 and x1, that are line ink. */
function hLineScore(L: Layers, y: number, x0: number, x1: number): number {
  if (y < 1 || y > L.height - 2) return 0;
  let counted = 0;
  let dark = 0;
  for (let x = x0; x <= x1; x += 1) {
    const i = y * L.width + x;
    if (L.mask[i]) continue;
    counted += 1;
    if (L.ink[i] || L.ink[i - L.width] || L.ink[i + L.width]) dark += 1;
  }
  return counted >= (x1 - x0 + 1) * 0.4 ? dark / counted : 0;
}

/** Visible share (coverage) and ink share (ratio) of pixel column x between y0 and y1. */
function vLineScore(
  L: Layers,
  x: number,
  y0: number,
  y1: number,
): { ratio: number; coverage: number } {
  if (x < 1 || x > L.width - 2 || y1 < y0) return { ratio: 0, coverage: 0 };
  let counted = 0;
  let dark = 0;
  for (let y = y0; y <= y1; y += 1) {
    const i = y * L.width + x;
    if (L.mask[i]) continue;
    counted += 1;
    if (L.ink[i] || L.ink[i - 1] || L.ink[i + 1]) dark += 1;
  }
  return {
    ratio: counted ? dark / counted : 0,
    coverage: counted / (y1 - y0 + 1),
  };
}

/** Convenience: turn the uploaded file into ImageData for reconstructTimetable. */
export async function getImageData(source: Blob): Promise<ImageData> {
  const bitmap = await createImageBitmap(source);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is unavailable.');
  ctx.drawImage(bitmap, 0, 0);
  return ctx.getImageData(0, 0, bitmap.width, bitmap.height);
}

export function analyzeGrid(result: OcrResult, image: ImageData): GridAnalysis {
  const positioned = toPositioned(result, image);
  if (!positioned.length) throw new Error('No text was detected in the image.');

  // Everything below is measured in "text heights", so resolution does not matter.
  const horizontal = positioned.filter((p) => p.right - p.left >= p.bottom - p.top);
  const textH =
    median((horizontal.length ? horizontal : positioned).map((p) => p.bottom - p.top)) || 10;

  /* ---- Anchor 1: weekday labels (one column, stacked) ---- */
  const allDays = positioned.filter((p) => findDay(p.item.text));
  if (!allDays.length) {
    throw new Error(
      'Could not identify weekday labels. Make sure the timetable includes visible day names.',
    );
  }
  const dayX = median(allDays.map((p) => p.x));
  const dayW = median(allDays.map((p) => p.right - p.left));
  const dayItems = allDays
    .filter((p) => Math.abs(p.x - dayX) <= Math.max(textH * 3, dayW))
    .sort((a, b) => a.y - b.y);

  const yLabels = dayItems.map((d) => d.y);
  const rowH = yLabels.length > 1
    ? median(yLabels.slice(1).map((y, i) => y - yLabels[i]))
    : textH * 3;
  const firstY = yLabels[0];
  const lastY = yLabels[yLabels.length - 1];
  const dayLeft = Math.min(...dayItems.map((d) => d.left));
  const dayRight = median(dayItems.map((d) => d.right));

  /* ---- Anchor 2: period numbers (one row, right of the day column, above Mon) ---- */
  const digitCandidates = positioned.filter(
    (p) =>
      /^\d{1,2}$/.test(p.item.text.trim()) &&
      p.left >= dayRight - textH * 0.5 &&   // excludes spreadsheet row numbers on the left
      p.y < firstY - rowH * 0.3 &&
      p.y > firstY - rowH * 4,
  );
  if (digitCandidates.length < 2) {
    throw new Error(
      'Could not identify the timetable period headers. Please upload an image that clearly shows the period numbers.',
    );
  }

  const nearestY = Math.max(...digitCandidates.map((p) => p.y));
  const headerRow = digitCandidates
    .filter((p) => Math.abs(p.y - nearestY) <= textH * 0.8)
    .sort((a, b) => a.x - b.x);

  const digits: Positioned[] = [];
  for (const d of headerRow) {
    if (!digits.some((e) => Math.abs(e.x - d.x) < textH)) digits.push(d);
  }
  if (digits.length < 2) {
    throw new Error('Could not identify the timetable period headers.');
  }

  const n = digits.length;
  const digitX = digits.map((d) => d.x);
  const headerY = median(digits.map((d) => d.y));
  const gapMed = median(digitX.slice(1).map((x, i) => x - digitX[i]));

  /* ---- Search area: only here are lines looked for ---- */
  const regionLeft = Math.max(1, Math.floor(dayLeft - textH));
  const regionRight = Math.min(
    image.width - 2,
    Math.ceil(digitX[n - 1] + Math.max(1.2 * gapMed, 3 * textH)),
  );
  const regionTop = Math.max(1, Math.floor(headerY - rowH * 2.5));
  const regionBottom = Math.min(image.height - 2, Math.ceil(lastY + rowH));
  const searchRegion: Rect = {
    left: regionLeft,
    top: regionTop,
    right: regionRight,
    bottom: regionBottom,
  };

  const gray = toGray(image);
  const radius = Math.min(20, Math.max(4, Math.round(textH * 0.8)));
  const mask = buildMask(image.width, image.height, positioned, 2);

  const build = (delta: number) => {
    const layers: Layers = {
      width: image.width,
      height: image.height,
      ink: buildInk(gray, radius, delta),
      mask,
    };
    let fallbacks = 0;

    /* Rows: snap each expected boundary to a real horizontal line. */
    const hHits: number[] = [];
    for (let y = regionTop; y <= regionBottom; y += 1) {
      if (hLineScore(layers, y, regionLeft, regionRight) >= HLINE_RATIO) hHits.push(y);
    }
    const hLines = cluster(hHits, 2);

    const snap = (target: number, lo: number, hi: number): number => {
      let found: number | null = null;
      for (const v of hLines) {
        if (v >= lo && v <= hi && (found === null || Math.abs(v - target) < Math.abs(found - target))) {
          found = v;
        }
      }
      if (found === null) {
        fallbacks += 1;
        return target;
      }
      return found;
    };

    const bounds: number[] = [snap(firstY - rowH / 2, firstY - 0.95 * rowH, firstY - 0.15 * rowH)];
    for (let i = 1; i < dayItems.length; i += 1) {
      const mid = (yLabels[i - 1] + yLabels[i]) / 2;
      const w = 0.4 * (yLabels[i] - yLabels[i - 1]);
      bounds.push(snap(mid, mid - w, mid + w));
    }
    bounds.push(snap(lastY + rowH / 2, lastY + 0.15 * rowH, lastY + 0.95 * rowH));

    const half = Math.max(bounds[0] - headerY, textH);
    const headerTop = snap(headerY - half, headerY - 1.9 * half, headerY - 0.4 * half);

    /* Columns: vertical dividers in the header row, with text masked out. */
    const padH = Math.max(1, Math.round((bounds[0] - headerTop) * 0.12));
    const ya = Math.round(headerTop + padH);
    const yb = Math.round(bounds[0] - padH);
    const vHits: number[] = [];
    for (let x = regionLeft; x <= regionRight; x += 1) {
      const s = vLineScore(layers, x, ya, yb);
      if (s.coverage >= 0.35 && s.ratio >= VEDGE_RATIO) vHits.push(x);
    }
    const edges = cluster(vHits, 3);

    // Each header number gets the divider on its left and the divider on its right.
    const L: number[] = [];
    const R: number[] = [];
    for (let k = 0; k < n; k += 1) {
      const x = digitX[k];
      const prev = k > 0 ? digitX[k - 1] : x - 1.5 * gapMed;
      const next = k < n - 1 ? digitX[k + 1] : x + 1.5 * gapMed;
      const leftEdges = edges.filter((e) => e > prev && e < x);
      const rightEdges = edges.filter((e) => e > x && e < next);

      if (leftEdges.length) {
        L.push(leftEdges[leftEdges.length - 1]);
      } else {
        L.push(x - gapMed / 2);
        fallbacks += 1;
      }
      if (rightEdges.length) {
        R.push(rightEdges[0]);
      } else {
        R.push(x + gapMed / 2);
        fallbacks += 1;
      }
    }

    // Two neighbouring period columns touch unless something (lunch) sits between them.
    const touchTol = Math.max(4, textH * 0.5);
    const contiguous: boolean[] = [];
    for (let k = 0; k < n - 1; k += 1) contiguous.push(L[k + 1] - R[k] <= touchTol);

    /* Rows x columns: is the divider between neighbours drawn in this row? */
    const sepPresent = (x: number, y0: number, y1: number): boolean => {
      for (let dx = -2; dx <= 2; dx += 1) {
        const s = vLineScore(layers, Math.round(x) + dx, y0, y1);
        if (s.coverage >= 0.3 && s.ratio >= SEP_RATIO) return true;
      }
      return false;
    };

    const cells: GridCell[] = [];
    let dividersChecked = 0;
    let dividersDrawn = 0;

    dayItems.forEach((d, r) => {
      const top = bounds[r];
      const bottom = bounds[r + 1];
      const padY = Math.max(2, Math.round((bottom - top) * 0.1));
      const y0 = Math.round(top) + padY;
      const y1 = Math.round(bottom) - padY;

      let i = 0;
      while (i < n) {
        let j = i;
        while (j + 1 < n && contiguous[j]) {
          dividersChecked += 1;
          if (sepPresent((R[j] + L[j + 1]) / 2, y0, y1)) {
            dividersDrawn += 1;
            break;
          }
          j += 1;
        }
        cells.push({
          day: findDay(d.item.text)!,
          start: i,
          end: j,
          left: L[i],
          right: R[j],
          top,
          bottom,
        });
        i = j + 1;
      }
    });

    return { cells, bounds, headerTop, L, R, fallbacks, dividersChecked, dividersDrawn, delta };
  };

  // Strongest lines first; only go fainter if the strong ones do not form a full grid.
  let best: ReturnType<typeof build> | null = null;
  for (const delta of CONTRAST_LEVELS) {
    const built = build(delta);
    if (!best || built.fallbacks < best.fallbacks) best = built;
    if (built.fallbacks === 0) break;
  }
  const chosen = best!;

  if (chosen.dividersChecked > 0 && chosen.dividersDrawn === 0) {
    throw new Error(
      'No vertical grid lines were detected inside the timetable, so period durations cannot be determined.',
    );
  }

  console.info('[timetable] grid', {
    contrast: chosen.delta,
    missingLines: chosen.fallbacks,
    periods: n,
    textHeight: textH,
  });
  if (chosen.fallbacks > 0) {
    console.warn(
      `[timetable] ${chosen.fallbacks} expected grid line(s) were not found; their positions were estimated.`,
    );
  }

  const colEdges = Array.from(new Set([...chosen.L, ...chosen.R])).sort((a, b) => a - b);

  return {
    cells: chosen.cells,
    periodCount: n,
    header: { top: chosen.headerTop, bottom: chosen.bounds[0] },
    colEdges,
    rowEdges: chosen.bounds,
    table: {
      left: Math.min(chosen.L[0], dayLeft - textH),
      top: chosen.headerTop,
      right: chosen.R[n - 1],
      bottom: chosen.bounds[chosen.bounds.length - 1],
    },
    searchRegion,
  };
}

/** Debug helper: draw the detected grid on a canvas that already shows the image. */
export function drawGridOverlay(ctx: CanvasRenderingContext2D, grid: GridAnalysis): void {
  ctx.font = '10px sans-serif';

  // Search area (grey dashed)
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 3]);
  ctx.strokeStyle = 'rgba(120, 120, 120, 0.9)';
  const s = grid.searchRegion;
  ctx.strokeRect(s.left, s.top, s.right - s.left, s.bottom - s.top);
  ctx.setLineDash([]);

  // Detected timetable (orange)
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255, 140, 0, 1)';
  const t = grid.table;
  ctx.strokeRect(t.left, t.top, t.right - t.left, t.bottom - t.top);
  ctx.lineWidth = 1;

  // Row boundaries (purple)
  ctx.strokeStyle = 'rgba(150, 0, 200, 0.9)';
  for (const y of grid.rowEdges) {
    ctx.beginPath();
    ctx.moveTo(t.left, y);
    ctx.lineTo(t.right, y);
    ctx.stroke();
  }

  // Column dividers found in the header row (blue)
  ctx.strokeStyle = 'rgba(0, 0, 255, 0.9)';
  for (const x of grid.colEdges) {
    ctx.beginPath();
    ctx.moveTo(x, grid.header.top);
    ctx.lineTo(x, grid.header.bottom);
    ctx.stroke();
  }

  // Cells with their period span (green)
  ctx.strokeStyle = 'rgba(0, 160, 0, 0.9)';
  ctx.fillStyle = 'red';
  for (const c of grid.cells) {
    ctx.strokeRect(c.left + 1, c.top + 1, c.right - c.left - 2, c.bottom - c.top - 2);
    const label = c.start === c.end ? `P${c.start + 1}` : `P${c.start + 1}-${c.end + 1}`;
    ctx.fillText(label, c.left + 3, c.top + 10);
  }
}

/* ------------------------------------------------------------------ */
/* Reconstruction                                                      */
/* ------------------------------------------------------------------ */

function readingOrder(a: Positioned, b: Positioned): number {
  return Math.abs(a.y - b.y) > 6 ? a.y - b.y : a.x - b.x;
}

/**
 * Rebuild the timetable. Durations come from the pixel grid; OCR text is only
 * attached to each cell afterwards. `image` must be the same pixels given to OCR.
 */
export function reconstructTimetable(
  result: OcrResult,
  image: ImageData,
): EditableTimetableData {
  const grid = analyzeGrid(result, image);
  const periodCount = grid.periodCount;
  const positioned = toPositioned(result, image);

  const timetable = Object.fromEntries(
    DAY_ORDER.map((day) => [day, Array.from({ length: periodCount }, () => '')]),
  ) as Record<DayId, string[]>;

  let filled = 0;

  for (const cell of grid.cells) {
    const raw = positioned
      .filter(
        (p) =>
          p.x > cell.left && p.x < cell.right &&
          p.y > cell.top && p.y < cell.bottom,
      )
      .sort(readingOrder)
      .map((p) => p.item.text)
      .join(' ');

    const text = cleanSubjectText(raw);
    if (!text) continue;

    for (let p = cell.start; p <= cell.end; p += 1) {
      timetable[cell.day][p] = text;
    }
    filled += 1;
  }

  if (!filled) {
    throw new Error(
      'Weekdays were detected, but no timetable subjects could be assigned. Please use a clearer image.',
    );
  }

  const detectedDays = new Set(grid.cells.map((c) => c.day));

  const days = Object.fromEntries(
    DAY_ORDER.map((day) => [
      day,
      { totalPeriods: detectedDays.has(day) ? periodCount : 0 },
    ]),
  ) as EditableTimetableData['days'];

  const subjects = Array.from(
    new Set(DAY_ORDER.flatMap((day) => timetable[day]).filter(Boolean)),
  ).sort();

  return { days, timetable, subjects };
}