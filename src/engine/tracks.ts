import {
  CellBridge,
  CellData,
  CutDivider,
  FontParams,
  FontProject,
  LetterGlyph,
  LinkedSpan,
  Point,
  TrackType,
  WordmarkDoc,
  cellKey,
  parseCellKey,
} from '../types/gridType';

export interface SpanColumnMapping {
  span: LinkedSpan;
  letter: LetterGlyph;
  localCol: number;
}

export interface ResolvedWordmark {
  cols: number;
  colTracks: TrackType[];
  cells: Record<string, CellData>;
  bridges: CellBridge[];
  cuts: CutDivider[];
  linkedSpans: LinkedSpan[];
  colToSpanMap: Map<number, SpanColumnMapping>;
}

export interface CutGapInfo {
  x0: number;
  x1: number;
  gap: number;
  cut: CutDivider;
}

export interface GridLayout {
  colX0: number[];
  colX1: number[];
  colWidths: number[];
  rowY0: number[];
  rowY1: number[];
  rowHeights: number[];
  cutGaps: Map<number, CutGapInfo>;
  baselineY: number;
  vTan: number;
  hTan: number;
  totalWidth: number;
  totalHeight: number;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Resolves a wordmark's effective grid by expanding any LinkedSpans
 * from their referenced LetterGlyphs (single source of truth).
 */
export function resolveWordmarkGrid(
  font: FontProject,
  wordmark: WordmarkDoc
): ResolvedWordmark {
  const letterMap = new Map(font.letters.map((l) => [l.id, l]));
  const sortedSpans = [...wordmark.linkedSpans].sort((a, b) => a.startCol - b.startCol);

  const colTracks: TrackType[] = [];
  const cells: Record<string, CellData> = {};
  const bridges: CellBridge[] = [];
  const resolvedSpans: LinkedSpan[] = [];
  const colToSpanMap = new Map<number, SpanColumnMapping>();
  const oldColToNewCol = new Map<number, number>();

  // Build column-by-column mapping so linked letters with changed column counts still resolve cleanly
  let oldCol = 0;
  let spanIdx = 0;

  while (oldCol < wordmark.cols) {
    const span = spanIdx < sortedSpans.length ? sortedSpans[spanIdx] : undefined;
    if (span && oldCol === span.startCol) {
      const letter = letterMap.get(span.letterId);
      if (letter) {
        const newStart = colTracks.length;
        const effectiveSpan: LinkedSpan = {
          id: span.id,
          letterId: letter.id,
          startCol: newStart,
          colCount: letter.cols,
        };
        resolvedSpans.push(effectiveSpan);

        for (let lc = 0; lc < letter.cols; lc++) {
          const nc = colTracks.length;
          colTracks.push(letter.colTracks[lc] ?? 'cell');
          colToSpanMap.set(nc, { span: effectiveSpan, letter, localCol: lc });
        }

        for (let oc = span.startCol; oc < span.startCol + span.colCount; oc++) {
          const offset = Math.min(oc - span.startCol, Math.max(0, letter.cols - 1));
          oldColToNewCol.set(oc, newStart + offset);
        }
        // Map last covered column accurately for cuts right after the span
        const lastOld = span.startCol + span.colCount - 1;
        if (lastOld >= span.startCol) {
          oldColToNewCol.set(lastOld, newStart + letter.cols - 1);
        }

        for (const [k, cell] of Object.entries(letter.cells)) {
          const { c, r } = parseCellKey(k);
          if (c >= 0 && c < letter.cols && cell.shape !== 'empty') {
            cells[cellKey(newStart + c, r)] = { ...cell };
          }
        }

        for (const b of letter.bridges) {
          bridges.push({
            ...b,
            id: `${span.id}__${b.id}`,
            c1: newStart + b.c1,
            c2: newStart + b.c2,
          });
        }

        oldCol += Math.max(1, span.colCount);
        spanIdx++;
        continue;
      }
      spanIdx++;
    }

    const nc = colTracks.length;
    colTracks.push(wordmark.colTracks[oldCol] ?? 'cell');
    oldColToNewCol.set(oldCol, nc);
    oldCol++;
  }

  // Copy unlinked wordmark cells & bridges mapped to new indices
  const linkedCols = new Set(colToSpanMap.keys());
  for (const [k, cell] of Object.entries(wordmark.cells)) {
    const { c, r } = parseCellKey(k);
    const nc = oldColToNewCol.get(c);
    if (nc !== undefined && !linkedCols.has(nc) && cell.shape !== 'empty') {
      cells[cellKey(nc, r)] = { ...cell };
    }
  }

  for (const b of wordmark.bridges) {
    const nc1 = oldColToNewCol.get(b.c1);
    const nc2 = oldColToNewCol.get(b.c2);
    if (
      nc1 !== undefined &&
      nc2 !== undefined &&
      !linkedCols.has(nc1) &&
      !linkedCols.has(nc2)
    ) {
      bridges.push({ ...b, c1: nc1, c2: nc2 });
    }
  }

  const cuts: CutDivider[] = [];
  const seenCuts = new Set<number>();
  for (const cut of wordmark.cuts) {
    const mappedAfter = oldColToNewCol.get(cut.afterCol);
    if (
      mappedAfter !== undefined &&
      mappedAfter >= 0 &&
      mappedAfter < colTracks.length - 1 &&
      !seenCuts.has(mappedAfter)
    ) {
      seenCuts.add(mappedAfter);
      cuts.push({ afterCol: mappedAfter, kerningPct: cut.kerningPct });
    }
  }
  cuts.sort((a, b) => a.afterCol - b.afterCol);

  return {
    cols: colTracks.length,
    colTracks,
    cells,
    bridges,
    cuts,
    linkedSpans: resolvedSpans,
    colToSpanMap,
  };
}

function applyShiftToSegment(
  tracks: TrackType[],
  baseSizes: number[],
  shiftPct: number
): number[] {
  const sizes = [...baseSizes];
  if (Math.abs(shiftPct) < 1e-4) return sizes;

  const counterIndices: number[] = [];
  for (let i = 0; i < tracks.length; i++) {
    if (tracks[i] === 'counter') counterIndices.push(i);
  }

  if (counterIndices.length >= 2) {
    const m = counterIndices.length;
    for (let k = 0; k < m; k++) {
      const idx = counterIndices[k];
      const t = (k / (m - 1)) * 2 - 1; // -1 .. +1
      const factor = Math.max(0.15, 1 - t * (shiftPct / 100) * 0.85);
      sizes[idx] = Math.max(1, sizes[idx] * factor);
    }
  } else if (counterIndices.length === 1) {
    const ci = counterIndices[0];
    const beforeFactor = Math.max(0.2, 1 + (shiftPct / 100) * 0.6);
    const afterFactor = Math.max(0.2, 1 - (shiftPct / 100) * 0.6);
    for (let i = 0; i < tracks.length; i++) {
      if (tracks[i] === 'cell') {
        if (i < ci) sizes[i] = Math.max(1, sizes[i] * beforeFactor);
        else if (i > ci) sizes[i] = Math.max(1, sizes[i] * afterFactor);
      }
    }
  }

  return sizes;
}

/**
 * Computes non-uniform dual-track column/row coordinates, cut kerning gaps,
 * baseline position, and clamped affine shear tangents.
 */
export function computeGridLayout(
  params: FontParams,
  colTracks: TrackType[],
  cuts: CutDivider[],
  trackingPct: number
): GridLayout {
  const cols = colTracks.length;
  const rows = Math.max(1, params.rows);

  const rowTracks: TrackType[] = [];
  for (let r = 0; r < rows; r++) {
    rowTracks.push(params.rowTracks[r] ?? 'cell');
  }

  const baseRowHeights = rowTracks.map((t) =>
    t === 'cell'
      ? Math.max(4, params.cellHeight)
      : Math.max(2, params.cellHeight * (params.counterHeightPct / 100))
  );
  const rowHeights = applyShiftToSegment(rowTracks, baseRowHeights, params.shiftYPct);

  const rowY0: number[] = [];
  const rowY1: number[] = [];
  let cursorY = 0;
  for (let r = 0; r < rows; r++) {
    rowY0.push(cursorY);
    cursorY += rowHeights[r];
    rowY1.push(cursorY);
  }
  const totalHeight = cursorY;

  const baseColWidths = colTracks.map((t) =>
    t === 'cell'
      ? Math.max(4, params.cellWidth)
      : Math.max(2, params.cellWidth * (params.counterWidthPct / 100))
  );

  // Split columns into independent segments by cuts so Shift X acts per-letter
  const cutMap = new Map<number, CutDivider>();
  for (const cut of cuts) {
    if (cut.afterCol >= 0 && cut.afterCol < cols - 1) {
      cutMap.set(cut.afterCol, cut);
    }
  }

  const colWidths = [...baseColWidths];
  let segStart = 0;
  for (let c = 0; c < cols; c++) {
    const isEnd = c === cols - 1 || cutMap.has(c);
    if (isEnd) {
      const segTracks = colTracks.slice(segStart, c + 1);
      const segBase = baseColWidths.slice(segStart, c + 1);
      const shifted = applyShiftToSegment(segTracks, segBase, params.shiftXPct);
      for (let i = 0; i < shifted.length; i++) {
        colWidths[segStart + i] = shifted[i];
      }
      segStart = c + 1;
    }
  }

  const colX0: number[] = [];
  const colX1: number[] = [];
  const cutGaps = new Map<number, CutGapInfo>();
  let cursorX = 0;

  for (let c = 0; c < cols; c++) {
    colX0.push(cursorX);
    cursorX += colWidths[c];
    colX1.push(cursorX);

    const cut = cutMap.get(c);
    if (cut) {
      const gap = Math.max(
        -params.cellWidth * 0.4,
        params.cellWidth * ((trackingPct + cut.kerningPct) / 100)
      );
      const gapX0 = cursorX;
      cursorX += gap;
      cutGaps.set(c, { x0: gapX0, x1: cursorX, gap, cut });
    }
  }
  const totalWidth = cursorX;

  const below = clamp(params.belowBaseline, 0, Math.max(0, rows - 1));
  const baselineRow = rows - 1 - below;
  const baselineY = rowY1[baselineRow] ?? totalHeight;

  const vDeg = clamp(params.slantVerticalDeg, -40, 40);
  const hDeg = clamp(params.slantHorizontalDeg, -40, 40);
  const vTan = Math.tan((vDeg * Math.PI) / 180);
  const hTan = Math.tan((hDeg * Math.PI) / 180);

  return {
    colX0,
    colX1,
    colWidths,
    rowY0,
    rowY1,
    rowHeights,
    cutGaps,
    baselineY,
    vTan,
    hTan,
    totalWidth,
    totalHeight,
  };
}

export function applyShear(
  x: number,
  y: number,
  baselineY: number,
  vTan: number,
  hTan: number
): Point {
  return {
    x: x + vTan * (baselineY - y),
    y: y + hTan * x,
  };
}

export function invertShear(
  sx: number,
  sy: number,
  baselineY: number,
  vTan: number,
  hTan: number
): Point {
  const det = 1 + vTan * hTan;
  const x = (sx - vTan * baselineY + vTan * sy) / det;
  const y = sy - hTan * x;
  return { x, y };
}
