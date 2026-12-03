import { CellBridge, CellShape, FontParams, Point } from '../types/gridType';
import { GridLayout, clamp } from './tracks';

const ARC_SEGMENTS = 16;

function makeQuarterArc(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  startAngle: number,
  endAngle: number,
  anchor: Point
): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i <= ARC_SEGMENTS; i++) {
    const t = i / ARC_SEGMENTS;
    const angle = startAngle + (endAngle - startAngle) * t;
    pts.push({
      x: cx + rx * Math.cos(angle),
      y: cy + ry * Math.sin(angle),
    });
  }
  pts.push(anchor);
  return pts;
}

/**
 * Generates an exact clockwise polygon (in screen coordinates +X right, +Y down)
 * for a single grid cell bounding box.
 */
export function getCellPolygon(
  shape: CellShape,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  cellW: number,
  cellH: number
): Point[] | null {
  if (shape === 'empty') return null;

  const w = Math.max(1e-3, x1 - x0);
  const h = Math.max(1e-3, y1 - y0);
  const xm = (x0 + x1) * 0.5;
  const ym = (y0 + y1) * 0.5;

  switch (shape) {
    case 'full':
      return [
        { x: x0, y: y0 },
        { x: x1, y: y0 },
        { x: x1, y: y1 },
        { x: x0, y: y1 },
      ];

    case 'tri-tl':
      return [
        { x: x0, y: y0 },
        { x: x1, y: y0 },
        { x: x0, y: y1 },
      ];

    case 'tri-tr':
      return [
        { x: x0, y: y0 },
        { x: x1, y: y0 },
        { x: x1, y: y1 },
      ];

    case 'tri-bl':
      return [
        { x: x0, y: y0 },
        { x: x1, y: y1 },
        { x: x0, y: y1 },
      ];

    case 'tri-br':
      return [
        { x: x1, y: y0 },
        { x: x1, y: y1 },
        { x: x0, y: y1 },
      ];

    case 'diag-slash': {
      const tx = clamp((0.45 * cellW) / w, 0.22, 0.52);
      const ty = clamp((0.45 * cellH) / h, 0.22, 0.52);
      const dw = w * tx;
      const dh = h * ty;
      return [
        { x: x0, y: y1 },
        { x: x0, y: y1 - dh },
        { x: x1 - dw, y: y0 },
        { x: x1, y: y0 },
        { x: x1, y: y0 + dh },
        { x: x0 + dw, y: y1 },
      ];
    }

    case 'diag-backslash': {
      const tx = clamp((0.45 * cellW) / w, 0.22, 0.52);
      const ty = clamp((0.45 * cellH) / h, 0.22, 0.52);
      const dw = w * tx;
      const dh = h * ty;
      return [
        { x: x0, y: y0 },
        { x: x0 + dw, y: y0 },
        { x: x1, y: y1 - dh },
        { x: x1, y: y1 },
        { x: x1 - dw, y: y1 },
        { x: x0, y: y0 + dh },
      ];
    }

    case 'half-top':
      return [
        { x: x0, y: y0 },
        { x: x1, y: y0 },
        { x: x1, y: ym },
        { x: x0, y: ym },
      ];

    case 'half-bottom':
      return [
        { x: x0, y: ym },
        { x: x1, y: ym },
        { x: x1, y: y1 },
        { x: x0, y: y1 },
      ];

    case 'half-left':
      return [
        { x: x0, y: y0 },
        { x: xm, y: y0 },
        { x: xm, y: y1 },
        { x: x0, y: y1 },
      ];

    case 'half-right':
      return [
        { x: xm, y: y0 },
        { x: x1, y: y0 },
        { x: x1, y: y1 },
        { x: xm, y: y1 },
      ];

    case 'trap-tl':
      return [
        { x: xm, y: y0 },
        { x: x1, y: y0 },
        { x: x1, y: y1 },
        { x: x0, y: y1 },
      ];

    case 'trap-tr':
      return [
        { x: x0, y: y0 },
        { x: xm, y: y0 },
        { x: x1, y: y1 },
        { x: x0, y: y1 },
      ];

    case 'trap-bl':
      return [
        { x: x0, y: y0 },
        { x: x1, y: y0 },
        { x: x1, y: y1 },
        { x: xm, y: y1 },
      ];

    case 'trap-br':
      return [
        { x: x0, y: y0 },
        { x: x1, y: y0 },
        { x: xm, y: y1 },
        { x: x0, y: y1 },
      ];

    case 'arc-tl':
      return makeQuarterArc(x1, y1, w, h, Math.PI, Math.PI * 1.5, { x: x1, y: y1 });

    case 'arc-tr':
      return makeQuarterArc(x0, y1, w, h, Math.PI * 1.5, Math.PI * 2, { x: x0, y: y1 });

    case 'arc-br':
      return makeQuarterArc(x0, y0, w, h, 0, Math.PI * 0.5, { x: x0, y: y0 });

    case 'arc-bl':
      return makeQuarterArc(x1, y0, w, h, Math.PI * 0.5, Math.PI, { x: x1, y: y0 });
  }
}

/**
 * Generates a ribbon polygon connecting two cells (e.g., diagonal stems or descender legs)
 * cleanly matched to grid stem thickness so boolean union fuses seamlessly.
 */
export function getBridgePolygon(
  bridge: CellBridge,
  layout: GridLayout,
  params: FontParams
): Point[] | null {
  const { colX0, colX1, rowY0, rowY1 } = layout;
  if (
    bridge.c1 < 0 ||
    bridge.c1 >= colX0.length ||
    bridge.c2 < 0 ||
    bridge.c2 >= colX0.length ||
    bridge.r1 < 0 ||
    bridge.r1 >= rowY0.length ||
    bridge.r2 < 0 ||
    bridge.r2 >= rowY0.length
  ) {
    return null;
  }

  const p1: Point = {
    x: (colX0[bridge.c1] + colX1[bridge.c1]) * 0.5,
    y: (rowY0[bridge.r1] + rowY1[bridge.r1]) * 0.5,
  };
  const p2: Point = {
    x: (colX0[bridge.c2] + colX1[bridge.c2]) * 0.5,
    y: (rowY0[bridge.r2] + rowY1[bridge.r2]) * 0.5,
  };

  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-3) return null;

  const ux = dx / len;
  const uy = dy / len;
  // Screen-coords perpendicular (90deg right of u)
  const px = -uy;
  const py = ux;

  const w1 = colX1[bridge.c1] - colX0[bridge.c1];
  const h1 = rowY1[bridge.r1] - rowY0[bridge.r1];
  const w2 = colX1[bridge.c2] - colX0[bridge.c2];
  const h2 = rowY1[bridge.r2] - rowY0[bridge.r2];
  const halfThick = clamp(
    Math.min(params.cellWidth, params.cellHeight, Math.max(w1, h1), Math.max(w2, h2)) * 0.42,
    3,
    Math.min(params.cellWidth, params.cellHeight) * 0.48
  );

  // Anchor at exact cell centers and clamp within the combined endpoint box so caps never jut out
  const minBoxX = Math.min(colX0[bridge.c1], colX0[bridge.c2]);
  const maxBoxX = Math.max(colX1[bridge.c1], colX1[bridge.c2]);
  const minBoxY = Math.min(rowY0[bridge.r1], rowY0[bridge.r2]);
  const maxBoxY = Math.max(rowY1[bridge.r1], rowY1[bridge.r2]);

  const rawPts = [
    { x: p1.x + px * halfThick, y: p1.y + py * halfThick },
    { x: p2.x + px * halfThick, y: p2.y + py * halfThick },
    { x: p2.x - px * halfThick, y: p2.y - py * halfThick },
    { x: p1.x - px * halfThick, y: p1.y - py * halfThick },
  ];

  return rawPts.map((pt) => ({
    x: clamp(pt.x, minBoxX, maxBoxX),
    y: clamp(pt.y, minBoxY, maxBoxY),
  }));
}
