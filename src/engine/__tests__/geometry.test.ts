import { describe, expect, it } from 'vitest';
import { createPresetFonts } from '../../data/presets';
import {
  CellData,
  FontParams,
  TrackType,
  cellKey,
} from '../../types/gridType';
import { computeGridGeometry } from '../geometry';
import { buildStandaloneSvg, typesetText } from '../svgExport';
import {
  applyShear,
  computeGridLayout,
  invertShear,
  resolveWordmarkGrid,
} from '../tracks';

function makeBaseParams(overrides: Partial<FontParams> = {}): FontParams {
  return {
    cellWidth: 100,
    cellHeight: 100,
    counterWidthPct: 100,
    counterHeightPct: 68,
    shiftXPct: 0,
    shiftYPct: 0,
    roundOuterPct: 0,
    roundInnerPct: 0,
    chamferWPct: 25,
    chamferHPct: 25,
    slantVerticalDeg: 0,
    slantHorizontalDeg: 0,
    rows: 3,
    belowBaseline: 0,
    rowTracks: ['cell', 'counter', 'cell'],
    ...overrides,
  };
}

describe('Dual-track layout & shear math', () => {
  it('computes non-uniform cell vs counter track widths and shift safely', () => {
    const params = makeBaseParams({
      cellWidth: 100,
      cellHeight: 80,
      counterWidthPct: 50,
      counterHeightPct: 25,
      shiftXPct: 80,
      shiftYPct: -80,
    });
    const colTracks: TrackType[] = ['cell', 'counter', 'counter', 'cell'];
    const layout = computeGridLayout(params, colTracks, [], 0);

    expect(layout.colWidths[0]).toBe(100);
    expect(layout.colWidths[3]).toBe(100);
    // Counter 0 shifted wider than Counter 1 when shiftXPct > 0
    expect(layout.colWidths[1]).toBeGreaterThan(layout.colWidths[2]);
    // Bounds safety: no collapsed <= 0 tracks
    layout.colWidths.forEach((w) => expect(w).toBeGreaterThan(0));
    layout.rowHeights.forEach((h) => expect(h).toBeGreaterThan(0));
  });

  it('round-trips applyShear and invertShear within 1e-6 for 27deg vertical and horizontal slant', () => {
    const baselineY = 300;
    const vTan = Math.tan((27 * Math.PI) / 180);
    const hTan = Math.tan((14 * Math.PI) / 180);
    const samples = [
      { x: 0, y: 0 },
      { x: 145.5, y: 210.25 },
      { x: 420, y: 300 },
      { x: -30, y: 410 },
    ];
    for (const pt of samples) {
      const sheared = applyShear(pt.x, pt.y, baselineY, vTan, hTan);
      const restored = invertShear(sheared.x, sheared.y, baselineY, vTan, hTan);
      expect(Math.abs(restored.x - pt.x)).toBeLessThan(1e-6);
      expect(Math.abs(restored.y - pt.y)).toBeLessThan(1e-6);
    }
  });
});

describe('Boolean union, collinear cleanup & topology-aware rounding', () => {
  it('unions adjacent full cells into 1 clean 4-vertex outer ring', () => {
    const params = makeBaseParams({ rows: 2, rowTracks: ['cell', 'cell'] });
    const cells: Record<string, CellData> = {
      [cellKey(0, 0)]: { shape: 'full' },
      [cellKey(1, 0)]: { shape: 'full' },
      [cellKey(0, 1)]: { shape: 'full' },
      [cellKey(1, 1)]: { shape: 'full' },
    };
    const res = computeGridGeometry(
      params,
      ['cell', 'cell'],
      cells,
      [],
      [],
      0
    );
    expect(res.shapes.length).toBe(1);
    expect(res.shapes[0].rings.length).toBe(1);
    expect(res.shapes[0].rings[0].length).toBe(4);
  });

  it('distinguishes outer convex vs inner concave hole corners on hollow O', () => {
    const params = makeBaseParams({
      roundOuterPct: 40,
      roundInnerPct: 0,
      rows: 3,
      rowTracks: ['cell', 'counter', 'cell'],
    });
    const colTracks: TrackType[] = ['cell', 'counter', 'cell'];
    const cells: Record<string, CellData> = {
      '0,0': { shape: 'full' },
      '1,0': { shape: 'full' },
      '2,0': { shape: 'full' },
      '0,1': { shape: 'full' },
      '2,1': { shape: 'full' },
      '0,2': { shape: 'full' },
      '1,2': { shape: 'full' },
      '2,2': { shape: 'full' },
    };
    const res = computeGridGeometry(params, colTracks, cells, [], [], 0);
    expect(res.shapes.length).toBe(1);
    const shape = res.shapes[0];
    expect(shape.rings.length).toBe(2); // outer + inner hole

    // Cubic bezier commands 'C' emitted only 4 times (outer 4 corners); inner corners stay sharp
    const cMatches = shape.pathD.match(/\bC\b/g) ?? [];
    expect(cMatches.length).toBe(4);
  });

  it('keeps separate cells as independent vector shapes', () => {
    const params = makeBaseParams({ rows: 1, rowTracks: ['cell'] });
    const cells: Record<string, CellData> = {
      '0,0': { shape: 'full', separate: true },
      '1,0': { shape: 'full', separate: true },
    };
    const res = computeGridGeometry(
      params,
      ['cell', 'cell'],
      cells,
      [],
      [],
      0
    );
    expect(res.shapes.length).toBe(2);
  });

  it('clamps extreme Round outer = 100% without NaN or infinite coordinates', () => {
    const params = makeBaseParams({
      cellWidth: 100,
      cellHeight: 40,
      roundOuterPct: 100,
      roundInnerPct: 100,
      rows: 3,
      rowTracks: ['cell', 'counter', 'cell'],
    });
    const cells: Record<string, CellData> = {
      '0,0': { shape: 'full' },
      '1,0': { shape: 'full' },
      '0,1': { shape: 'full' },
      '0,2': { shape: 'full' },
      '1,2': { shape: 'full' },
    };
    const res = computeGridGeometry(
      params,
      ['cell', 'cell'],
      cells,
      [],
      [],
      0
    );
    expect(res.shapes.length).toBe(1);
    expect(res.shapes[0].pathD.includes('NaN')).toBe(false);
    expect(Number.isFinite(res.bounds.width)).toBe(true);
    expect(Number.isFinite(res.bounds.height)).toBe(true);
  });
});

describe('Linked wordmark propagation & SVG export', () => {
  it('propagates LetterGlyph edits immediately to linked Wordmark spans', () => {
    const fonts = createPresetFonts();
    const roundy = fonts.find((f) => f.id === 'font_roundy')!;
    const reboot = roundy.wordmarks.find((w) => w.name === 'Reboot')!;
    const letterT = roundy.letters.find((l) => l.char === 'T')!;

    expect(reboot.linkedSpans.length).toBe(6);

    // Mutate letter T bottom-right cell
    const tSpan = reboot.linkedSpans.find((s) => s.letterId === letterT.id)!;
    letterT.cells[cellKey(3, 4)] = { shape: 'arc-br' };

    const resolved = resolveWordmarkGrid(roundy, reboot);
    const propagated = resolved.cells[cellKey(tSpan.startCol + 3, 4)];
    expect(propagated?.shape).toBe('arc-br');
  });

  it('builds valid standalone SVG with fill="currentColor" and viewBox', () => {
    const fonts = createPresetFonts();
    const roboOne = fonts[0];
    const ts = typesetText(roboOne, 'robo', 15);
    expect(ts.missingCount).toBe(0);
    expect(ts.glyphs.length).toBe(4);

    const svg = buildStandaloneSvg(
      ts.glyphs.flatMap((g) =>
        g.shapes.map((s) => ({
          transform: `translate(${g.xOffset.toFixed(2)}, 0)`,
          pathD: s.pathD,
        }))
      ),
      ts.bounds
    );
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toContain('fill="currentColor"');
    expect(svg).toContain('viewBox="');
    expect(svg).toContain('<path fill-rule="evenodd"');
  });
});
