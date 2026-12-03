import polygonClipping, { MultiPolygon, Polygon, Ring } from 'polygon-clipping';
import {
  Bounds,
  CellBridge,
  CellData,
  CutDivider,
  FontParams,
  Point,
  TrackType,
  parseCellKey,
} from '../types/gridType';
import { getBridgePolygon, getCellPolygon } from './primitives';
import { GridLayout, applyShear, clamp, computeGridLayout } from './tracks';

const POLY_SCALE = 100;
const ROUND_CURVE_THRESHOLD_RAD = (25 * Math.PI) / 180; // Skip smooth arc tessellation vertices

export interface RenderedShape {
  id: string;
  segmentIndex: number;
  pathD: string;
  rings: Point[][];
}

export interface GridGeometryResult {
  shapes: RenderedShape[];
  bounds: Bounds;
  layout: GridLayout;
}

interface CellOverrideBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  chamfer: boolean;
  noCurve: boolean;
}

function toClippingPolygon(pts: Point[]): Polygon {
  const ring: Ring = pts.map((p) => [
    Math.round(p.x * POLY_SCALE),
    Math.round(p.y * POLY_SCALE),
  ]);
  if (ring.length > 0) {
    const first = ring[0];
    const last = ring[ring.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) {
      ring.push([first[0], first[1]]);
    }
  }
  return [ring];
}

function signedArea2(pts: Point[]): number {
  let sum = 0;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    sum += a.x * b.y - b.x * a.y;
  }
  return sum;
}

/**
 * Removes duplicate consecutive points and collinear vertices (such as grid seams)
 * so corner rounding only fires on true geometric corners.
 */
export function simplifyRing(raw: Point[]): Point[] {
  const pts: Point[] = [];
  for (const p of raw) {
    const prev = pts[pts.length - 1];
    if (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) >= 0.05) {
      pts.push({ x: p.x, y: p.y });
    }
  }
  while (
    pts.length > 2 &&
    Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) < 0.05
  ) {
    pts.pop();
  }

  let changed = true;
  while (changed && pts.length >= 3) {
    changed = false;
    for (let i = 0; i < pts.length; i++) {
      const n = pts.length;
      if (n < 3) break;
      const prev = pts[(i - 1 + n) % n];
      const curr = pts[i];
      const next = pts[(i + 1) % n];
      const v1x = curr.x - prev.x;
      const v1y = curr.y - prev.y;
      const v2x = next.x - curr.x;
      const v2y = next.y - curr.y;
      const l1 = Math.hypot(v1x, v1y);
      const l2 = Math.hypot(v2x, v2y);
      if (l1 < 1e-4 || l2 < 1e-4) {
        pts.splice(i, 1);
        changed = true;
        break;
      }
      const cross = Math.abs(v1x * v2y - v1y * v2x);
      const dot = v1x * v2x + v1y * v2y;
      if (cross / (l1 * l2) < 1e-4 && dot > 0) {
        pts.splice(i, 1);
        changed = true;
        break;
      }
    }
  }
  return pts;
}

function normalizeWinding(pts: Point[], expectClockwise: boolean): Point[] {
  const area = signedArea2(pts);
  if (expectClockwise && area < 0) return [...pts].reverse();
  if (!expectClockwise && area > 0) return [...pts].reverse();
  return pts;
}

function pointTouchesBox(p: Point, box: CellOverrideBox, eps = 1.5): boolean {
  return (
    p.x >= box.x0 - eps &&
    p.x <= box.x1 + eps &&
    p.y >= box.y0 - eps &&
    p.y <= box.y1 + eps
  );
}

function fmt(n: number): string {
  return Number.isInteger(n) ? `${n}` : n.toFixed(2).replace(/\.?0+$/, '');
}

function updateBounds(bounds: Bounds, pt: Point): void {
  if (pt.x < bounds.minX) bounds.minX = pt.x;
  if (pt.y < bounds.minY) bounds.minY = pt.y;
  if (pt.x > bounds.maxX) bounds.maxX = pt.x;
  if (pt.y > bounds.maxY) bounds.maxY = pt.y;
}

interface CornerPlan {
  mode: 'sharp' | 'round' | 'chamfer';
  uBack: Point;
  uFwd: Point;
  alpha: number;
  beta: number;
  dIn: number;
  dOut: number;
}

function buildRingPathAndTrackBounds(
  ring: Point[],
  params: FontParams,
  layout: GridLayout,
  overrides: CellOverrideBox[],
  bounds: Bounds
): string {
  const n = ring.length;
  if (n < 3) return '';

  const minCellDim = Math.max(4, Math.min(params.cellWidth, params.cellHeight));
  const plans: CornerPlan[] = new Array(n);

  for (let i = 0; i < n; i++) {
    const prev = ring[(i - 1 + n) % n];
    const curr = ring[i];
    const next = ring[(i + 1) % n];

    const bDx = prev.x - curr.x;
    const bDy = prev.y - curr.y;
    const fDx = next.x - curr.x;
    const fDy = next.y - curr.y;
    const bLen = Math.hypot(bDx, bDy) || 1;
    const fLen = Math.hypot(fDx, fDy) || 1;

    const uBack = { x: bDx / bLen, y: bDy / bLen };
    const uFwd = { x: fDx / fLen, y: fDy / fLen };

    // Incoming direction v1 = -uBack, outgoing v2 = uFwd
    const cross = -uBack.x * uFwd.y - -uBack.y * uFwd.x;
    const dot = clamp(uBack.x * uFwd.x + uBack.y * uFwd.y, -0.9999, 0.9999);
    const alpha = Math.acos(dot);
    const beta = Math.PI - alpha;

    let touchesChamfer = false;
    let touchesNoCurve = false;
    for (const box of overrides) {
      if (pointTouchesBox(curr, box)) {
        if (box.chamfer) touchesChamfer = true;
        if (box.noCurve) touchesNoCurve = true;
      }
    }

    if (beta < ROUND_CURVE_THRESHOLD_RAD || touchesNoCurve || Math.abs(cross) < 1e-6) {
      plans[i] = { mode: 'sharp', uBack, uFwd, alpha, beta, dIn: 0, dOut: 0 };
      continue;
    }

    const isOuter = cross > 0;
    if (isOuter && touchesChamfer && (params.chamferWPct > 0 || params.chamferHPct > 0)) {
      const cw = (clamp(params.chamferWPct, 0, 100) / 100) * 0.5 * params.cellWidth;
      const ch = (clamp(params.chamferHPct, 0, 100) / 100) * 0.5 * params.cellHeight;
      const dIn = Math.hypot(cw * uBack.x, ch * uBack.y);
      const dOut = Math.hypot(cw * uFwd.x, ch * uFwd.y);
      plans[i] = { mode: 'chamfer', uBack, uFwd, alpha, beta, dIn, dOut };
      continue;
    }

    const pct = isOuter ? clamp(params.roundOuterPct, 0, 100) : clamp(params.roundInnerPct, 0, 100);
    if (pct <= 0) {
      plans[i] = { mode: 'sharp', uBack, uFwd, alpha, beta, dIn: 0, dOut: 0 };
      continue;
    }

    const radius = (pct / 100) * 0.5 * minCellDim;
    const tanHalfAlpha = Math.tan(alpha * 0.5);
    const desiredD = tanHalfAlpha > 1e-4 ? radius / tanHalfAlpha : 0;
    plans[i] = { mode: 'round', uBack, uFwd, alpha, beta, dIn: desiredD, dOut: desiredD };
  }

  // Clamp per-edge tangent budgets so adjacent corners never overshoot or cross
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const edgeLen = Math.hypot(ring[j].x - ring[i].x, ring[j].y - ring[i].y);
    const budget = edgeLen * 0.99;
    const sum = plans[i].dOut + plans[j].dIn;
    if (sum > budget && sum > 1e-6) {
      const scale = budget / sum;
      plans[i].dOut *= scale;
      plans[j].dIn *= scale;
    }
  }

  const shear = (p: Point): Point =>
    applyShear(p.x, p.y, layout.baselineY, layout.vTan, layout.hTan);

  const cmds: string[] = [];

  for (let i = 0; i < n; i++) {
    const curr = ring[i];
    const plan = plans[i];

    if (plan.mode === 'sharp' || (plan.dIn < 0.05 && plan.dOut < 0.05)) {
      const sp = shear(curr);
      updateBounds(bounds, sp);
      if (i === 0) cmds.push(`M ${fmt(sp.x)} ${fmt(sp.y)}`);
      else cmds.push(`L ${fmt(sp.x)} ${fmt(sp.y)}`);
      continue;
    }

    const t1Raw: Point = {
      x: curr.x + plan.uBack.x * plan.dIn,
      y: curr.y + plan.uBack.y * plan.dIn,
    };
    const t2Raw: Point = {
      x: curr.x + plan.uFwd.x * plan.dOut,
      y: curr.y + plan.uFwd.y * plan.dOut,
    };

    const st1 = shear(t1Raw);
    const st2 = shear(t2Raw);
    updateBounds(bounds, st1);
    updateBounds(bounds, st2);

    if (i === 0) cmds.push(`M ${fmt(st1.x)} ${fmt(st1.y)}`);
    else cmds.push(`L ${fmt(st1.x)} ${fmt(st1.y)}`);

    if (plan.mode === 'chamfer') {
      cmds.push(`L ${fmt(st2.x)} ${fmt(st2.y)}`);
    } else {
      const dEff = Math.min(plan.dIn, plan.dOut);
      const rEff = dEff * Math.tan(plan.alpha * 0.5);
      const h = rEff * (4 / 3) * Math.tan(plan.beta * 0.25);
      const c1Raw: Point = {
        x: t1Raw.x - plan.uBack.x * h,
        y: t1Raw.y - plan.uBack.y * h,
      };
      const c2Raw: Point = {
        x: t2Raw.x - plan.uFwd.x * h,
        y: t2Raw.y - plan.uFwd.y * h,
      };
      const sc1 = shear(c1Raw);
      const sc2 = shear(c2Raw);
      updateBounds(bounds, sc1);
      updateBounds(bounds, sc2);
      cmds.push(
        `C ${fmt(sc1.x)} ${fmt(sc1.y)} ${fmt(sc2.x)} ${fmt(sc2.y)} ${fmt(st2.x)} ${fmt(st2.y)}`
      );
    }
  }

  cmds.push('Z');
  return cmds.join(' ');
}

function unionPolygons(polys: Polygon[]): MultiPolygon {
  if (polys.length === 0) return [];
  if (polys.length === 1) return [polys[0]];
  try {
    return polygonClipping.union(polys[0], ...polys.slice(1));
  } catch {
    // Fallback: iterative union ignoring any degenerate ring
    let acc: MultiPolygon = [polys[0]];
    for (let i = 1; i < polys.length; i++) {
      try {
        acc = polygonClipping.union(acc, polys[i]);
      } catch {
        acc.push(polys[i]);
      }
    }
    return acc;
  }
}

/**
 * Full parametric geometry pipeline:
 * dual-track grid -> per-segment & per-cluster boolean union -> collinear cleanup ->
 * topology-aware convex/concave rounding & chamfer -> global affine shear -> 1 path per shape.
 */
export function computeGridGeometry(
  params: FontParams,
  colTracks: TrackType[],
  cells: Record<string, CellData>,
  bridges: CellBridge[],
  cuts: CutDivider[],
  trackingPct: number
): GridGeometryResult {
  const layout = computeGridLayout(params, colTracks, cuts, trackingPct);
  const cols = colTracks.length;
  const rows = Math.max(1, params.rows);

  // Determine segments partitioned by '/' cuts
  const sortedCuts = [...cuts]
    .filter((c) => c.afterCol >= 0 && c.afterCol < cols - 1)
    .sort((a, b) => a.afterCol - b.afterCol);

  const segments: Array<{ startCol: number; endCol: number }> = [];
  let segStart = 0;
  for (const cut of sortedCuts) {
    segments.push({ startCol: segStart, endCol: cut.afterCol });
    segStart = cut.afterCol + 1;
  }
  if (cols > 0) {
    segments.push({ startCol: segStart, endCol: cols - 1 });
  }

  const colToSegment = new Map<number, number>();
  segments.forEach((seg, segIdx) => {
    for (let c = seg.startCol; c <= seg.endCol; c++) {
      colToSegment.set(c, segIdx);
    }
  });

  // Group polygons by (segmentIndex, clusterId)
  const clusterMap = new Map<
    string,
    {
      segmentIndex: number;
      polys: Polygon[];
      overrides: CellOverrideBox[];
    }
  >();

  const cellClusterKey = new Map<string, string>();

  const ensureCluster = (segIdx: number, clusterId: string) => {
    const mapKey = `${segIdx}::${clusterId}`;
    let entry = clusterMap.get(mapKey);
    if (!entry) {
      entry = { segmentIndex: segIdx, polys: [], overrides: [] };
      clusterMap.set(mapKey, entry);
    }
    return { mapKey, entry };
  };

  for (const [key, cell] of Object.entries(cells)) {
    if (!cell || cell.shape === 'empty') continue;
    const { c, r } = parseCellKey(key);
    if (c < 0 || c >= cols || r < 0 || r >= rows) continue;

    const segIdx = colToSegment.get(c) ?? 0;
    const x0 = layout.colX0[c];
    const x1 = layout.colX1[c];
    const y0 = layout.rowY0[r];
    const y1 = layout.rowY1[r];

    const polyPts = getCellPolygon(
      cell.shape,
      x0,
      y0,
      x1,
      y1,
      params.cellWidth,
      params.cellHeight
    );
    if (!polyPts || polyPts.length < 3) continue;

    const clusterId = cell.separate
      ? `__sep_${c}_${r}`
      : cell.groupId
        ? `grp_${cell.groupId}`
        : '__merged__';

    const { mapKey, entry } = ensureCluster(segIdx, clusterId);
    cellClusterKey.set(key, mapKey);
    entry.polys.push(toClippingPolygon(polyPts));
    if (cell.chamfer || cell.noCurve) {
      entry.overrides.push({
        x0,
        y0,
        x1,
        y1,
        chamfer: Boolean(cell.chamfer),
        noCurve: Boolean(cell.noCurve),
      });
    }
  }

  for (const bridge of bridges) {
    const seg1 = colToSegment.get(bridge.c1);
    const seg2 = colToSegment.get(bridge.c2);
    if (seg1 === undefined || seg2 === undefined) continue;
    const bridgePts = getBridgePolygon(bridge, layout, params);
    if (!bridgePts || bridgePts.length < 3) continue;

    const k1 = `${bridge.c1},${bridge.r1}`;
    const targetKey = cellClusterKey.get(k1) ?? `${seg1}::__merged__`;
    let entry = clusterMap.get(targetKey);
    if (!entry) {
      entry = ensureCluster(seg1, '__merged__').entry;
    }
    entry.polys.push(toClippingPolygon(bridgePts));
  }

  const shapes: RenderedShape[] = [];
  const bounds: Bounds = {
    minX: Infinity,
    minY: Infinity,
    maxX: -Infinity,
    maxY: -Infinity,
    width: 0,
    height: 0,
  };

  let shapeCounter = 0;
  for (const [clusterKey, cluster] of clusterMap.entries()) {
    const unioned = unionPolygons(cluster.polys);
    for (const poly of unioned) {
      const normalizedRings: Point[][] = [];
      const subPaths: string[] = [];

      poly.forEach((rawRing, ringIdx) => {
        const scaled: Point[] = rawRing.map(([x, y]) => ({
          x: x / POLY_SCALE,
          y: y / POLY_SCALE,
        }));
        const simplified = simplifyRing(scaled);
        if (simplified.length < 3) return;
        const wound = normalizeWinding(simplified, ringIdx === 0);
        normalizedRings.push(wound);

        const d = buildRingPathAndTrackBounds(
          wound,
          params,
          layout,
          cluster.overrides,
          bounds
        );
        if (d) subPaths.push(d);
      });

      if (subPaths.length > 0) {
        shapes.push({
          id: `shape_${shapeCounter++}_${clusterKey}`,
          segmentIndex: cluster.segmentIndex,
          pathD: subPaths.join(' '),
          rings: normalizedRings,
        });
      }
    }
  }

  if (!Number.isFinite(bounds.minX)) {
    bounds.minX = 0;
    bounds.minY = 0;
    bounds.maxX = layout.totalWidth;
    bounds.maxY = layout.totalHeight;
  }
  bounds.width = Math.max(1, bounds.maxX - bounds.minX);
  bounds.height = Math.max(1, bounds.maxY - bounds.minY);

  return { shapes, bounds, layout };
}
