import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { computeGridGeometry } from '../engine/geometry';
import { applyShear, invertShear, resolveWordmarkGrid } from '../engine/tracks';
import { UI_STRINGS, UiLocale } from '../i18n';
import {
  CellData,
  CellShape,
  EditorTool,
  FontProject,
  LetterGlyph,
  Point,
  WordmarkDoc,
  cellKey,
} from '../types/gridType';

interface EditorCanvasProps {
  locale: UiLocale;
  font: FontProject;
  targetKind: 'wordmark' | 'letter';
  wordmark?: WordmarkDoc;
  letter?: LetterGlyph;
  tool: EditorTool;
  selectedCells: Set<string>;
  viewClean: boolean;
  focusMode: boolean;
  onToggleViewClean: () => void;
  onToggleFocus: () => void;
  onSelectCells: (next: Set<string>) => void;
  onSelectTarget: (kind: 'wordmark' | 'letter', id: string) => void;
  onPointerCoordChange: (pt: Point | null) => void;
  onBeginTransaction: () => void;
  onEndTransaction: () => void;
  onSetCellsShape: (
    updates: Array<{ c: number; r: number; shape: CellShape }>,
    recordUndo?: boolean
  ) => void;
  onClearSeparateOnCells: (keys: string[]) => void;
  onAddBridge: (c1: number, r1: number, c2: number, r2: number) => void;
  onRemoveBridge: (bridgeId: string) => void;
  onToggleColTrack: (col: number) => void;
  onToggleRowTrack: (row: number) => void;
  onRemoveCol: (col: number) => void;
  onRemoveRow: (row: number) => void;
  onToggleCut: (afterCol: number) => void;
  onSetCutKerning: (afterCol: number, kerningPct: number) => void;
  onUnlinkSpan: (spanId: string) => void;
  onDropLetter: (letterId: string, targetCol: number | null, altCopy: boolean) => void;
}

function quadPointsStr(pts: Point[]): string {
  return pts.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');
}

export const EditorCanvas: React.FC<EditorCanvasProps> = ({
  locale,
  font,
  targetKind,
  wordmark,
  letter,
  tool,
  selectedCells,
  viewClean,
  focusMode,
  onToggleViewClean,
  onToggleFocus,
  onSelectCells,
  onSelectTarget,
  onPointerCoordChange,
  onBeginTransaction,
  onEndTransaction,
  onSetCellsShape,
  onClearSeparateOnCells,
  onAddBridge,
  onRemoveBridge,
  onToggleColTrack,
  onToggleRowTrack,
  onRemoveCol,
  onRemoveRow,
  onToggleCut,
  onSetCutKerning,
  onUnlinkSpan,
  onDropLetter,
}) => {
  const t = UI_STRINGS[locale].editor;
  const svgRef = useRef<SVGSVGElement>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 });
  const [hoverCell, setHoverCell] = useState<{ c: number; r: number } | null>(null);
  const [editingCutCol, setEditingCutCol] = useState<number | null>(null);
  const [kerningDraft, setKerningDraft] = useState('0');
  const [dropHoverCol, setDropHoverCol] = useState<number | null | undefined>(undefined);

  // Interactive gesture states
  const dragStateRef = useRef<
    | { mode: 'none' }
    | { mode: 'pan'; startClient: Point; startPan: Point }
    | { mode: 'fill'; paintShape: CellShape; visited: Set<string> }
    | { mode: 'marquee'; startOrtho: Point; currOrtho: Point; additive: boolean }
    | { mode: 'connect'; startCell: { c: number; r: number }; currCell: { c: number; r: number } }
  >({ mode: 'none' });

  const [marqueeRect, setMarqueeRect] = useState<{
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  } | null>(null);
  const [connectPreview, setConnectPreview] = useState<{
    c1: number;
    r1: number;
    c2: number;
    r2: number;
  } | null>(null);

  const spacePressedRef = useRef(false);
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') spacePressedRef.current = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') spacePressedRef.current = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Reset zoom/pan when switching target
  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setEditingCutCol(null);
  }, [targetKind, wordmark?.id, letter?.id, font.id]);

  const resolved = useMemo(() => {
    if (targetKind === 'wordmark' && wordmark) {
      return resolveWordmarkGrid(font, wordmark);
    }
    if (targetKind === 'letter' && letter) {
      return {
        cols: letter.cols,
        colTracks: letter.colTracks,
        cells: letter.cells,
        bridges: letter.bridges,
        cuts: [],
        linkedSpans: [],
        colToSpanMap: new Map(),
      };
    }
    return {
      cols: 4,
      colTracks: ['cell', 'counter', 'counter', 'cell'] as ('cell' | 'counter')[],
      cells: {} as Record<string, CellData>,
      bridges: [],
      cuts: [],
      linkedSpans: [],
      colToSpanMap: new Map(),
    };
  }, [font, letter, targetKind, wordmark]);

  const trackingPct =
    targetKind === 'wordmark' && wordmark ? wordmark.trackingPct : 0;

  const geometry = useMemo(
    () =>
      computeGridGeometry(
        font.params,
        resolved.colTracks,
        resolved.cells,
        resolved.bridges,
        resolved.cuts,
        trackingPct
      ),
    [font.params, resolved, trackingPct]
  );

  const { layout } = geometry;

  // Linked count badge when inspecting a single letter
  const linkedPlaceCount = useMemo(() => {
    if (targetKind !== 'letter' || !letter) return 0;
    let count = 0;
    for (const wm of font.wordmarks) {
      for (const sp of wm.linkedSpans) {
        if (sp.letterId === letter.id) count++;
      }
    }
    return count;
  }, [font.wordmarks, letter, targetKind]);

  // Compute full viewBox wrapping sheared grid + header tracks
  const baseViewBox = useMemo(() => {
    const corners = [
      applyShear(0, 0, layout.baselineY, layout.vTan, layout.hTan),
      applyShear(layout.totalWidth, 0, layout.baselineY, layout.vTan, layout.hTan),
      applyShear(0, layout.totalHeight, layout.baselineY, layout.vTan, layout.hTan),
      applyShear(
        layout.totalWidth,
        layout.totalHeight,
        layout.baselineY,
        layout.vTan,
        layout.hTan
      ),
    ];
    let minX = Math.min(...corners.map((p) => p.x), geometry.bounds.minX);
    let maxX = Math.max(...corners.map((p) => p.x), geometry.bounds.maxX);
    let minY = Math.min(...corners.map((p) => p.y), geometry.bounds.minY);
    let maxY = Math.max(...corners.map((p) => p.y), geometry.bounds.maxY);

    const padLeft = Math.max(85, font.params.cellWidth * 0.9);
    const padTop = Math.max(110, font.params.cellHeight * 1.15);
    const padRight = Math.max(70, font.params.cellWidth * 0.7);
    const padBottom = Math.max(60, font.params.cellHeight * 0.7);

    minX -= padLeft;
    minY -= padTop;
    maxX += padRight;
    maxY += padBottom;

    return {
      minX,
      minY,
      width: Math.max(120, maxX - minX),
      height: Math.max(120, maxY - minY),
    };
  }, [font.params.cellHeight, font.params.cellWidth, geometry.bounds, layout]);

  const activeViewBox = useMemo(() => {
    const w = baseViewBox.width / zoom;
    const h = baseViewBox.height / zoom;
    const cx = baseViewBox.minX + baseViewBox.width * 0.5 + pan.x;
    const cy = baseViewBox.minY + baseViewBox.height * 0.5 + pan.y;
    return `${(cx - w * 0.5).toFixed(2)} ${(cy - h * 0.5).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}`;
  }, [baseViewBox, pan.x, pan.y, zoom]);

  const clientToWorld = useCallback((clientX: number, clientY: number): Point | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const world = pt.matrixTransform(ctm.inverse());
    return { x: world.x, y: world.y };
  }, []);

  const hitTestGrid = useCallback(
    (
      worldPt: Point
    ): { c: number; r: number; nx: number; ny: number; ortho: Point } | null => {
      const ortho = invertShear(
        worldPt.x,
        worldPt.y,
        layout.baselineY,
        layout.vTan,
        layout.hTan
      );
      let hitC = -1;
      for (let c = 0; c < layout.colX0.length; c++) {
        if (ortho.x >= layout.colX0[c] && ortho.x <= layout.colX1[c]) {
          hitC = c;
          break;
        }
      }
      let hitR = -1;
      for (let r = 0; r < layout.rowY0.length; r++) {
        if (ortho.y >= layout.rowY0[r] && ortho.y <= layout.rowY1[r]) {
          hitR = r;
          break;
        }
      }
      if (hitC < 0 || hitR < 0) return null;
      const nx =
        (ortho.x - layout.colX0[hitC]) /
        Math.max(1e-3, layout.colX1[hitC] - layout.colX0[hitC]);
      const ny =
        (ortho.y - layout.rowY0[hitR]) /
        Math.max(1e-3, layout.rowY1[hitR] - layout.rowY0[hitR]);
      return { c: hitC, r: hitR, nx, ny, ortho };
    },
    [layout]
  );

  const selectedCols = useMemo(() => {
    const cols = new Set<number>();
    selectedCells.forEach((k) => cols.add(Number(k.split(',')[0])));
    return cols;
  }, [selectedCells]);

  const selectedRows = useMemo(() => {
    const rows = new Set<number>();
    selectedCells.forEach((k) => rows.add(Number(k.split(',')[1])));
    return rows;
  }, [selectedCells]);

  const applyQuadrantShapeTool = (
    c: number,
    r: number,
    nx: number,
    ny: number,
    shiftKey: boolean
  ) => {
    const k = cellKey(c, r);
    const current = resolved.cells[k]?.shape ?? 'empty';
    const isLeft = nx < 0.5;
    const isTop = ny < 0.5;

    let nextShape: CellShape = 'full';

    if (tool === 'split') {
      if (shiftKey) {
        nextShape = current === 'diag-slash' ? 'diag-backslash' : 'diag-slash';
      } else {
        const quadShape: CellShape = isTop
          ? isLeft
            ? 'tri-tl'
            : 'tri-tr'
          : isLeft
            ? 'tri-bl'
            : 'tri-br';
        nextShape = current === quadShape ? 'empty' : quadShape;
      }
    } else if (tool === 'arc') {
      if (shiftKey) {
        nextShape = 'empty';
      } else {
        const quadShape: CellShape = isTop
          ? isLeft
            ? 'arc-tl'
            : 'arc-tr'
          : isLeft
            ? 'arc-bl'
            : 'arc-br';
        nextShape = current === quadShape ? 'empty' : quadShape;
      }
    } else if (tool === 'tilt') {
      if (shiftKey) {
        const order: CellShape[] = [
          'half-top',
          'half-right',
          'half-bottom',
          'half-left',
        ];
        const idx = order.indexOf(current);
        nextShape = order[(idx + 1) % order.length];
      } else {
        const quadShape: CellShape = isTop
          ? isLeft
            ? 'trap-tl'
            : 'trap-tr'
          : isLeft
            ? 'trap-bl'
            : 'trap-br';
        nextShape = current === quadShape ? 'empty' : quadShape;
      }
    }

    onSetCellsShape([{ c, r, shape: nextShape }], true);
  };

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    // Only handle direct SVG canvas background/cells (buttons handle their own click)
    if (e.button === 1 || (e.button === 0 && spacePressedRef.current)) {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      dragStateRef.current = {
        mode: 'pan',
        startClient: { x: e.clientX, y: e.clientY },
        startPan: { ...pan },
      };
      return;
    }
    if (e.button !== 0) return;

    const worldPt = clientToWorld(e.clientX, e.clientY);
    if (!worldPt) return;
    const hit = hitTestGrid(worldPt);

    if (!hit) {
      if (tool === 'select' && !e.shiftKey) {
        onSelectCells(new Set());
      }
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);

    if (tool === 'select') {
      const ortho = hit.ortho;
      dragStateRef.current = {
        mode: 'marquee',
        startOrtho: ortho,
        currOrtho: ortho,
        additive: e.shiftKey,
      };
      return;
    }

    if (tool === 'fill') {
      const k = cellKey(hit.c, hit.r);
      const currentShape = resolved.cells[k]?.shape ?? 'empty';
      const paintShape: CellShape = currentShape === 'empty' ? 'full' : 'empty';
      onBeginTransaction();
      const visited = new Set<string>([k]);
      dragStateRef.current = { mode: 'fill', paintShape, visited };
      onSetCellsShape([{ c: hit.c, r: hit.r, shape: paintShape }], false);
      return;
    }

    if (tool === 'connect') {
      dragStateRef.current = {
        mode: 'connect',
        startCell: { c: hit.c, r: hit.r },
        currCell: { c: hit.c, r: hit.r },
      };
      setConnectPreview({ c1: hit.c, r1: hit.r, c2: hit.c, r2: hit.r });
      return;
    }

    if (tool === 'split' || tool === 'arc' || tool === 'tilt') {
      applyQuadrantShapeTool(hit.c, hit.r, hit.nx, hit.ny, e.shiftKey);
    }
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const worldPt = clientToWorld(e.clientX, e.clientY);
    if (!worldPt) return;
    onPointerCoordChange(worldPt);

    const drag = dragStateRef.current;
    if (drag.mode === 'pan') {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const scaleX = baseViewBox.width / zoom / Math.max(1, rect.width);
      const scaleY = baseViewBox.height / zoom / Math.max(1, rect.height);
      setPan({
        x: drag.startPan.x - (e.clientX - drag.startClient.x) * scaleX,
        y: drag.startPan.y - (e.clientY - drag.startClient.y) * scaleY,
      });
      return;
    }

    const hit = hitTestGrid(worldPt);
    setHoverCell(hit ? { c: hit.c, r: hit.r } : null);

    if (drag.mode === 'fill' && hit) {
      const k = cellKey(hit.c, hit.r);
      if (!drag.visited.has(k)) {
        drag.visited.add(k);
        onSetCellsShape([{ c: hit.c, r: hit.r, shape: drag.paintShape }], false);
      }
      return;
    }

    if (drag.mode === 'marquee') {
      const ortho = invertShear(
        worldPt.x,
        worldPt.y,
        layout.baselineY,
        layout.vTan,
        layout.hTan
      );
      drag.currOrtho = ortho;
      setMarqueeRect({
        x0: Math.min(drag.startOrtho.x, ortho.x),
        y0: Math.min(drag.startOrtho.y, ortho.y),
        x1: Math.max(drag.startOrtho.x, ortho.x),
        y1: Math.max(drag.startOrtho.y, ortho.y),
      });
      return;
    }

    if (drag.mode === 'connect' && hit) {
      drag.currCell = { c: hit.c, r: hit.r };
      setConnectPreview({
        c1: drag.startCell.c,
        r1: drag.startCell.r,
        c2: hit.c,
        r2: hit.r,
      });
    }
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const drag = dragStateRef.current;
    dragStateRef.current = { mode: 'none' };

    if (drag.mode === 'fill') {
      onEndTransaction();
      return;
    }

    if (drag.mode === 'marquee') {
      const dist = Math.hypot(
        drag.currOrtho.x - drag.startOrtho.x,
        drag.currOrtho.y - drag.startOrtho.y
      );
      setMarqueeRect(null);

      if (dist < 4) {
        const hit = hitTestGrid(
          applyShear(
            drag.startOrtho.x,
            drag.startOrtho.y,
            layout.baselineY,
            layout.vTan,
            layout.hTan
          )
        );
        if (!hit) return;
        const k = cellKey(hit.c, hit.r);
        if (drag.additive) {
          const next = new Set(selectedCells);
          if (next.has(k)) next.delete(k);
          else next.add(k);
          onSelectCells(next);
        } else {
          if (selectedCells.size === 1 && selectedCells.has(k)) {
            onSelectCells(new Set());
          } else {
            onSelectCells(new Set([k]));
          }
        }
      } else {
        const rx0 = Math.min(drag.startOrtho.x, drag.currOrtho.x);
        const ry0 = Math.min(drag.startOrtho.y, drag.currOrtho.y);
        const rx1 = Math.max(drag.startOrtho.x, drag.currOrtho.x);
        const ry1 = Math.max(drag.startOrtho.y, drag.currOrtho.y);
        const next = drag.additive ? new Set(selectedCells) : new Set<string>();
        for (let c = 0; c < resolved.cols; c++) {
          if (layout.colX1[c] < rx0 || layout.colX0[c] > rx1) continue;
          for (let r = 0; r < font.params.rows; r++) {
            if (layout.rowY1[r] < ry0 || layout.rowY0[r] > ry1) continue;
            next.add(cellKey(c, r));
          }
        }
        onSelectCells(next);
      }
      return;
    }

    if (drag.mode === 'connect') {
      setConnectPreview(null);
      const { startCell, currCell } = drag;
      if (startCell.c === currCell.c && startCell.r === currCell.r) return;

      const k1 = cellKey(startCell.c, startCell.r);
      const k2 = cellKey(currCell.c, currCell.r);
      const manhattan =
        Math.abs(startCell.c - currCell.c) + Math.abs(startCell.r - currCell.r);

      if (
        manhattan <= 1 &&
        (resolved.cells[k1]?.separate || resolved.cells[k2]?.separate)
      ) {
        onClearSeparateOnCells([k1, k2]);
      } else {
        onAddBridge(startCell.c, startCell.r, currCell.c, currCell.r);
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setZoom((z) => Math.max(0.35, Math.min(4.5, Number((z * factor).toFixed(3)))));
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (targetKind !== 'wordmark') return;
    if (!e.dataTransfer.types.includes('application/x-gridtype-letter')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = e.altKey ? 'copy' : 'link';
    const world = clientToWorld(e.clientX, e.clientY);
    if (!world) {
      setDropHoverCol(null);
      return;
    }
    const hit = hitTestGrid(world);
    setDropHoverCol(hit ? hit.c : null);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    setDropHoverCol(undefined);
    if (targetKind !== 'wordmark') return;
    const letterId =
      e.dataTransfer.getData('application/x-gridtype-letter') ||
      e.dataTransfer.getData('text/plain');
    if (!letterId) return;
    e.preventDefault();
    const world = clientToWorld(e.clientX, e.clientY);
    const hit = world ? hitTestGrid(world) : null;
    onDropLetter(letterId, hit ? hit.c : null, e.altKey);
  };

  const shearPt = (x: number, y: number) =>
    applyShear(x, y, layout.baselineY, layout.vTan, layout.hTan);

  const counterWRatio = (font.params.counterWidthPct / 100).toFixed(2);
  const counterHRatio = (font.params.counterHeightPct / 100).toFixed(2);
  const headerName =
    targetKind === 'wordmark' && wordmark
      ? `${t.wordmarkTag} ${wordmark.name}`
      : `${t.letterTag} ${letter?.char ?? '?'}`;

  const cutMap = new Map(resolved.cuts.map((c) => [c.afterCol, c]));

  return (
    <>
      <div className="editor-header">
        <div className="editor-title-group">
          <span className="panel-index-tag">03</span>
          <span className="editor-title">{t.title}</span>
          <div className="editor-telemetry">
            <div>
              {headerName} ◢ {resolved.cols} {t.cols} × {font.params.rows} {t.rows}
            </div>
            <div>
              {t.cell} {font.params.cellWidth} × {font.params.cellHeight} /{' '}
              {t.counter} {counterWRatio} × {counterHRatio}
            </div>
          </div>
          {targetKind === 'letter' && linkedPlaceCount > 0 && (
            <span className="linked-badge">
              {t.linkedIn(linkedPlaceCount)}
            </span>
          )}
        </div>

        <div className="editor-view-toggles">
          <button
            type="button"
            className={`view-toggle-btn ${focusMode ? 'active' : ''}`}
            onClick={onToggleFocus}
          >
            {t.focus}
          </button>
          <button
            type="button"
            className={`view-toggle-btn ${viewClean ? 'active' : ''}`}
            onClick={onToggleViewClean}
          >
            {t.viewClean}
          </button>
        </div>
      </div>

      <div
        className="chamfer-shell editor-canvas-shell"
        onDragOver={handleDragOver}
        onDragLeave={() => setDropHoverCol(undefined)}
        onDrop={handleDrop}
      >
        <div className="chamfer-inner editor-canvas-inner">
          <svg
            ref={svgRef}
            className="editor-svg"
            viewBox={activeViewBox}
            onPointerDown={handleSvgPointerDown}
            onPointerMove={handleSvgPointerMove}
            onPointerUp={handleSvgPointerUp}
            onPointerLeave={() => {
              setHoverCell(null);
              onPointerCoordChange(null);
            }}
            onWheel={handleWheel}
          >
            {/* Grid cells overlay */}
            {!viewClean && (
              <g>
                {Array.from({ length: resolved.cols }, (_, c) =>
                  Array.from({ length: font.params.rows }, (_, r) => {
                    const x0 = layout.colX0[c];
                    const x1 = layout.colX1[c];
                    const y0 = layout.rowY0[r];
                    const y1 = layout.rowY1[r];
                    const pts = [
                      shearPt(x0, y0),
                      shearPt(x1, y0),
                      shearPt(x1, y1),
                      shearPt(x0, y1),
                    ];
                    const k = cellKey(c, r);
                    const isSel = selectedCells.has(k);
                    const isHov = hoverCell?.c === c && hoverCell?.r === r;
                    const isDropSpan =
                      dropHoverCol !== undefined &&
                      dropHoverCol !== null &&
                      resolved.colToSpanMap.get(c)?.span.id ===
                        resolved.colToSpanMap.get(dropHoverCol)?.span.id &&
                      resolved.colToSpanMap.has(c);

                    return (
                      <polygon
                        key={k}
                        points={quadPointsStr(pts)}
                        fill={
                          isSel
                            ? 'var(--accent)'
                            : isDropSpan
                              ? 'var(--accent)'
                              : isHov
                                ? 'var(--cell-hover)'
                                : 'transparent'
                        }
                        fillOpacity={isSel ? 0.34 : isDropSpan ? 0.25 : 1}
                        stroke={
                          isSel ? 'var(--accent)' : 'var(--grid-line)'
                        }
                        strokeWidth={isSel ? 1.8 : 0.9}
                      />
                    );
                  })
                )}
              </g>
            )}

            {/* Baseline rule */}
            {!viewClean && font.params.belowBaseline > 0 && (
              <line
                x1={shearPt(-20, layout.baselineY).x}
                y1={shearPt(-20, layout.baselineY).y}
                x2={shearPt(layout.totalWidth + 20, layout.baselineY).x}
                y2={shearPt(layout.totalWidth + 20, layout.baselineY).y}
                stroke="var(--accent)"
                strokeWidth={1}
                strokeDasharray="5 4"
                opacity={0.7}
              />
            )}

            {/* Rendered parametric vector shapes (1 path per shape) */}
            <g style={{ pointerEvents: 'none' }}>
              {geometry.shapes.map((shape) => (
                <path
                  key={shape.id}
                  d={shape.pathD}
                  fill="var(--glyph-fill)"
                  fillRule="evenodd"
                />
              ))}
            </g>

            {/* Re-highlight selected cells subtly above glyph fill */}
            {!viewClean && selectedCells.size > 0 && (
              <g style={{ pointerEvents: 'none' }}>
                {Array.from(selectedCells).map((k) => {
                  const [cStr, rStr] = k.split(',');
                  const c = Number(cStr);
                  const r = Number(rStr);
                  if (
                    c < 0 ||
                    c >= resolved.cols ||
                    r < 0 ||
                    r >= font.params.rows
                  ) {
                    return null;
                  }
                  const pts = [
                    shearPt(layout.colX0[c], layout.rowY0[r]),
                    shearPt(layout.colX1[c], layout.rowY0[r]),
                    shearPt(layout.colX1[c], layout.rowY1[r]),
                    shearPt(layout.colX0[c], layout.rowY1[r]),
                  ];
                  return (
                    <polygon
                      key={`sel_${k}`}
                      points={quadPointsStr(pts)}
                      fill="var(--accent)"
                      fillOpacity={0.35}
                      stroke="var(--accent)"
                      strokeWidth={2.4}
                    />
                  );
                })}
              </g>
            )}

            {/* Bridges handles when Connect tool active */}
            {!viewClean && tool === 'connect' && (
              <g>
                {resolved.bridges.map((b) => {
                  if (
                    b.c1 >= resolved.cols ||
                    b.c2 >= resolved.cols ||
                    b.r1 >= font.params.rows ||
                    b.r2 >= font.params.rows
                  ) {
                    return null;
                  }
                  const p1 = shearPt(
                    (layout.colX0[b.c1] + layout.colX1[b.c1]) * 0.5,
                    (layout.rowY0[b.r1] + layout.rowY1[b.r1]) * 0.5
                  );
                  const p2 = shearPt(
                    (layout.colX0[b.c2] + layout.colX1[b.c2]) * 0.5,
                    (layout.rowY0[b.r2] + layout.rowY1[b.r2]) * 0.5
                  );
                  const mid = {
                    x: (p1.x + p2.x) * 0.5,
                    y: (p1.y + p2.y) * 0.5,
                  };
                  return (
                    <g
                      key={b.id}
                      style={{ cursor: 'pointer' }}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onRemoveBridge(b.id);
                      }}
                    >
                      <line
                        x1={p1.x}
                        y1={p1.y}
                        x2={p2.x}
                        y2={p2.y}
                        stroke="var(--accent)"
                        strokeWidth={2.5}
                        strokeDasharray="4 3"
                      />
                      <circle cx={mid.x} cy={mid.y} r={8} fill="#141414" />
                      <text
                        x={mid.x}
                        y={mid.y + 3.5}
                        textAnchor="middle"
                        fontSize={10}
                        fill="#eaeae4"
                        fontWeight={700}
                      >
                        ×
                      </text>
                    </g>
                  );
                })}

                {connectPreview && (
                  <line
                    x1={
                      shearPt(
                        (layout.colX0[connectPreview.c1] +
                          layout.colX1[connectPreview.c1]) *
                          0.5,
                        (layout.rowY0[connectPreview.r1] +
                          layout.rowY1[connectPreview.r1]) *
                          0.5
                      ).x
                    }
                    y1={
                      shearPt(
                        (layout.colX0[connectPreview.c1] +
                          layout.colX1[connectPreview.c1]) *
                          0.5,
                        (layout.rowY0[connectPreview.r1] +
                          layout.rowY1[connectPreview.r1]) *
                          0.5
                      ).y
                    }
                    x2={
                      shearPt(
                        (layout.colX0[connectPreview.c2] +
                          layout.colX1[connectPreview.c2]) *
                          0.5,
                        (layout.rowY0[connectPreview.r2] +
                          layout.rowY1[connectPreview.r2]) *
                          0.5
                      ).x
                    }
                    y2={
                      shearPt(
                        (layout.colX0[connectPreview.c2] +
                          layout.colX1[connectPreview.c2]) *
                          0.5,
                        (layout.rowY0[connectPreview.r2] +
                          layout.rowY1[connectPreview.r2]) *
                          0.5
                      ).y
                    }
                    stroke="var(--accent)"
                    strokeWidth={3}
                    strokeDasharray="6 4"
                  />
                )}
              </g>
            )}

            {/* Marquee selection box */}
            {marqueeRect && (
              <polygon
                points={quadPointsStr([
                  shearPt(marqueeRect.x0, marqueeRect.y0),
                  shearPt(marqueeRect.x1, marqueeRect.y0),
                  shearPt(marqueeRect.x1, marqueeRect.y1),
                  shearPt(marqueeRect.x0, marqueeRect.y1),
                ])}
                fill="var(--accent)"
                fillOpacity={0.14}
                stroke="var(--accent)"
                strokeWidth={1.5}
                strokeDasharray="4 3"
              />
            )}

            {/* Cut Dividers (/) & Kerning Pills in Wordmark Mode */}
            {!viewClean && targetKind === 'wordmark' && (
              <g>
                {Array.from({ length: Math.max(0, resolved.cols - 1) }, (_, c) => {
                  const cut = cutMap.get(c);
                  const gapInfo = layout.cutGaps.get(c);
                  const midX = gapInfo
                    ? (gapInfo.x0 + gapInfo.x1) * 0.5
                    : layout.colX1[c];
                  const topPt = shearPt(midX, -26);
                  const lineTop = shearPt(midX, -6);
                  const lineBot = shearPt(midX, layout.totalHeight + 6);

                  if (!cut) {
                    // Subtle interactive dot to insert a cut divider between columns
                    return (
                      <g
                        key={`cut_hit_${c}`}
                        style={{ cursor: 'pointer', opacity: 0.45 }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          onToggleCut(c);
                        }}
                      >
                        <circle
                          cx={topPt.x}
                          cy={topPt.y}
                          r={6}
                          fill="transparent"
                        />
                        <circle
                          cx={topPt.x}
                          cy={topPt.y}
                          r={2.2}
                          fill="var(--ink-muted)"
                        />
                      </g>
                    );
                  }

                  return (
                    <g key={`cut_${c}`}>
                      <line
                        x1={lineTop.x}
                        y1={lineTop.y}
                        x2={lineBot.x}
                        y2={lineBot.y}
                        stroke="var(--accent)"
                        strokeWidth={1.4}
                        strokeDasharray="5 4"
                      />
                      {/* Clickable '/' slash toggle */}
                      <g
                        style={{ cursor: 'pointer' }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          onToggleCut(c);
                        }}
                      >
                        <rect
                          x={topPt.x - 8}
                          y={topPt.y - 8}
                          width={16}
                          height={16}
                          fill="var(--bg-canvas)"
                          opacity={0.01}
                        />
                        <line
                          x1={topPt.x - 4}
                          y1={topPt.y + 5}
                          x2={topPt.x + 4}
                          y2={topPt.y - 5}
                          stroke="var(--accent)"
                          strokeWidth={3}
                        />
                      </g>

                      {/* Kerning pill above cut */}
                      <g
                        style={{ cursor: 'pointer' }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setEditingCutCol(c);
                          setKerningDraft(String(cut.kerningPct));
                        }}
                      >
                        <rect
                          x={topPt.x - 17}
                          y={topPt.y - 26}
                          width={34}
                          height={13}
                          rx={1}
                          fill={cut.kerningPct !== 0 ? 'var(--accent)' : 'var(--bg-panel)'}
                          stroke="var(--border)"
                          strokeWidth={0.8}
                        />
                        <text
                          x={topPt.x}
                          y={topPt.y - 16.5}
                          textAnchor="middle"
                          fontSize={8.5}
                          fontFamily="var(--font-mono)"
                          fontWeight={700}
                          fill={
                            cut.kerningPct !== 0 ? 'var(--on-accent)' : 'var(--ink-muted)'
                          }
                        >
                          {cut.kerningPct !== 0 ? `${cut.kerningPct}%` : t.kern}
                        </text>
                      </g>
                    </g>
                  );
                })}
              </g>
            )}

            {/* Column Track Toggles (■ Cell / □ Counter) */}
            {!viewClean && (
              <g>
                {resolved.colTracks.map((track, c) => {
                  const cx = (layout.colX0[c] + layout.colX1[c]) * 0.5;
                  const pt = shearPt(cx, -26);
                  const delPt = shearPt(cx, -44);
                  const isFilled = track === 'cell';
                  const colActive = selectedCols.has(c);

                  return (
                    <g key={`col_hdr_${c}`}>
                      <g
                        style={{ cursor: 'pointer' }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          onToggleColTrack(c);
                        }}
                      >
                        <rect
                          x={pt.x - 7}
                          y={pt.y - 7}
                          width={14}
                          height={14}
                          fill="transparent"
                        />
                        <rect
                          x={pt.x - 4.5}
                          y={pt.y - 4.5}
                          width={9}
                          height={9}
                          fill={isFilled ? 'var(--ink)' : 'none'}
                          stroke="var(--ink)"
                          strokeWidth={1.6}
                        />
                      </g>

                      {colActive && resolved.cols > 1 && (
                        <g
                          style={{ cursor: 'pointer' }}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            onRemoveCol(c);
                          }}
                        >
                          <rect
                            x={delPt.x - 7}
                            y={delPt.y - 7}
                            width={14}
                            height={14}
                            fill="#141414"
                          />
                          <text
                            x={delPt.x}
                            y={delPt.y + 3.5}
                            textAnchor="middle"
                            fontSize={10}
                            fill="#eaeae4"
                            fontWeight={700}
                          >
                            ×
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
              </g>
            )}

            {/* Row Track Toggles (■ Cell / □ Counter) */}
            {!viewClean && (
              <g>
                {Array.from({ length: font.params.rows }, (_, r) => {
                  const cy = (layout.rowY0[r] + layout.rowY1[r]) * 0.5;
                  const pt = shearPt(-24, cy);
                  const delPt = shearPt(-42, cy);
                  const track = font.params.rowTracks[r] ?? 'cell';
                  const isFilled = track === 'cell';
                  const rowActive = selectedRows.has(r);

                  return (
                    <g key={`row_hdr_${r}`}>
                      <g
                        style={{ cursor: 'pointer' }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          onToggleRowTrack(r);
                        }}
                      >
                        <rect
                          x={pt.x - 7}
                          y={pt.y - 7}
                          width={14}
                          height={14}
                          fill="transparent"
                        />
                        <rect
                          x={pt.x - 4.5}
                          y={pt.y - 4.5}
                          width={9}
                          height={9}
                          fill={isFilled ? 'var(--ink)' : 'none'}
                          stroke="var(--ink)"
                          strokeWidth={1.6}
                        />
                      </g>

                      {rowActive && font.params.rows > 1 && (
                        <g
                          style={{ cursor: 'pointer' }}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            onRemoveRow(r);
                          }}
                        >
                          <rect
                            x={delPt.x - 7}
                            y={delPt.y - 7}
                            width={14}
                            height={14}
                            fill="#141414"
                          />
                          <text
                            x={delPt.x}
                            y={delPt.y + 3.5}
                            textAnchor="middle"
                            fontSize={10}
                            fill="#eaeae4"
                            fontWeight={700}
                          >
                            ×
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
              </g>
            )}

            {/* Linked Letter Span Bars (R ∞, e ∞, B2 ∞...) */}
            {!viewClean && targetKind === 'wordmark' && (
              <g>
                {resolved.linkedSpans.map((span) => {
                  const letterObj = font.letters.find((l) => l.id === span.letterId);
                  if (!letterObj) return null;
                  const startX = layout.colX0[span.startCol];
                  const endCol = Math.min(
                    resolved.cols - 1,
                    span.startCol + span.colCount - 1
                  );
                  const endX = layout.colX1[endCol];
                  const pLeft = shearPt(startX, -66);
                  const pRight = shearPt(endX, -66);
                  const w = Math.max(24, pRight.x - pLeft.x);

                  return (
                    <g key={span.id} style={{ cursor: 'pointer' }}>
                      <rect
                        x={pLeft.x}
                        y={pLeft.y - 10}
                        width={w}
                        height={18}
                        fill="var(--accent)"
                        stroke="#141414"
                        strokeWidth={1}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          onSelectTarget('letter', letterObj.id);
                        }}
                      />
                      <text
                        x={pLeft.x + 6}
                        y={pLeft.y + 3}
                        fontSize={10}
                        fontFamily="var(--font-mono)"
                        fontWeight={700}
                        fill="var(--on-accent)"
                        style={{ pointerEvents: 'none' }}
                      >
                        {letterObj.char}
                      </text>
                      {/* Unlink / info icon on right */}
                      <text
                        x={pLeft.x + w - 18}
                        y={pLeft.y + 3}
                        fontSize={10}
                        fontFamily="var(--font-mono)"
                        fontWeight={700}
                        fill="var(--on-accent)"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          onUnlinkSpan(span.id);
                        }}
                      >
                        <title>{t.unlinkTitle}</title>
                        ∞
                      </text>
                    </g>
                  );
                })}
              </g>
            )}

            {/* Drop append hint */}
            {dropHoverCol === null && (
              <rect
                x={shearPt(layout.totalWidth + 12, 0).x}
                y={shearPt(layout.totalWidth + 12, 0).y}
                width={font.params.cellWidth}
                height={layout.totalHeight}
                fill="var(--accent)"
                fillOpacity={0.22}
                stroke="var(--accent)"
                strokeWidth={2}
                strokeDasharray="6 4"
              />
            )}
          </svg>

          {/* Inline Kerning Popover */}
          {editingCutCol !== null && (
            <div
              style={{
                position: 'absolute',
                top: 10,
                left: 12,
                background: '#141414',
                color: '#eaeae4',
                padding: '6px 10px',
                border: '1px solid var(--accent)',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 11,
                fontFamily: 'var(--font-mono)',
                zIndex: 10,
              }}
            >
              <span>{t.cutKerningTitle(editingCutCol + 1)}</span>
              <input
                type="number"
                value={kerningDraft}
                onChange={(e) => {
                  setKerningDraft(e.target.value);
                  const val = Number(e.target.value);
                  if (!Number.isNaN(val)) {
                    onSetCutKerning(editingCutCol, val);
                  }
                }}
                style={{
                  width: 58,
                  background: '#232320',
                  color: '#eaeae4',
                  border: '1px solid #4a4a44',
                  padding: '2px 5px',
                  fontFamily: 'var(--font-mono)',
                }}
              />
              <button
                type="button"
                className="btn-light-on-accent"
                style={{ padding: '2px 7px' }}
                onClick={() => setEditingCutCol(null)}
              >
                {t.done}
              </button>
            </div>
          )}

          {/* Zoom HUD */}
          <div className="editor-zoom-hud">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.35, z - 0.15))}
              title={t.zoomOut}
            >
              -
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              title={t.zoomReset}
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(4.5, z + 0.15))}
              title={t.zoomIn}
            >
              +
            </button>
          </div>
        </div>
      </div>

      <div className="editor-footer-telemetry">
        <span>{t.footerLeft}</span>
        <span>
          {tool === 'connect'
            ? t.hintConnect
            : tool === 'select'
              ? t.hintSelect
              : t.hintDefault}
        </span>
      </div>
    </>
  );
};
