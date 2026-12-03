import { Bounds, FontProject, LetterGlyph } from '../types/gridType';
import { RenderedShape, computeGridGeometry } from './geometry';

export interface TypesetGlyphInstance {
  char: string;
  xOffset: number;
  width: number;
  missing: boolean;
  shapes: RenderedShape[];
  letter?: LetterGlyph;
}

export interface TypesetResult {
  glyphs: TypesetGlyphInstance[];
  missingChars: string[];
  missingCount: number;
  bounds: Bounds;
}

export function findLetterForChar(
  letters: LetterGlyph[],
  ch: string
): LetterGlyph | undefined {
  const exact = letters.find((l) => l.char === ch);
  if (exact) return exact;
  const lower = letters.find((l) => l.char.toLowerCase() === ch.toLowerCase());
  return lower;
}

/**
 * Typesets an arbitrary text string using the font's `02 Letters` glyph library.
 */
export function typesetText(
  font: FontProject,
  text: string,
  trackingPct: number
): TypesetResult {
  const glyphs: TypesetGlyphInstance[] = [];
  const missingSet = new Set<string>();
  let missingCount = 0;

  let cursorX = 0;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const baseTracking = (font.params.cellWidth * trackingPct) / 100;
  const spaceAdvance = font.params.cellWidth * 1.15;

  const chars = Array.from(text);
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch === ' ') {
      cursorX += spaceAdvance + baseTracking;
      continue;
    }

    const letter = findLetterForChar(font.letters, ch);
    if (!letter) {
      missingCount++;
      missingSet.add(ch);
      const placeholderW = font.params.cellWidth * 1.6;
      const placeholderH = font.params.rows * font.params.cellHeight * 0.7;
      glyphs.push({
        char: ch,
        xOffset: cursorX,
        width: placeholderW,
        missing: true,
        shapes: [],
      });
      minX = Math.min(minX, cursorX);
      minY = Math.min(minY, 0);
      maxX = Math.max(maxX, cursorX + placeholderW);
      maxY = Math.max(maxY, placeholderH);
      cursorX += placeholderW + baseTracking;
      continue;
    }

    const geom = computeGridGeometry(
      font.params,
      letter.colTracks,
      letter.cells,
      letter.bridges,
      [],
      0
    );

    const gMinX = geom.shapes.length > 0 ? geom.bounds.minX : 0;
    const gMaxX = geom.shapes.length > 0 ? geom.bounds.maxX : geom.layout.totalWidth;
    const gWidth = Math.max(font.params.cellWidth * 0.5, gMaxX - gMinX);
    const xOffset = cursorX - gMinX;

    glyphs.push({
      char: ch,
      xOffset,
      width: gWidth,
      missing: false,
      shapes: geom.shapes,
      letter,
    });

    minX = Math.min(minX, cursorX);
    minY = Math.min(minY, geom.bounds.minY);
    maxX = Math.max(maxX, cursorX + gWidth);
    maxY = Math.max(maxY, geom.bounds.maxY);

    const letterExtra = letter.trackingPct
      ? (font.params.cellWidth * letter.trackingPct) / 100
      : 0;
    cursorX += gWidth + baseTracking + letterExtra;
  }

  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 200;
    maxY = 100;
  }

  return {
    glyphs,
    missingChars: Array.from(missingSet),
    missingCount,
    bounds: {
      minX,
      minY,
      maxX,
      maxY,
      width: Math.max(1, maxX - minX),
      height: Math.max(1, maxY - minY),
    },
  };
}

export function buildStandaloneSvg(
  shapeGroups: Array<{ transform?: string; pathD: string }>,
  bounds: Bounds,
  padding = 20
): string {
  const vx = (bounds.minX - padding).toFixed(2);
  const vy = (bounds.minY - padding).toFixed(2);
  const vw = (bounds.width + padding * 2).toFixed(2);
  const vh = (bounds.height + padding * 2).toFixed(2);

  const paths = shapeGroups
    .map((g) =>
      g.transform
        ? `  <path fill-rule="evenodd" transform="${g.transform}" d="${g.pathD}" />`
        : `  <path fill-rule="evenodd" d="${g.pathD}" />`
    )
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx} ${vy} ${vw} ${vh}" fill="currentColor">\n${paths}\n</svg>\n`;
}

export function downloadSvg(svgString: string, filename: string): void {
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.svg') ? filename : `${filename}.svg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

export async function copySvgToClipboard(svgString: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(svgString);
    return true;
  } catch {
    return false;
  }
}
