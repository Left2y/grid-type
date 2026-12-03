import {
  CellBridge,
  CellData,
  CellShape,
  CutDivider,
  FontParams,
  FontProject,
  LetterGlyph,
  LinkedSpan,
  TrackType,
  WordmarkDoc,
  cellKey,
} from '../types/gridType';

const CHAR_TOKEN_MAP: Record<string, CellShape> = {
  '.': 'empty',
  '#': 'full',
  '1': 'tri-tl',
  '2': 'tri-tr',
  '3': 'tri-bl',
  '4': 'tri-br',
  '/': 'diag-slash',
  '\\': 'diag-backslash',
  '^': 'half-top',
  '_': 'half-bottom',
  '[': 'half-left',
  ']': 'half-right',
  'q': 'arc-tl',
  'e': 'arc-tr',
  'z': 'arc-bl',
  'c': 'arc-br',
  'a': 'trap-tl',
  'd': 'trap-tr',
  's': 'trap-bl',
  'w': 'trap-br',
};

interface PatternOptions {
  separate?: boolean;
  chamferTokens?: string;
}

function fromPattern(
  lines: string[],
  opts: PatternOptions = {}
): Record<string, CellData> {
  const cells: Record<string, CellData> = {};
  const chamferSet = new Set(opts.chamferTokens ? Array.from(opts.chamferTokens) : []);

  for (let r = 0; r < lines.length; r++) {
    const rowStr = lines[r];
    for (let c = 0; c < rowStr.length; c++) {
      const token = rowStr[c];
      const shape = CHAR_TOKEN_MAP[token];
      if (!shape || shape === 'empty') continue;
      const cell: CellData = { shape };
      if (opts.separate) cell.separate = true;
      if (chamferSet.has(token) || (opts.chamferTokens === 'all' && shape === 'full')) {
        cell.chamfer = true;
      }
      cells[cellKey(c, r)] = cell;
    }
  }
  return cells;
}

function makeLetter(
  id: string,
  char: string,
  colTracks: TrackType[],
  lines: string[],
  bridges: CellBridge[] = [],
  opts: PatternOptions = {}
): LetterGlyph {
  return {
    id,
    char,
    cols: colTracks.length,
    colTracks,
    cells: fromPattern(lines, opts),
    bridges,
  };
}

function buildUnlinkedWordmarkFromLetters(
  id: string,
  name: string,
  letters: LetterGlyph[],
  chars: string[],
  trackingPct: number,
  kerningMap: Record<number, number> = {}
): WordmarkDoc {
  const colTracks: TrackType[] = [];
  const cells: Record<string, CellData> = {};
  const bridges: CellBridge[] = [];
  const cuts: CutDivider[] = [];

  chars.forEach((ch, idx) => {
    const glyph = letters.find((l) => l.char === ch) ?? letters[0];
    if (!glyph) return;
    const startCol = colTracks.length;
    for (let c = 0; c < glyph.cols; c++) {
      colTracks.push(glyph.colTracks[c]);
    }
    for (const [k, cell] of Object.entries(glyph.cells)) {
      const [cStr, rStr] = k.split(',');
      cells[cellKey(startCol + Number(cStr), Number(rStr))] = { ...cell };
    }
    for (const b of glyph.bridges) {
      bridges.push({
        ...b,
        id: `${id}_b_${idx}_${b.id}`,
        c1: startCol + b.c1,
        c2: startCol + b.c2,
      });
    }
    if (idx < chars.length - 1) {
      cuts.push({
        afterCol: colTracks.length - 1,
        kerningPct: kerningMap[idx] ?? 0,
      });
    }
  });

  return {
    id,
    name,
    cols: colTracks.length,
    colTracks,
    cells,
    bridges,
    cuts,
    linkedSpans: [],
    trackingPct,
  };
}

function buildLinkedWordmarkFromLetters(
  id: string,
  name: string,
  letters: LetterGlyph[],
  chars: string[],
  trackingPct: number,
  kerningMap: Record<number, number> = {}
): WordmarkDoc {
  const colTracks: TrackType[] = [];
  const cuts: CutDivider[] = [];
  const linkedSpans: LinkedSpan[] = [];

  chars.forEach((ch, idx) => {
    const glyph = letters.find((l) => l.char === ch) ?? letters[0];
    if (!glyph) return;
    const startCol = colTracks.length;
    for (let c = 0; c < glyph.cols; c++) {
      colTracks.push(glyph.colTracks[c]);
    }
    linkedSpans.push({
      id: `${id}_span_${idx}`,
      letterId: glyph.id,
      startCol,
      colCount: glyph.cols,
    });
    if (idx < chars.length - 1) {
      cuts.push({
        afterCol: colTracks.length - 1,
        kerningPct: kerningMap[idx] ?? 0,
      });
    }
  });

  return {
    id,
    name,
    cols: colTracks.length,
    colTracks,
    cells: {},
    bridges: [],
    cuts,
    linkedSpans,
    trackingPct,
  };
}

// ============================================================================
// 1. ROBO ONE (Default — Round outer 40%, Round inner 0%, Below baseline 1)
// ============================================================================
function createRoboOneFont(): FontProject {
  const params: FontParams = {
    cellWidth: 100,
    cellHeight: 100,
    counterWidthPct: 100,
    counterHeightPct: 68,
    shiftXPct: 0,
    shiftYPct: 0,
    roundOuterPct: 40,
    roundInnerPct: 0,
    chamferWPct: 25,
    chamferHPct: 25,
    slantVerticalDeg: 0,
    slantHorizontalDeg: 0,
    rows: 6,
    belowBaseline: 1,
    rowTracks: ['counter', 'cell', 'counter', 'counter', 'cell', 'counter'],
  };

  const T4: TrackType[] = ['cell', 'counter', 'counter', 'cell'];
  const T5: TrackType[] = ['cell', 'counter', 'counter', 'counter', 'cell'];
  const T3: TrackType[] = ['cell', 'counter', 'cell'];

  const letters: LetterGlyph[] = [
    makeLetter(
      'robo_r',
      'r',
      T4,
      [
        '....',
        '####',
        '#..#',
        '####',
        '#...',
        '...#',
      ],
      [{ id: 'r_leg', c1: 1, r1: 3, c2: 3, r2: 5 }]
    ),
    makeLetter('robo_o', 'o', T5, [
      '.....',
      '#####',
      '#...#',
      '#...#',
      '#####',
      '.....',
    ]),
    makeLetter(
      'robo_b',
      'b',
      T5,
      [
        '#....',
        '#....',
        '#####',
        '#...#',
        '#####',
        '.....',
      ]
    ),
    makeLetter('robo_e', 'e', T4, [
      '....',
      '####',
      '#..#',
      '###.',
      '####',
      '....',
    ]),
    makeLetter('robo_n', 'n', T4, [
      '....',
      '####',
      '#..#',
      '#..#',
      '#..#',
      '....',
    ]),
    makeLetter('robo_t', 't', T3, [
      '.#.',
      '###',
      '.#.',
      '.#.',
      '.##',
      '...',
    ]),
    makeLetter('robo_a', 'a', T4, [
      '....',
      '####',
      '...#',
      '####',
      '####',
      '....',
    ]),
    makeLetter('robo_s', 's', T4, [
      '....',
      '####',
      '#..4',
      '2###',
      '####',
      '....',
    ]),
    makeLetter('robo_i', 'i', ['cell'], ['.', '#', '.', '#', '#', '.']),
    makeLetter('robo_u', 'u', T4, [
      '....',
      '#..#',
      '#..#',
      '#..#',
      '####',
      '....',
    ]),
    makeLetter('robo_2', '2', T4, [
      '#...',
      '####',
      '...#',
      '####',
      '####',
      '....',
    ]),
    makeLetter('robo_0', '0', T4, [
      '####',
      '#..#',
      '#..#',
      '#..#',
      '####',
      '....',
    ]),
    makeLetter('robo_9', '9', T4, [
      '####',
      '#..#',
      '####',
      '...#',
      '####',
      '....',
    ]),
    makeLetter('robo_7', '7', T4, [
      '####',
      '...#',
      '..#.',
      '.#..',
      '.#..',
      '....',
    ]),
  ];

  const wmRobo = buildUnlinkedWordmarkFromLetters(
    'wm_robo',
    'robo',
    letters,
    ['r', 'o', 'b', 'o'],
    15
  );
  const wmOne = buildUnlinkedWordmarkFromLetters(
    'wm_one',
    'one',
    letters,
    ['o', 'n', 'e'],
    15
  );

  return {
    id: 'font_robo_one',
    name: 'Robo One',
    params,
    wordmarks: [wmRobo, wmOne],
    letters,
    testWords: ['robo', 'boor', 'orb', 'one', '2097'],
  };
}

// ============================================================================
// 2. ROUNDY (Pre-linked Reboot wordmark with R∞ e∞ B∞ O∞ O∞ T∞, Arcs & Chamfers)
// ============================================================================
function createRoundyFont(): FontProject {
  const params: FontParams = {
    cellWidth: 57,
    cellHeight: 43,
    counterWidthPct: 82,
    counterHeightPct: 38,
    shiftXPct: 0,
    shiftYPct: 0,
    roundOuterPct: 0,
    roundInnerPct: 0,
    chamferWPct: 25,
    chamferHPct: 25,
    slantVerticalDeg: 0,
    slantHorizontalDeg: 0,
    rows: 5,
    belowBaseline: 0,
    rowTracks: ['cell', 'counter', 'cell', 'counter', 'cell'],
  };

  const T5: TrackType[] = ['cell', 'counter', 'cell', 'counter', 'cell'];
  const T4: TrackType[] = ['cell', 'counter', 'counter', 'cell'];

  const letters: LetterGlyph[] = [
    makeLetter('rnd_R', 'R', T5, [
      '###e.',
      '#..#.',
      '####e',
      '#...#',
      '#...#',
    ]),
    makeLetter('rnd_e', 'e', T4, [
      'q###',
      '#..#',
      '####',
      '#...',
      '####',
    ]),
    makeLetter(
      'rnd_B',
      'B',
      T5,
      [
        '###e.',
        '#..#.',
        '####e',
        '#...#',
        '####.',
      ],
      [],
      { chamferTokens: '#' }
    ),
    makeLetter('rnd_O', 'O', T5, [
      'q##e.',
      '#..#.',
      '#..#.',
      '#..#.',
      'z##c.',
    ]),
    makeLetter('rnd_T', 'T', T4, [
      '####',
      '.#..',
      '.#..',
      '.#..',
      '.#..',
    ]),
    makeLetter('rnd_p', 'p', T4, [
      '###e',
      '#..#',
      '####',
      '#...',
      '#...',
    ]),
    makeLetter('rnd_n', 'n', T4, [
      '###e',
      '#..#',
      '#..#',
      '#..#',
      '#..#',
    ]),
    makeLetter('rnd_a', 'a', T4, [
      'q##e',
      '...#',
      'q###',
      '#..#',
      '####',
    ]),
    makeLetter('rnd_s', 's', T4, [
      'q###',
      '#...',
      '####',
      '...#',
      '###c',
    ]),
    makeLetter('rnd_0', '0', T4, [
      'q##e',
      '#..#',
      '#..#',
      '#..#',
      'z##c',
    ]),
    makeLetter('rnd_2', '2', T4, [
      '###e',
      '...#',
      'q###',
      '#...',
      '####',
    ]),
    makeLetter('rnd_9', '9', T4, [
      'q##e',
      '#..#',
      '####',
      '...#',
      '###c',
    ]),
  ];

  // Clean up O & B widths to tight 4-5 cols
  letters[0] = makeLetter('rnd_R', 'R', T5, [
    '###e.',
    '#..#.',
    '####e',
    '#...#',
    '#...#',
  ]);
  letters[2] = makeLetter('rnd_B', 'B', T5, [
    '###e.',
    '#..#.',
    '####e',
    '#...#',
    '####.',
  ]);
  letters[3] = makeLetter('rnd_O', 'O', T4, [
    'q##e',
    '#..#',
    '#..#',
    '#..#',
    'z##c',
  ]);

  const wmReboot = buildLinkedWordmarkFromLetters(
    'wm_reboot',
    'Reboot',
    letters,
    ['R', 'e', 'B', 'O', 'O', 'T'],
    17
  );
  const wmOpen = buildUnlinkedWordmarkFromLetters(
    'wm_open',
    'open',
    letters,
    ['O', 'p', 'e', 'n'],
    17
  );

  return {
    id: 'font_roundy',
    name: 'Roundy',
    params,
    wordmarks: [wmReboot, wmOpen],
    letters,
    testWords: ['Reboot', 'open', 'ROBOT', '2097'],
  };
}

// ============================================================================
// 3. ATLAS (27deg Slant Verticals, ultra-tight 25% counter)
// ============================================================================
function createAtlasFont(): FontProject {
  const params: FontParams = {
    cellWidth: 130,
    cellHeight: 103,
    counterWidthPct: 25,
    counterHeightPct: 100,
    shiftXPct: 0,
    shiftYPct: 0,
    roundOuterPct: 0,
    roundInnerPct: 0,
    chamferWPct: 25,
    chamferHPct: 25,
    slantVerticalDeg: 27,
    slantHorizontalDeg: 0,
    rows: 4,
    belowBaseline: 0,
    rowTracks: ['cell', 'counter', 'counter', 'cell'],
  };

  const T3: TrackType[] = ['cell', 'counter', 'cell'];
  const T4: TrackType[] = ['cell', 'counter', 'counter', 'cell'];

  const letters: LetterGlyph[] = [
    makeLetter('atl_A', 'A', T3, [
      '4##',
      '#.#',
      '###',
      '#.#',
    ]),
    makeLetter('atl_T', 'T', T3, [
      '###',
      '.#.',
      '.#.',
      '.#.',
    ]),
    makeLetter('atl_L', 'L', T3, [
      '#..',
      '#..',
      '#..',
      '###',
    ]),
    makeLetter('atl_S', 'S', T3, [
      '###',
      '#..',
      '###',
      '###',
    ]),
    makeLetter('atl_R', 'R', T4, [
      '###3',
      '#..#',
      '###.',
      '#..#',
    ]),
    makeLetter('atl_E', 'E', T3, [
      '###',
      '#..',
      '##.',
      '###',
    ]),
    makeLetter('atl_O', 'O', T3, [
      '###',
      '#.#',
      '#.#',
      '###',
    ]),
    makeLetter('atl_N', 'N', T4, [
      '####',
      '#..#',
      '#..#',
      '#..#',
    ]),
    makeLetter('atl_1', '1', ['cell', 'cell'], [
      '1#',
      '.#',
      '.#',
      '.#',
    ]),
    makeLetter('atl_7', '7', T3, [
      '###',
      '..#',
      '.#.',
      '.#.',
    ]),
  ];

  const wmAtlas = buildUnlinkedWordmarkFromLetters(
    'wm_atlas',
    'ATLAS',
    letters,
    ['A', 'T', 'L', 'A', 'S'],
    12
  );
  const wmRaster = buildUnlinkedWordmarkFromLetters(
    'wm_raster',
    'RASTER',
    letters,
    ['R', 'A', 'S', 'T', 'E', 'R'],
    12
  );

  return {
    id: 'font_atlas',
    name: 'Atlas',
    params,
    wordmarks: [wmAtlas, wmRaster],
    letters,
    testWords: ['RASTER', 'ATLAS', 'TEST', 'STAR'],
  };
}

// ============================================================================
// 4. ENTWURF BLOCK (Counter 150% x 28%, -10% kerning override on vektor)
// ============================================================================
function createEntwurfBlockFont(): FontProject {
  const params: FontParams = {
    cellWidth: 100,
    cellHeight: 100,
    counterWidthPct: 150,
    counterHeightPct: 28,
    shiftXPct: 0,
    shiftYPct: 0,
    roundOuterPct: 0,
    roundInnerPct: 0,
    chamferWPct: 25,
    chamferHPct: 25,
    slantVerticalDeg: 0,
    slantHorizontalDeg: 0,
    rows: 7,
    belowBaseline: 1,
    rowTracks: ['cell', 'cell', 'counter', 'cell', 'counter', 'cell', 'cell'],
  };

  const T3: TrackType[] = ['cell', 'counter', 'cell'];

  const letters: LetterGlyph[] = [
    makeLetter('ent_v', 'v', T3, [
      '...',
      '#.#',
      '#.#',
      '#.#',
      '#.#',
      '###',
      '...',
    ]),
    makeLetter('ent_e', 'e', T3, [
      '...',
      '###',
      '#.#',
      '###',
      '#..',
      '###',
      '...',
    ]),
    makeLetter('ent_k', 'k', T3, [
      '#..',
      '#.#',
      '#.#',
      '##.',
      '#.#',
      '#.#',
      '...',
    ]),
    makeLetter('ent_t', 't', T3, [
      '.#.',
      '###',
      '.#.',
      '.#.',
      '.#.',
      '.##',
      '...',
    ]),
    makeLetter('ent_o', 'o', T3, [
      '...',
      '###',
      '#.#',
      '#.#',
      '#.#',
      '###',
      '...',
    ]),
    makeLetter('ent_r', 'r', T3, [
      '...',
      '###',
      '#.#',
      '#..',
      '#..',
      '#..',
      '...',
    ]),
    makeLetter('ent_b', 'b', T3, [
      '#..',
      '#..',
      '###',
      '#.#',
      '#.#',
      '###',
      '...',
    ]),
    makeLetter('ent_n', 'n', T3, [
      '...',
      '###',
      '#.#',
      '#.#',
      '#.#',
      '#.#',
      '...',
    ]),
    makeLetter('ent_a', 'a', T3, [
      '...',
      '###',
      '..#',
      '###',
      '#.#',
      '###',
      '...',
    ]),
    makeLetter('ent_s', 's', T3, [
      '...',
      '###',
      '#..',
      '###',
      '..#',
      '###',
      '...',
    ]),
    makeLetter('ent_2', '2', T3, [
      '###',
      '..#',
      '..#',
      '###',
      '#..',
      '###',
      '...',
    ]),
    makeLetter('ent_0', '0', T3, [
      '###',
      '#.#',
      '#.#',
      '#.#',
      '#.#',
      '###',
      '...',
    ]),
  ];

  // Kerning -10% on t|o cut (index 3)
  const wmVektor = buildUnlinkedWordmarkFromLetters(
    'wm_vektor',
    'vektor',
    letters,
    ['v', 'e', 'k', 't', 'o', 'r'],
    18,
    { 3: -10 }
  );
  const wmBeton = buildUnlinkedWordmarkFromLetters(
    'wm_beton',
    'beton',
    letters,
    ['b', 'e', 't', 'o', 'n'],
    18
  );

  return {
    id: 'font_entwurf',
    name: 'Entwurf Block',
    params,
    wordmarks: [wmVektor, wmBeton],
    letters,
    testWords: ['beton', 'vektor', 'republic', '2097'],
  };
}

// ============================================================================
// 5. SEGMENTED (Narrow 14% Counter slits + Separate LED bars)
// ============================================================================
function createSegmentedFont(): FontProject {
  const params: FontParams = {
    cellWidth: 55,
    cellHeight: 100,
    counterWidthPct: 14,
    counterHeightPct: 60,
    shiftXPct: 0,
    shiftYPct: 0,
    roundOuterPct: 14,
    roundInnerPct: 0,
    chamferWPct: 25,
    chamferHPct: 25,
    slantVerticalDeg: 0,
    slantHorizontalDeg: 0,
    rows: 5,
    belowBaseline: 0,
    rowTracks: ['cell', 'counter', 'cell', 'counter', 'cell'],
  };

  const T5: TrackType[] = ['cell', 'counter', 'cell', 'counter', 'cell'];

  const letters: LetterGlyph[] = [
    makeLetter(
      'seg_L',
      'L',
      T5,
      [
        '#....',
        '#....',
        '#....',
        '#....',
        '#####',
      ],
      [],
      { separate: true }
    ),
    makeLetter(
      'seg_A',
      'A',
      T5,
      [
        '#####',
        '#...#',
        '#####',
        '#...#',
        '#...#',
      ],
      [],
      { separate: true }
    ),
    makeLetter(
      'seg_S',
      'S',
      T5,
      [
        '#####',
        '#....',
        '#####',
        '....#',
        '#####',
      ],
      [],
      { separate: true }
    ),
    makeLetter(
      'seg_E',
      'E',
      T5,
      [
        '#####',
        '#....',
        '#####',
        '#....',
        '#####',
      ],
      [],
      { separate: true }
    ),
    makeLetter(
      'seg_R',
      'R',
      T5,
      [
        '#####',
        '#...#',
        '####.',
        '#...#',
        '#...#',
      ],
      [],
      { separate: true }
    ),
    makeLetter(
      'seg_F',
      'F',
      T5,
      [
        '#####',
        '#....',
        '####.',
        '#....',
        '#....',
      ],
      [],
      { separate: true }
    ),
    makeLetter(
      'seg_U',
      'U',
      T5,
      [
        '#...#',
        '#...#',
        '#...#',
        '#...#',
        '#####',
      ],
      [],
      { separate: true }
    ),
    makeLetter(
      'seg_I',
      'I',
      ['cell', 'counter', 'cell'],
      [
        '###',
        '.#.',
        '.#.',
        '.#.',
        '###',
      ],
      [],
      { separate: true }
    ),
    makeLetter(
      'seg_O',
      'O',
      T5,
      [
        '#####',
        '#...#',
        '#...#',
        '#...#',
        '#####',
      ],
      [],
      { separate: true }
    ),
    makeLetter(
      'seg_N',
      'N',
      T5,
      [
        '#####',
        '#...#',
        '#...#',
        '#...#',
        '#...#',
      ],
      [],
      { separate: true }
    ),
  ];

  // Use clean 2-bar segment layout on Segmented letters so Counter Width 14% acts as crisp stencil gaps
  const segL = makeLetter(
    'seg_L',
    'L',
    ['cell', 'counter', 'cell', 'counter', 'cell'],
    ['#....', '#....', '#....', '#....', '#.###'],
    [],
    { separate: true }
  );
  const segA = makeLetter(
    'seg_A',
    'A',
    ['cell', 'counter', 'cell', 'counter', 'cell'],
    ['#.#.#', '#...#', '#.#.#', '#...#', '#...#'],
    [],
    { separate: true }
  );
  const segS = makeLetter(
    'seg_S',
    'S',
    ['cell', 'counter', 'cell', 'counter', 'cell'],
    ['#.###', '#....', '#.###', '....#', '###.#'],
    [],
    { separate: true }
  );
  const segE = makeLetter(
    'seg_E',
    'E',
    ['cell', 'counter', 'cell', 'counter', 'cell'],
    ['#.###', '#....', '#.###', '#....', '#.###'],
    [],
    { separate: true }
  );
  const segR = makeLetter(
    'seg_R',
    'R',
    ['cell', 'counter', 'cell', 'counter', 'cell'],
    ['#.###', '#...#', '#.#.#', '#...#', '#...#'],
    [],
    { separate: true }
  );
  letters[0] = segL;
  letters[1] = segA;
  letters[2] = segS;
  letters[3] = segE;
  letters[4] = segR;

  const wmLaser = buildUnlinkedWordmarkFromLetters(
    'wm_laser',
    'LASER',
    letters,
    ['L', 'A', 'S', 'E', 'R'],
    100
  );
  const wmFusion = buildUnlinkedWordmarkFromLetters(
    'wm_fusion',
    'FUSION',
    letters,
    ['F', 'U', 'S', 'I', 'O', 'N'],
    100
  );

  return {
    id: 'font_segmented',
    name: 'Segmented',
    params,
    wordmarks: [wmLaser, wmFusion],
    letters,
    testWords: ['laser', 'fusion', 'raser', '2097'],
  };
}

export function createPresetFonts(): FontProject[] {
  return [
    createRoboOneFont(),
    createRoundyFont(),
    createAtlasFont(),
    createEntwurfBlockFont(),
    createSegmentedFont(),
  ];
}
