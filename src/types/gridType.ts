export type TrackType = 'cell' | 'counter';

export type CellShape =
  | 'empty'
  | 'full'
  | 'tri-tl'
  | 'tri-tr'
  | 'tri-bl'
  | 'tri-br'
  | 'diag-slash'
  | 'diag-backslash'
  | 'half-top'
  | 'half-bottom'
  | 'half-left'
  | 'half-right'
  | 'trap-tl'
  | 'trap-tr'
  | 'trap-bl'
  | 'trap-br'
  | 'arc-tl'
  | 'arc-tr'
  | 'arc-bl'
  | 'arc-br';

export interface CellData {
  shape: CellShape;
  separate?: boolean;
  groupId?: string;
  chamfer?: boolean;
  noCurve?: boolean;
}

export interface CellBridge {
  id: string;
  c1: number;
  r1: number;
  c2: number;
  r2: number;
}

export interface CutDivider {
  afterCol: number;
  kerningPct: number;
}

export interface LinkedSpan {
  id: string;
  letterId: string;
  startCol: number;
  colCount: number;
}

export interface LetterGlyph {
  id: string;
  char: string;
  cols: number;
  colTracks: TrackType[];
  cells: Record<string, CellData>;
  bridges: CellBridge[];
  trackingPct?: number;
}

export interface WordmarkDoc {
  id: string;
  name: string;
  cols: number;
  colTracks: TrackType[];
  cells: Record<string, CellData>;
  bridges: CellBridge[];
  cuts: CutDivider[];
  linkedSpans: LinkedSpan[];
  trackingPct: number;
}

export interface FontParams {
  cellWidth: number;
  cellHeight: number;
  counterWidthPct: number;
  counterHeightPct: number;
  shiftXPct: number;
  shiftYPct: number;
  roundOuterPct: number;
  roundInnerPct: number;
  chamferWPct: number;
  chamferHPct: number;
  slantVerticalDeg: number;
  slantHorizontalDeg: number;
  rows: number;
  belowBaseline: number;
  rowTracks: TrackType[];
}

export interface FontProject {
  id: string;
  name: string;
  params: FontParams;
  wordmarks: WordmarkDoc[];
  letters: LetterGlyph[];
  testWords: string[];
}

export type EditorTool = 'select' | 'fill' | 'connect' | 'split' | 'arc' | 'tilt';
export type AccentColor = 'red' | 'yellow';
export type SurfaceMode = 'light' | 'dark';
export type PreviewSwatch = 0 | 1 | 2 | 3;

export interface Point {
  x: number;
  y: number;
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export function cellKey(c: number, r: number): string {
  return `${c},${r}`;
}

export function parseCellKey(key: string): { c: number; r: number } {
  const [cStr, rStr] = key.split(',');
  return { c: Number(cStr), r: Number(rStr) };
}
