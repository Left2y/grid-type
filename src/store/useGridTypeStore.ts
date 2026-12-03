import { useCallback, useEffect, useRef, useState } from 'react';
import { createPresetFonts } from '../data/presets';
import { resolveWordmarkGrid } from '../engine/tracks';
import { UiLocale } from '../i18n';
import {
  AccentColor,
  CellBridge,
  CellData,
  CellShape,
  CutDivider,
  EditorTool,
  FontParams,
  FontProject,
  LetterGlyph,
  LinkedSpan,
  PreviewSwatch,
  SurfaceMode,
  TrackType,
  WordmarkDoc,
  cellKey,
  parseCellKey,
} from '../types/gridType';

const STORAGE_KEY = 'gridtype_v1_state';
const MAX_HISTORY = 60;

export interface EditorDocumentState {
  fonts: FontProject[];
  activeFontId: string;
  activeTarget: { kind: 'wordmark' | 'letter'; id: string };
  testWord: string;
  previewTrackingPct: number;
}

export interface GridTypePersistedState extends EditorDocumentState {
  accent: AccentColor;
  surface: SurfaceMode;
  previewSwatch: PreviewSwatch;
  locale: UiLocale;
}

interface HistoryState {
  past: EditorDocumentState[];
  present: EditorDocumentState;
  future: EditorDocumentState[];
}

function makeDefaultDocument(): EditorDocumentState {
  const fonts = createPresetFonts();
  const activeFont = fonts[0];
  return {
    fonts,
    activeFontId: activeFont.id,
    activeTarget: { kind: 'wordmark', id: activeFont.wordmarks[0].id },
    testWord: 'robo',
    previewTrackingPct: 15,
  };
}

function loadInitialState(): GridTypePersistedState {
  const fallbackDoc = makeDefaultDocument();
  const defaults: GridTypePersistedState = {
    ...fallbackDoc,
    accent: 'red',
    surface: 'light',
    previewSwatch: 0,
    locale: 'zh',
  };

  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<GridTypePersistedState>;
    if (!Array.isArray(parsed.fonts) || parsed.fonts.length === 0) return defaults;
    const activeFont =
      parsed.fonts.find((f) => f.id === parsed.activeFontId) ?? parsed.fonts[0];
    const targetValid =
      parsed.activeTarget &&
      (parsed.activeTarget.kind === 'wordmark'
        ? activeFont.wordmarks.some((w) => w.id === parsed.activeTarget?.id)
        : activeFont.letters.some((l) => l.id === parsed.activeTarget?.id));

    return {
      fonts: parsed.fonts,
      activeFontId: activeFont.id,
      activeTarget: targetValid
        ? parsed.activeTarget!
        : activeFont.wordmarks[0]
          ? { kind: 'wordmark', id: activeFont.wordmarks[0].id }
          : { kind: 'letter', id: activeFont.letters[0]?.id ?? '' },
      testWord: typeof parsed.testWord === 'string' ? parsed.testWord : 'robo',
      previewTrackingPct:
        typeof parsed.previewTrackingPct === 'number' ? parsed.previewTrackingPct : 15,
      accent: parsed.accent === 'yellow' ? 'yellow' : 'red',
      surface: parsed.surface === 'dark' ? 'dark' : 'light',
      previewSwatch:
        parsed.previewSwatch === 0 ||
        parsed.previewSwatch === 1 ||
        parsed.previewSwatch === 2 ||
        parsed.previewSwatch === 3
          ? parsed.previewSwatch
          : 0,
      locale: parsed.locale === 'en' ? 'en' : 'zh',
    };
  } catch {
    return defaults;
  }
}

let uidSeq = 1;
function uid(prefix: string): string {
  uidSeq += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidSeq}`;
}

function cloneDoc(doc: EditorDocumentState): EditorDocumentState {
  return structuredClone(doc);
}

function insertColumnAtStart(
  cells: Record<string, CellData>,
  bridges: CellBridge[],
  colTracks: TrackType[]
): {
  colTracks: TrackType[];
  cells: Record<string, CellData>;
  bridges: CellBridge[];
} {
  const nextCells: Record<string, CellData> = {};
  for (const [k, cell] of Object.entries(cells)) {
    const { c, r } = parseCellKey(k);
    nextCells[cellKey(c + 1, r)] = cell;
  }
  const nextBridges = bridges.map((b) => ({ ...b, c1: b.c1 + 1, c2: b.c2 + 1 }));
  return {
    colTracks: ['cell', ...colTracks],
    cells: nextCells,
    bridges: nextBridges,
  };
}

function removeColumnAt(
  targetCol: number,
  cols: number,
  colTracks: TrackType[],
  cells: Record<string, CellData>,
  bridges: CellBridge[]
): {
  cols: number;
  colTracks: TrackType[];
  cells: Record<string, CellData>;
  bridges: CellBridge[];
} {
  const nextColTracks = colTracks.filter((_, i) => i !== targetCol);
  const nextCells: Record<string, CellData> = {};
  for (const [k, cell] of Object.entries(cells)) {
    const { c, r } = parseCellKey(k);
    if (c === targetCol) continue;
    nextCells[cellKey(c > targetCol ? c - 1 : c, r)] = cell;
  }
  const nextBridges = bridges
    .filter((b) => b.c1 !== targetCol && b.c2 !== targetCol)
    .map((b) => ({
      ...b,
      c1: b.c1 > targetCol ? b.c1 - 1 : b.c1,
      c2: b.c2 > targetCol ? b.c2 - 1 : b.c2,
    }));
  return {
    cols: Math.max(1, cols - 1),
    colTracks: nextColTracks,
    cells: nextCells,
    bridges: nextBridges,
  };
}

function insertRowAtTop(
  cells: Record<string, CellData>,
  bridges: CellBridge[]
): { cells: Record<string, CellData>; bridges: CellBridge[] } {
  const nextCells: Record<string, CellData> = {};
  for (const [k, cell] of Object.entries(cells)) {
    const { c, r } = parseCellKey(k);
    nextCells[cellKey(c, r + 1)] = cell;
  }
  const nextBridges = bridges.map((b) => ({ ...b, r1: b.r1 + 1, r2: b.r2 + 1 }));
  return { cells: nextCells, bridges: nextBridges };
}

function removeRowAt(
  targetRow: number,
  cells: Record<string, CellData>,
  bridges: CellBridge[]
): { cells: Record<string, CellData>; bridges: CellBridge[] } {
  const nextCells: Record<string, CellData> = {};
  for (const [k, cell] of Object.entries(cells)) {
    const { c, r } = parseCellKey(k);
    if (r === targetRow) continue;
    nextCells[cellKey(c, r > targetRow ? r - 1 : r)] = cell;
  }
  const nextBridges = bridges
    .filter((b) => b.r1 !== targetRow && b.r2 !== targetRow)
    .map((b) => ({
      ...b,
      r1: b.r1 > targetRow ? b.r1 - 1 : b.r1,
      r2: b.r2 > targetRow ? b.r2 - 1 : b.r2,
    }));
  return { cells: nextCells, bridges: nextBridges };
}

function materializeSpanIntoWordmark(
  font: FontProject,
  wm: WordmarkDoc,
  spanId: string
): WordmarkDoc {
  const span = wm.linkedSpans.find((s) => s.id === spanId);
  if (!span) return wm;
  const resolved = resolveWordmarkGrid(font, wm);
  const nextCells = { ...resolved.cells };
  const nextBridges = resolved.bridges.map((b) => ({ ...b }));
  const nextSpans = resolved.linkedSpans.filter((s) => s.id !== spanId);

  return {
    ...wm,
    cols: resolved.cols,
    colTracks: resolved.colTracks,
    cells: nextCells,
    bridges: nextBridges,
    cuts: resolved.cuts,
    linkedSpans: nextSpans,
  };
}

export function useGridTypeStore() {
  const [initial] = useState(loadInitialState);

  const [history, setHistory] = useState<HistoryState>(() => ({
    past: [],
    present: {
      fonts: initial.fonts,
      activeFontId: initial.activeFontId,
      activeTarget: initial.activeTarget,
      testWord: initial.testWord,
      previewTrackingPct: initial.previewTrackingPct,
    },
    future: [],
  }));

  const [accent, setAccent] = useState<AccentColor>(initial.accent);
  const [surface, setSurface] = useState<SurfaceMode>(initial.surface);
  const [previewSwatch, setPreviewSwatch] = useState<PreviewSwatch>(initial.previewSwatch);
  const [locale, setLocale] = useState<UiLocale>(initial.locale);

  const [tool, setTool] = useState<EditorTool>('select');
  const [selectedCells, setSelectedCells] = useState<Set<string>>(() => new Set());
  const [viewClean, setViewClean] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [overviewMode, setOverviewMode] = useState(false);
  const [showPreview, setShowPreview] = useState(true);
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');

  // Coalesce continuous slider drags into a single undo step
  const transactionBaseRef = useRef<EditorDocumentState | null>(null);
  const lastSavedJsonRef = useRef<string | null>(null);

  const commitDoc = useCallback(
    (updater: (prev: EditorDocumentState) => EditorDocumentState, recordUndo = true) => {
      setHistory((h) => {
        const nextPresent = updater(h.present);
        if (nextPresent === h.present) return h;
        if (!recordUndo) {
          return { ...h, present: nextPresent };
        }
        const past = [...h.past, h.present].slice(-MAX_HISTORY);
        return { past, present: nextPresent, future: [] };
      });
    },
    []
  );

  const beginTransaction = useCallback(() => {
    setHistory((h) => {
      if (!transactionBaseRef.current) {
        transactionBaseRef.current = cloneDoc(h.present);
      }
      return h;
    });
  }, []);

  const endTransaction = useCallback(() => {
    const base = transactionBaseRef.current;
    transactionBaseRef.current = null;
    if (!base) return;
    setHistory((h) => {
      if (JSON.stringify(base) === JSON.stringify(h.present)) return h;
      const past = [...h.past, base].slice(-MAX_HISTORY);
      return { past, present: h.present, future: [] };
    });
  }, []);

  const undo = useCallback(() => {
    setHistory((h) => {
      if (h.past.length === 0) return h;
      const prev = h.past[h.past.length - 1];
      return {
        past: h.past.slice(0, -1),
        present: prev,
        future: [h.present, ...h.future].slice(0, MAX_HISTORY),
      };
    });
  }, []);

  const redo = useCallback(() => {
    setHistory((h) => {
      if (h.future.length === 0) return h;
      const next = h.future[0];
      return {
        past: [...h.past, h.present].slice(-MAX_HISTORY),
        present: next,
        future: h.future.slice(1),
      };
    });
  }, []);

  // Debounced localStorage persistence
  useEffect(() => {
    const payload: GridTypePersistedState = {
      ...history.present,
      accent,
      surface,
      previewSwatch,
      locale,
    };
    const json = JSON.stringify(payload);
    if (lastSavedJsonRef.current === null) {
      lastSavedJsonRef.current = json;
      return;
    }
    if (lastSavedJsonRef.current === json) return;

    setSaveState('saving');
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, json);
        lastSavedJsonRef.current = json;
      } catch {
        // Ignore storage quota issues
      }
      setSaveState('saved');
    }, 260);
    return () => window.clearTimeout(timer);
  }, [history.present, accent, surface, previewSwatch, locale]);

  const doc = history.present;
  const activeFont =
    doc.fonts.find((f) => f.id === doc.activeFontId) ?? doc.fonts[0];

  const activeWordmark =
    doc.activeTarget.kind === 'wordmark'
      ? activeFont.wordmarks.find((w) => w.id === doc.activeTarget.id) ??
        activeFont.wordmarks[0]
      : undefined;

  const activeLetter =
    doc.activeTarget.kind === 'letter'
      ? activeFont.letters.find((l) => l.id === doc.activeTarget.id)
      : undefined;

  const updateActiveFont = useCallback(
    (fn: (font: FontProject) => FontProject, recordUndo = true) => {
      commitDoc(
        (prev) => ({
          ...prev,
          fonts: prev.fonts.map((f) => (f.id === prev.activeFontId ? fn(f) : f)),
        }),
        recordUndo
      );
    },
    [commitDoc]
  );

  // Font management
  const selectFont = useCallback(
    (fontId: string) => {
      setSelectedCells(new Set());
      commitDoc((prev) => {
        const targetFont = prev.fonts.find((f) => f.id === fontId);
        if (!targetFont) return prev;
        const nextTarget = targetFont.wordmarks[0]
          ? { kind: 'wordmark' as const, id: targetFont.wordmarks[0].id }
          : { kind: 'letter' as const, id: targetFont.letters[0]?.id ?? '' };
        const defaultTestWord =
          targetFont.testWords[0] ?? targetFont.wordmarks[0]?.name ?? 'TEST';
        return {
          ...prev,
          activeFontId: fontId,
          activeTarget: nextTarget,
          testWord: defaultTestWord,
          previewTrackingPct: targetFont.wordmarks[0]?.trackingPct ?? 15,
        };
      }, true);
    },
    [commitDoc]
  );

  const renameFont = useCallback(
    (name: string) => {
      updateActiveFont((f) => ({ ...f, name }));
    },
    [updateActiveFont]
  );

  const createNewFont = useCallback(() => {
    const newFontId = uid('font');
    const wmId = uid('wm');
    const letId = uid('let');
    const cols = 12;
    const colTracks: TrackType[] = Array.from({ length: cols }, (_, i) =>
      i % 3 === 1 ? 'counter' : 'cell'
    );
    const newFont: FontProject = {
      id: newFontId,
      name: `Custom ${doc.fonts.length + 1}`,
      params: {
        cellWidth: 90,
        cellHeight: 90,
        counterWidthPct: 100,
        counterHeightPct: 60,
        shiftXPct: 0,
        shiftYPct: 0,
        roundOuterPct: 20,
        roundInnerPct: 0,
        chamferWPct: 25,
        chamferHPct: 25,
        slantVerticalDeg: 0,
        slantHorizontalDeg: 0,
        rows: 5,
        belowBaseline: 0,
        rowTracks: ['cell', 'counter', 'cell', 'counter', 'cell'],
      },
      wordmarks: [
        {
          id: wmId,
          name: 'UNTITLED',
          cols,
          colTracks,
          cells: {},
          bridges: [],
          cuts: [],
          linkedSpans: [],
          trackingPct: 15,
        },
      ],
      letters: [
        {
          id: letId,
          char: 'A',
          cols: 3,
          colTracks: ['cell', 'counter', 'cell'],
          cells: {
            '0,0': { shape: 'full' },
            '1,0': { shape: 'full' },
            '2,0': { shape: 'full' },
            '0,1': { shape: 'full' },
            '2,1': { shape: 'full' },
            '0,2': { shape: 'full' },
            '1,2': { shape: 'full' },
            '2,2': { shape: 'full' },
            '0,3': { shape: 'full' },
            '2,3': { shape: 'full' },
            '0,4': { shape: 'full' },
            '2,4': { shape: 'full' },
          },
          bridges: [],
        },
      ],
      testWords: ['AAA'],
    };
    setSelectedCells(new Set());
    commitDoc((prev) => ({
      ...prev,
      fonts: [...prev.fonts, newFont],
      activeFontId: newFontId,
      activeTarget: { kind: 'wordmark', id: wmId },
      testWord: 'AAA',
      previewTrackingPct: 15,
    }));
  }, [commitDoc, doc.fonts.length]);

  const duplicateFont = useCallback(() => {
    const copy = structuredClone(activeFont);
    copy.id = uid('font');
    copy.name = `${activeFont.name} Copy`;
    setSelectedCells(new Set());
    commitDoc((prev) => ({
      ...prev,
      fonts: [...prev.fonts, copy],
      activeFontId: copy.id,
      activeTarget: copy.wordmarks[0]
        ? { kind: 'wordmark', id: copy.wordmarks[0].id }
        : { kind: 'letter', id: copy.letters[0]?.id ?? '' },
    }));
  }, [activeFont, commitDoc]);

  const updateFontParams = useCallback(
    (patch: Partial<FontParams>, recordUndo = true) => {
      updateActiveFont(
        (f) => ({ ...f, params: { ...f.params, ...patch } }),
        recordUndo
      );
    },
    [updateActiveFont]
  );

  // Target selection
  const selectTarget = useCallback(
    (kind: 'wordmark' | 'letter', id: string) => {
      setSelectedCells(new Set());
      setOverviewMode(false);
      commitDoc(
        (prev) => ({
          ...prev,
          activeTarget: { kind, id },
        }),
        false
      );
    },
    [commitDoc]
  );

  const createWordmark = useCallback(() => {
    const id = uid('wm');
    const newWm: WordmarkDoc = {
      id,
      name: `WORD ${activeFont.wordmarks.length + 1}`,
      cols: 12,
      colTracks: Array.from({ length: 12 }, (_, i) =>
        i % 3 === 1 ? 'counter' : 'cell'
      ),
      cells: {},
      bridges: [],
      cuts: [],
      linkedSpans: [],
      trackingPct: 15,
    };
    setSelectedCells(new Set());
    setOverviewMode(false);
    commitDoc((prev) => ({
      ...prev,
      fonts: prev.fonts.map((f) =>
        f.id === prev.activeFontId
          ? { ...f, wordmarks: [...f.wordmarks, newWm] }
          : f
      ),
      activeTarget: { kind: 'wordmark', id },
    }));
  }, [activeFont.wordmarks.length, commitDoc]);

  const createLetter = useCallback(() => {
    const id = uid('let');
    const used = new Set(activeFont.letters.map((l) => l.char));
    const candidates = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    const nextChar =
      Array.from(candidates).find((ch) => !used.has(ch)) ?? '?';

    const newLetter: LetterGlyph = {
      id,
      char: nextChar,
      cols: 4,
      colTracks: ['cell', 'counter', 'counter', 'cell'],
      cells: {},
      bridges: [],
      trackingPct: 0,
    };
    setSelectedCells(new Set());
    setOverviewMode(false);
    commitDoc((prev) => ({
      ...prev,
      fonts: prev.fonts.map((f) =>
        f.id === prev.activeFontId ? { ...f, letters: [...f.letters, newLetter] } : f
      ),
      activeTarget: { kind: 'letter', id },
    }));
  }, [activeFont.letters, commitDoc]);

  // Helper to update the active target (wordmark or letter), automatically routing linked columns back to their source LetterGlyph!
  const mutateActiveGrid = useCallback(
    (
      fn: (
        grid: {
          cols: number;
          colTracks: TrackType[];
          cells: Record<string, CellData>;
          bridges: CellBridge[];
        },
        kind: 'wordmark' | 'letter'
      ) => {
        cols?: number;
        colTracks?: TrackType[];
        cells?: Record<string, CellData>;
        bridges?: CellBridge[];
      },
      recordUndo = true
    ) => {
      updateActiveFont((font) => {
        if (doc.activeTarget.kind === 'letter') {
          return {
            ...font,
            letters: font.letters.map((l) => {
              if (l.id !== doc.activeTarget.id) return l;
              const res = fn(
                {
                  cols: l.cols,
                  colTracks: l.colTracks,
                  cells: l.cells,
                  bridges: l.bridges,
                },
                'letter'
              );
              return { ...l, ...res };
            }),
          };
        }

        return {
          ...font,
          wordmarks: font.wordmarks.map((wm) => {
            if (wm.id !== doc.activeTarget.id) return wm;
            const res = fn(
              {
                cols: wm.cols,
                colTracks: wm.colTracks,
                cells: wm.cells,
                bridges: wm.bridges,
              },
              'wordmark'
            );
            return { ...wm, ...res };
          }),
        };
      }, recordUndo);
    },
    [doc.activeTarget.id, doc.activeTarget.kind, updateActiveFont]
  );

  // Cell sculpting that respects LinkedSpan routing!
  const setCellsShape = useCallback(
    (
      updates: Array<{ c: number; r: number; shape: CellShape }>,
      recordUndo = true
    ) => {
      updateActiveFont((font) => {
        if (doc.activeTarget.kind === 'letter') {
          return {
            ...font,
            letters: font.letters.map((l) => {
              if (l.id !== doc.activeTarget.id) return l;
              const nextCells = { ...l.cells };
              for (const u of updates) {
                const k = cellKey(u.c, u.r);
                if (u.shape === 'empty') delete nextCells[k];
                else nextCells[k] = { ...nextCells[k], shape: u.shape };
              }
              return { ...l, cells: nextCells };
            }),
          };
        }

        const wm = font.wordmarks.find((w) => w.id === doc.activeTarget.id);
        if (!wm) return font;
        const resolved = resolveWordmarkGrid(font, wm);
        const wmCells = { ...wm.cells };
        const letterEdits = new Map<string, Record<string, CellData>>();

        for (const u of updates) {
          const spanInfo = resolved.colToSpanMap.get(u.c);
          if (spanInfo) {
            let lCells = letterEdits.get(spanInfo.letter.id);
            if (!lCells) {
              lCells = { ...spanInfo.letter.cells };
              letterEdits.set(spanInfo.letter.id, lCells);
            }
            const lk = cellKey(spanInfo.localCol, u.r);
            if (u.shape === 'empty') delete lCells[lk];
            else lCells[lk] = { ...lCells[lk], shape: u.shape };
          } else {
            const k = cellKey(u.c, u.r);
            if (u.shape === 'empty') delete wmCells[k];
            else wmCells[k] = { ...wmCells[k], shape: u.shape };
          }
        }

        return {
          ...font,
          letters:
            letterEdits.size > 0
              ? font.letters.map((l) =>
                  letterEdits.has(l.id) ? { ...l, cells: letterEdits.get(l.id)! } : l
                )
              : font.letters,
          wordmarks: font.wordmarks.map((w) =>
            w.id === wm.id ? { ...w, cells: wmCells } : w
          ),
        };
      }, recordUndo);
    },
    [doc.activeTarget.id, doc.activeTarget.kind, updateActiveFont]
  );

  const updateSelectedCellsProps = useCallback(
    (
      keys: string[],
      patch: Partial<CellData> | 'clear'
    ) => {
      updateActiveFont((font) => {
        if (doc.activeTarget.kind === 'letter') {
          return {
            ...font,
            letters: font.letters.map((l) => {
              if (l.id !== doc.activeTarget.id) return l;
              const nextCells = { ...l.cells };
              for (const k of keys) {
                if (patch === 'clear') {
                  delete nextCells[k];
                } else {
                  const prev = nextCells[k] ?? { shape: 'full' as const };
                  if (patch.shape === 'empty') delete nextCells[k];
                  else nextCells[k] = { ...prev, ...patch };
                }
              }
              return { ...l, cells: nextCells };
            }),
          };
        }

        const wm = font.wordmarks.find((w) => w.id === doc.activeTarget.id);
        if (!wm) return font;
        const resolved = resolveWordmarkGrid(font, wm);
        const wmCells = { ...wm.cells };
        const letterEdits = new Map<string, Record<string, CellData>>();

        for (const k of keys) {
          const { c, r } = parseCellKey(k);
          const spanInfo = resolved.colToSpanMap.get(c);
          if (spanInfo) {
            let lCells = letterEdits.get(spanInfo.letter.id);
            if (!lCells) {
              lCells = { ...spanInfo.letter.cells };
              letterEdits.set(spanInfo.letter.id, lCells);
            }
            const lk = cellKey(spanInfo.localCol, r);
            if (patch === 'clear') {
              delete lCells[lk];
            } else {
              const prev = lCells[lk] ?? { shape: 'full' as const };
              if (patch.shape === 'empty') delete lCells[lk];
              else lCells[lk] = { ...prev, ...patch };
            }
          } else {
            if (patch === 'clear') {
              delete wmCells[k];
            } else {
              const prev = wmCells[k] ?? { shape: 'full' as const };
              if (patch.shape === 'empty') delete wmCells[k];
              else wmCells[k] = { ...prev, ...patch };
            }
          }
        }

        return {
          ...font,
          letters:
            letterEdits.size > 0
              ? font.letters.map((l) =>
                  letterEdits.has(l.id) ? { ...l, cells: letterEdits.get(l.id)! } : l
                )
              : font.letters,
          wordmarks: font.wordmarks.map((w) =>
            w.id === wm.id ? { ...w, cells: wmCells } : w
          ),
        };
      });
    },
    [doc.activeTarget.id, doc.activeTarget.kind, updateActiveFont]
  );

  const addBridge = useCallback(
    (c1: number, r1: number, c2: number, r2: number) => {
      if (c1 === c2 && r1 === r2) return;
      updateActiveFont((font) => {
        if (doc.activeTarget.kind === 'letter') {
          return {
            ...font,
            letters: font.letters.map((l) =>
              l.id === doc.activeTarget.id
                ? {
                    ...l,
                    bridges: [...l.bridges, { id: uid('br'), c1, r1, c2, r2 }],
                  }
                : l
            ),
          };
        }

        const wm = font.wordmarks.find((w) => w.id === doc.activeTarget.id);
        if (!wm) return font;
        const resolved = resolveWordmarkGrid(font, wm);
        const s1 = resolved.colToSpanMap.get(c1);
        const s2 = resolved.colToSpanMap.get(c2);

        if (s1 && s2 && s1.span.id === s2.span.id) {
          return {
            ...font,
            letters: font.letters.map((l) =>
              l.id === s1.letter.id
                ? {
                    ...l,
                    bridges: [
                      ...l.bridges,
                      {
                        id: uid('br'),
                        c1: s1.localCol,
                        r1,
                        c2: s2.localCol,
                        r2,
                      },
                    ],
                  }
                : l
            ),
          };
        }

        return {
          ...font,
          wordmarks: font.wordmarks.map((w) =>
            w.id === wm.id
              ? {
                  ...w,
                  bridges: [...w.bridges, { id: uid('br'), c1, r1, c2, r2 }],
                }
              : w
          ),
        };
      });
    },
    [doc.activeTarget.id, doc.activeTarget.kind, updateActiveFont]
  );

  const removeBridge = useCallback(
    (bridgeId: string) => {
      updateActiveFont((font) => {
        if (doc.activeTarget.kind === 'letter') {
          return {
            ...font,
            letters: font.letters.map((l) =>
              l.id === doc.activeTarget.id
                ? { ...l, bridges: l.bridges.filter((b) => b.id !== bridgeId) }
                : l
            ),
          };
        }
        // Check if composite span bridge id
        if (bridgeId.includes('__')) {
          const [spanId, rawBridgeId] = bridgeId.split('__');
          const wm = font.wordmarks.find((w) => w.id === doc.activeTarget.id);
          const span = wm?.linkedSpans.find((s) => s.id === spanId);
          if (span) {
            return {
              ...font,
              letters: font.letters.map((l) =>
                l.id === span.letterId
                  ? { ...l, bridges: l.bridges.filter((b) => b.id !== rawBridgeId) }
                  : l
              ),
            };
          }
        }
        return {
          ...font,
          wordmarks: font.wordmarks.map((w) =>
            w.id === doc.activeTarget.id
              ? { ...w, bridges: w.bridges.filter((b) => b.id !== bridgeId) }
              : w
          ),
        };
      });
    },
    [doc.activeTarget.id, doc.activeTarget.kind, updateActiveFont]
  );

  // Track & topology operations
  const toggleColTrack = useCallback(
    (col: number) => {
      updateActiveFont((font) => {
        if (doc.activeTarget.kind === 'letter') {
          return {
            ...font,
            letters: font.letters.map((l) => {
              if (l.id !== doc.activeTarget.id) return l;
              const next = [...l.colTracks];
              next[col] = next[col] === 'cell' ? 'counter' : 'cell';
              return { ...l, colTracks: next };
            }),
          };
        }
        const wm = font.wordmarks.find((w) => w.id === doc.activeTarget.id);
        if (!wm) return font;
        const resolved = resolveWordmarkGrid(font, wm);
        const spanInfo = resolved.colToSpanMap.get(col);
        if (spanInfo) {
          return {
            ...font,
            letters: font.letters.map((l) => {
              if (l.id !== spanInfo.letter.id) return l;
              const next = [...l.colTracks];
              next[spanInfo.localCol] =
                next[spanInfo.localCol] === 'cell' ? 'counter' : 'cell';
              return { ...l, colTracks: next };
            }),
          };
        }
        const next = [...wm.colTracks];
        next[col] = next[col] === 'cell' ? 'counter' : 'cell';
        return {
          ...font,
          wordmarks: font.wordmarks.map((w) =>
            w.id === wm.id ? { ...w, colTracks: next } : w
          ),
        };
      });
    },
    [doc.activeTarget.id, doc.activeTarget.kind, updateActiveFont]
  );

  const toggleRowTrack = useCallback(
    (row: number) => {
      updateActiveFont((font) => {
        const next = [...font.params.rowTracks];
        next[row] = next[row] === 'cell' ? 'counter' : 'cell';
        return { ...font, params: { ...font.params, rowTracks: next } };
      });
    },
    [updateActiveFont]
  );

  const addColRight = useCallback(() => {
    mutateActiveGrid((grid) => ({
      cols: grid.cols + 1,
      colTracks: [...grid.colTracks, 'cell'],
    }));
  }, [mutateActiveGrid]);

  const addColLeft = useCallback(() => {
    updateActiveFont((font) => {
      if (doc.activeTarget.kind === 'letter') {
        return {
          ...font,
          letters: font.letters.map((l) => {
            if (l.id !== doc.activeTarget.id) return l;
            const shifted = insertColumnAtStart(l.cells, l.bridges, l.colTracks);
            return { ...l, cols: l.cols + 1, ...shifted };
          }),
        };
      }
      return {
        ...font,
        wordmarks: font.wordmarks.map((wm) => {
          if (wm.id !== doc.activeTarget.id) return wm;
          const shifted = insertColumnAtStart(wm.cells, wm.bridges, wm.colTracks);
          return {
            ...wm,
            cols: wm.cols + 1,
            ...shifted,
            cuts: wm.cuts.map((c) => ({ ...c, afterCol: c.afterCol + 1 })),
            linkedSpans: wm.linkedSpans.map((s) => ({
              ...s,
              startCol: s.startCol + 1,
            })),
          };
        }),
      };
    });
  }, [doc.activeTarget.id, doc.activeTarget.kind, updateActiveFont]);

  const removeCol = useCallback(
    (targetCol?: number) => {
      setSelectedCells(new Set());
      updateActiveFont((font) => {
        if (doc.activeTarget.kind === 'letter') {
          return {
            ...font,
            letters: font.letters.map((l) => {
              if (l.id !== doc.activeTarget.id || l.cols <= 1) return l;
              const col = targetCol ?? l.cols - 1;
              return {
                ...l,
                ...removeColumnAt(col, l.cols, l.colTracks, l.cells, l.bridges),
              };
            }),
          };
        }

        return {
          ...font,
          wordmarks: font.wordmarks.map((wm) => {
            if (wm.id !== doc.activeTarget.id) return wm;
            const resolved = resolveWordmarkGrid(font, wm);
            if (resolved.cols <= 1) return wm;
            const col = targetCol ?? resolved.cols - 1;
            const spanInfo = resolved.colToSpanMap.get(col);
            const baseWm = spanInfo
              ? materializeSpanIntoWordmark(font, wm, spanInfo.span.id)
              : {
                  ...wm,
                  cols: resolved.cols,
                  colTracks: resolved.colTracks,
                  cells: resolved.cells,
                  bridges: resolved.bridges,
                  cuts: resolved.cuts,
                  linkedSpans: resolved.linkedSpans,
                };

            const nextGrid = removeColumnAt(
              col,
              baseWm.cols,
              baseWm.colTracks,
              baseWm.cells,
              baseWm.bridges
            );
            const nextCuts: CutDivider[] = [];
            const seen = new Set<number>();
            for (const cut of baseWm.cuts) {
              let nextAfter = cut.afterCol;
              if (cut.afterCol >= col) nextAfter -= 1;
              if (nextAfter >= 0 && nextAfter < nextGrid.cols - 1 && !seen.has(nextAfter)) {
                seen.add(nextAfter);
                nextCuts.push({ ...cut, afterCol: nextAfter });
              }
            }
            const nextSpans = baseWm.linkedSpans.map((s) =>
              s.startCol > col ? { ...s, startCol: s.startCol - 1 } : s
            );

            return {
              ...baseWm,
              ...nextGrid,
              cuts: nextCuts,
              linkedSpans: nextSpans,
            };
          }),
        };
      });
    },
    [doc.activeTarget.id, doc.activeTarget.kind, updateActiveFont]
  );

  const addRowBottom = useCallback(() => {
    updateActiveFont((font) => ({
      ...font,
      params: {
        ...font.params,
        rows: font.params.rows + 1,
        rowTracks: [...font.params.rowTracks, 'cell'],
      },
    }));
  }, [updateActiveFont]);

  const addRowTop = useCallback(() => {
    updateActiveFont((font) => ({
      ...font,
      params: {
        ...font.params,
        rows: font.params.rows + 1,
        rowTracks: ['cell', ...font.params.rowTracks],
      },
      wordmarks: font.wordmarks.map((wm) => ({
        ...wm,
        ...insertRowAtTop(wm.cells, wm.bridges),
      })),
      letters: font.letters.map((l) => ({
        ...l,
        ...insertRowAtTop(l.cells, l.bridges),
      })),
    }));
  }, [updateActiveFont]);

  const removeRow = useCallback(
    (targetRow?: number) => {
      setSelectedCells(new Set());
      updateActiveFont((font) => {
        if (font.params.rows <= 1) return font;
        const row = targetRow ?? font.params.rows - 1;
        const nextRows = font.params.rows - 1;
        const nextRowTracks = font.params.rowTracks.filter((_, i) => i !== row);
        return {
          ...font,
          params: {
            ...font.params,
            rows: nextRows,
            belowBaseline: Math.min(font.params.belowBaseline, Math.max(0, nextRows - 1)),
            rowTracks: nextRowTracks,
          },
          wordmarks: font.wordmarks.map((wm) => ({
            ...wm,
            ...removeRowAt(row, wm.cells, wm.bridges),
          })),
          letters: font.letters.map((l) => ({
            ...l,
            ...removeRowAt(row, l.cells, l.bridges),
          })),
        };
      });
    },
    [updateActiveFont]
  );

  // Cuts & Kerning
  const toggleCut = useCallback(
    (afterCol: number) => {
      updateActiveFont((font) => {
        if (doc.activeTarget.kind !== 'wordmark') return font;
        return {
          ...font,
          wordmarks: font.wordmarks.map((wm) => {
            if (wm.id !== doc.activeTarget.id) return wm;
            const exists = wm.cuts.some((c) => c.afterCol === afterCol);
            const nextCuts = exists
              ? wm.cuts.filter((c) => c.afterCol !== afterCol)
              : [...wm.cuts, { afterCol, kerningPct: 0 }].sort(
                  (a, b) => a.afterCol - b.afterCol
                );
            return { ...wm, cuts: nextCuts };
          }),
        };
      });
    },
    [doc.activeTarget.id, doc.activeTarget.kind, updateActiveFont]
  );

  const setCutKerning = useCallback(
    (afterCol: number, kerningPct: number) => {
      updateActiveFont((font) => ({
        ...font,
        wordmarks: font.wordmarks.map((wm) => {
          if (wm.id !== doc.activeTarget.id) return wm;
          return {
            ...wm,
            cuts: wm.cuts.map((c) =>
              c.afterCol === afterCol ? { ...c, kerningPct } : c
            ),
          };
        }),
      }));
    },
    [doc.activeTarget.id, updateActiveFont]
  );

  // Bidirectional Wordmark <-> Letter Linking
  const linkWordmarkLetters = useCallback(
    (wordmarkId: string) => {
      updateActiveFont((font) => {
        const wm = font.wordmarks.find((w) => w.id === wordmarkId);
        if (!wm) return font;
        const resolved = resolveWordmarkGrid(font, wm);
        const sortedCuts = [...resolved.cuts].sort((a, b) => a.afterCol - b.afterCol);

        const segments: Array<{ startCol: number; endCol: number }> = [];
        let s = 0;
        for (const cut of sortedCuts) {
          segments.push({ startCol: s, endCol: cut.afterCol });
          s = cut.afterCol + 1;
        }
        segments.push({ startCol: s, endCol: resolved.cols - 1 });

        const newLetters = [...font.letters];
        const nextSpans: LinkedSpan[] = [...resolved.linkedSpans];
        const nextWmCells = { ...resolved.cells };
        const nextWmBridges = [...resolved.bridges];
        const nameChars = Array.from(wm.name);

        segments.forEach((seg, segIdx) => {
          // Skip segments already covered by a LinkedSpan
          const alreadyLinked = resolved.linkedSpans.some(
            (sp) => sp.startCol === seg.startCol
          );
          if (alreadyLinked) return;

          const segCols = seg.endCol - seg.startCol + 1;
          if (segCols <= 0) return;

          const segTracks = resolved.colTracks.slice(seg.startCol, seg.endCol + 1);
          const segCells: Record<string, CellData> = {};
          let hasContent = false;
          for (const [k, cell] of Object.entries(resolved.cells)) {
            const { c, r } = parseCellKey(k);
            if (c >= seg.startCol && c <= seg.endCol && cell.shape !== 'empty') {
              segCells[cellKey(c - seg.startCol, r)] = { ...cell };
              delete nextWmCells[k];
              hasContent = true;
            }
          }
          if (!hasContent) return;

          const segBridges: CellBridge[] = [];
          for (let i = nextWmBridges.length - 1; i >= 0; i--) {
            const b = nextWmBridges[i];
            if (
              b.c1 >= seg.startCol &&
              b.c1 <= seg.endCol &&
              b.c2 >= seg.startCol &&
              b.c2 <= seg.endCol
            ) {
              segBridges.push({
                ...b,
                c1: b.c1 - seg.startCol,
                c2: b.c2 - seg.startCol,
              });
              nextWmBridges.splice(i, 1);
            }
          }

          const guessChar = nameChars[segIdx] ?? '?';
          const newLetter: LetterGlyph = {
            id: uid('let'),
            char: guessChar,
            cols: segCols,
            colTracks: segTracks,
            cells: segCells,
            bridges: segBridges,
          };
          newLetters.push(newLetter);
          nextSpans.push({
            id: uid('span'),
            letterId: newLetter.id,
            startCol: seg.startCol,
            colCount: segCols,
          });
        });

        nextSpans.sort((a, b) => a.startCol - b.startCol);

        return {
          ...font,
          letters: newLetters,
          wordmarks: font.wordmarks.map((w) =>
            w.id === wm.id
              ? {
                  ...w,
                  cols: resolved.cols,
                  colTracks: resolved.colTracks,
                  cells: nextWmCells,
                  bridges: nextWmBridges,
                  cuts: resolved.cuts,
                  linkedSpans: nextSpans,
                }
              : w
          ),
        };
      });
    },
    [updateActiveFont]
  );

  const unlinkSpan = useCallback(
    (wordmarkId: string, spanId: string) => {
      updateActiveFont((font) => ({
        ...font,
        wordmarks: font.wordmarks.map((w) =>
          w.id === wordmarkId ? materializeSpanIntoWordmark(font, w, spanId) : w
        ),
      }));
    },
    [updateActiveFont]
  );

  const dropLetterOntoWordmark = useCallback(
    (wordmarkId: string, letterId: string, targetCol: number | null, altCopy: boolean) => {
      updateActiveFont((font) => {
        const letter = font.letters.find((l) => l.id === letterId);
        const wm = font.wordmarks.find((w) => w.id === wordmarkId);
        if (!letter || !wm) return font;

        const resolved = resolveWordmarkGrid(font, wm);
        const targetSpanInfo =
          targetCol !== null ? resolved.colToSpanMap.get(targetCol) : undefined;

        if (targetSpanInfo) {
          const span = targetSpanInfo.span;
          if (!altCopy) {
            // Replace linked span with dropped letter
            const delta = letter.cols - span.colCount;
            const beforeTracks = resolved.colTracks.slice(0, span.startCol);
            const afterTracks = resolved.colTracks.slice(span.startCol + span.colCount);
            const nextColTracks = [...beforeTracks, ...letter.colTracks, ...afterTracks];

            const nextCells: Record<string, CellData> = {};
            for (const [k, cell] of Object.entries(wm.cells)) {
              const { c, r } = parseCellKey(k);
              if (c < span.startCol) nextCells[k] = cell;
              else if (c >= span.startCol + span.colCount) {
                nextCells[cellKey(c + delta, r)] = cell;
              }
            }
            const nextBridges = wm.bridges.map((b) => ({
              ...b,
              c1: b.c1 >= span.startCol + span.colCount ? b.c1 + delta : b.c1,
              c2: b.c2 >= span.startCol + span.colCount ? b.c2 + delta : b.c2,
            }));
            const nextCuts = resolved.cuts.map((c) => ({
              ...c,
              afterCol: c.afterCol >= span.startCol ? c.afterCol + delta : c.afterCol,
            }));
            const nextSpans = resolved.linkedSpans.map((s) => {
              if (s.id === span.id) {
                return { ...s, letterId: letter.id, colCount: letter.cols };
              }
              return s.startCol > span.startCol
                ? { ...s, startCol: s.startCol + delta }
                : s;
            });

            return {
              ...font,
              wordmarks: font.wordmarks.map((w) =>
                w.id === wm.id
                  ? {
                      ...w,
                      cols: nextColTracks.length,
                      colTracks: nextColTracks,
                      cells: nextCells,
                      bridges: nextBridges,
                      cuts: nextCuts,
                      linkedSpans: nextSpans,
                    }
                  : w
              ),
            };
          } else {
            // Alt-copy onto span: unlink & bake copy of dropped letter
            const unlinked = materializeSpanIntoWordmark(font, wm, span.id);
            const delta = letter.cols - span.colCount;
            const nextColTracks = [
              ...unlinked.colTracks.slice(0, span.startCol),
              ...letter.colTracks,
              ...unlinked.colTracks.slice(span.startCol + span.colCount),
            ];
            const nextCells: Record<string, CellData> = {};
            for (const [k, cell] of Object.entries(unlinked.cells)) {
              const { c, r } = parseCellKey(k);
              if (c < span.startCol) nextCells[k] = cell;
              else if (c >= span.startCol + span.colCount) {
                nextCells[cellKey(c + delta, r)] = cell;
              }
            }
            for (const [lk, lCell] of Object.entries(letter.cells)) {
              const { c, r } = parseCellKey(lk);
              nextCells[cellKey(span.startCol + c, r)] = { ...lCell };
            }
            const nextBridges = unlinked.bridges
              .filter(
                (b) =>
                  !(
                    b.c1 >= span.startCol &&
                    b.c1 < span.startCol + span.colCount &&
                    b.c2 >= span.startCol &&
                    b.c2 < span.startCol + span.colCount
                  )
              )
              .map((b) => ({
                ...b,
                c1: b.c1 >= span.startCol + span.colCount ? b.c1 + delta : b.c1,
                c2: b.c2 >= span.startCol + span.colCount ? b.c2 + delta : b.c2,
              }));
            for (const lb of letter.bridges) {
              nextBridges.push({
                ...lb,
                id: uid('br'),
                c1: span.startCol + lb.c1,
                c2: span.startCol + lb.c2,
              });
            }
            return {
              ...font,
              wordmarks: font.wordmarks.map((w) =>
                w.id === wm.id
                  ? {
                      ...w,
                      cols: nextColTracks.length,
                      colTracks: nextColTracks,
                      cells: nextCells,
                      bridges: nextBridges,
                      cuts: unlinked.cuts.map((c) => ({
                        ...c,
                        afterCol:
                          c.afterCol >= span.startCol ? c.afterCol + delta : c.afterCol,
                      })),
                      linkedSpans: unlinked.linkedSpans.map((s) =>
                        s.startCol > span.startCol
                          ? { ...s, startCol: s.startCol + delta }
                          : s
                      ),
                    }
                  : w
              ),
            };
          }
        }

        // Append letter to the end of the wordmark
        const startCol = resolved.cols;
        const nextColTracks = [...resolved.colTracks, ...letter.colTracks];
        const nextCuts =
          startCol > 0
            ? [...resolved.cuts, { afterCol: startCol - 1, kerningPct: 0 }]
            : [...resolved.cuts];

        if (!altCopy) {
          const newSpan: LinkedSpan = {
            id: uid('span'),
            letterId: letter.id,
            startCol,
            colCount: letter.cols,
          };
          return {
            ...font,
            wordmarks: font.wordmarks.map((w) =>
              w.id === wm.id
                ? {
                    ...w,
                    cols: nextColTracks.length,
                    colTracks: nextColTracks,
                    cuts: nextCuts,
                    linkedSpans: [...resolved.linkedSpans, newSpan],
                  }
                : w
            ),
          };
        }

        const nextCells = { ...wm.cells };
        for (const [lk, lCell] of Object.entries(letter.cells)) {
          const { c, r } = parseCellKey(lk);
          nextCells[cellKey(startCol + c, r)] = { ...lCell };
        }
        const nextBridges = [
          ...wm.bridges,
          ...letter.bridges.map((lb) => ({
            ...lb,
            id: uid('br'),
            c1: startCol + lb.c1,
            c2: startCol + lb.c2,
          })),
        ];

        return {
          ...font,
          wordmarks: font.wordmarks.map((w) =>
            w.id === wm.id
              ? {
                  ...w,
                  cols: nextColTracks.length,
                  colTracks: nextColTracks,
                  cells: nextCells,
                  bridges: nextBridges,
                  cuts: nextCuts,
                  linkedSpans: resolved.linkedSpans,
                }
              : w
          ),
        };
      });
    },
    [updateActiveFont]
  );

  // Target Inspector (07 Wordmark / 07 Letter)
  const updateTargetMeta = useCallback(
    (patch: { name?: string; char?: string; trackingPct?: number }, recordUndo = true) => {
      updateActiveFont((font) => {
        if (doc.activeTarget.kind === 'wordmark') {
          return {
            ...font,
            wordmarks: font.wordmarks.map((w) =>
              w.id === doc.activeTarget.id
                ? {
                    ...w,
                    name: patch.name !== undefined ? patch.name : w.name,
                    trackingPct:
                      patch.trackingPct !== undefined ? patch.trackingPct : w.trackingPct,
                  }
                : w
            ),
          };
        }
        return {
          ...font,
          letters: font.letters.map((l) =>
            l.id === doc.activeTarget.id
              ? {
                  ...l,
                  char: patch.char !== undefined ? patch.char : l.char,
                  trackingPct:
                    patch.trackingPct !== undefined ? patch.trackingPct : l.trackingPct,
                }
              : l
          ),
        };
      }, recordUndo);
    },
    [doc.activeTarget.id, doc.activeTarget.kind, updateActiveFont]
  );

  const duplicateActiveTarget = useCallback(() => {
    setSelectedCells(new Set());
    commitDoc((prev) => {
      const font = prev.fonts.find((f) => f.id === prev.activeFontId);
      if (!font) return prev;
      if (prev.activeTarget.kind === 'wordmark') {
        const src = font.wordmarks.find((w) => w.id === prev.activeTarget.id);
        if (!src) return prev;
        const copy: WordmarkDoc = {
          ...structuredClone(src),
          id: uid('wm'),
          name: `${src.name} 2`,
        };
        return {
          ...prev,
          fonts: prev.fonts.map((f) =>
            f.id === font.id ? { ...f, wordmarks: [...f.wordmarks, copy] } : f
          ),
          activeTarget: { kind: 'wordmark', id: copy.id },
        };
      }
      const src = font.letters.find((l) => l.id === prev.activeTarget.id);
      if (!src) return prev;
      const copy: LetterGlyph = {
        ...structuredClone(src),
        id: uid('let'),
      };
      return {
        ...prev,
        fonts: prev.fonts.map((f) =>
          f.id === font.id ? { ...f, letters: [...f.letters, copy] } : f
        ),
        activeTarget: { kind: 'letter', id: copy.id },
      };
    });
  }, [commitDoc]);

  const clearActiveTarget = useCallback(() => {
    setSelectedCells(new Set());
    updateActiveFont((font) => {
      if (doc.activeTarget.kind === 'wordmark') {
        return {
          ...font,
          wordmarks: font.wordmarks.map((w) =>
            w.id === doc.activeTarget.id
              ? { ...w, cells: {}, bridges: [], linkedSpans: [] }
              : w
          ),
        };
      }
      return {
        ...font,
        letters: font.letters.map((l) =>
          l.id === doc.activeTarget.id ? { ...l, cells: {}, bridges: [] } : l
        ),
      };
    });
  }, [doc.activeTarget.id, doc.activeTarget.kind, updateActiveFont]);

  const deleteActiveTarget = useCallback(() => {
    setSelectedCells(new Set());
    commitDoc((prev) => {
      const font = prev.fonts.find((f) => f.id === prev.activeFontId);
      if (!font) return prev;
      if (prev.activeTarget.kind === 'wordmark') {
        if (font.wordmarks.length <= 1 && font.letters.length === 0) return prev;
        const nextWms = font.wordmarks.filter((w) => w.id !== prev.activeTarget.id);
        const nextTarget = nextWms[0]
          ? { kind: 'wordmark' as const, id: nextWms[0].id }
          : { kind: 'letter' as const, id: font.letters[0].id };
        return {
          ...prev,
          fonts: prev.fonts.map((f) =>
            f.id === font.id ? { ...f, wordmarks: nextWms } : f
          ),
          activeTarget: nextTarget,
        };
      }
      if (font.letters.length <= 1 && font.wordmarks.length === 0) return prev;
      const deletedId = prev.activeTarget.id;
      const nextLetters = font.letters.filter((l) => l.id !== deletedId);
      // Unlink spans referencing deleted letter safely before dropping
      const nextWordmarks = font.wordmarks.map((wm) => {
        const spans = wm.linkedSpans.filter((s) => s.letterId === deletedId);
        let cur = wm;
        for (const sp of spans) {
          cur = materializeSpanIntoWordmark(font, cur, sp.id);
        }
        return cur;
      });
      const nextTarget = nextLetters[0]
        ? { kind: 'letter' as const, id: nextLetters[0].id }
        : { kind: 'wordmark' as const, id: nextWordmarks[0].id };
      return {
        ...prev,
        fonts: prev.fonts.map((f) =>
          f.id === font.id
            ? { ...f, letters: nextLetters, wordmarks: nextWordmarks }
            : f
        ),
        activeTarget: nextTarget,
      };
    });
  }, [commitDoc]);

  // Test words & Preview
  const setTestWord = useCallback(
    (testWord: string) => {
      commitDoc((prev) => ({ ...prev, testWord }), false);
    },
    [commitDoc]
  );

  const setPreviewTrackingPct = useCallback(
    (previewTrackingPct: number) => {
      commitDoc((prev) => ({ ...prev, previewTrackingPct }), false);
    },
    [commitDoc]
  );

  const addTestWord = useCallback(
    (word: string) => {
      const trimmed = word.trim();
      if (!trimmed) return;
      updateActiveFont((f) =>
        f.testWords.includes(trimmed)
          ? f
          : { ...f, testWords: [...f.testWords, trimmed] }
      );
    },
    [updateActiveFont]
  );

  const removeTestWord = useCallback(
    (word: string) => {
      updateActiveFont((f) => ({
        ...f,
        testWords: f.testWords.filter((w) => w !== word),
      }));
    },
    [updateActiveFont]
  );

  // Project JSON Export / Import / Reset
  const exportProjectJson = useCallback(() => {
    return JSON.stringify(doc.fonts, null, 2);
  }, [doc.fonts]);

  const importProjectJson = useCallback(
    (rawJson: string): boolean => {
      try {
        const parsed = JSON.parse(rawJson);
        const list = Array.isArray(parsed) ? parsed : [parsed];
        if (!list[0]?.params || !Array.isArray(list[0]?.letters)) return false;
        const f0 = list[0] as FontProject;
        setSelectedCells(new Set());
        commitDoc((prev) => ({
          ...prev,
          fonts: list,
          activeFontId: f0.id,
          activeTarget: f0.wordmarks[0]
            ? { kind: 'wordmark', id: f0.wordmarks[0].id }
            : { kind: 'letter', id: f0.letters[0]?.id ?? '' },
        }));
        return true;
      } catch {
        return false;
      }
    },
    [commitDoc]
  );

  const resetToPresets = useCallback(() => {
    setSelectedCells(new Set());
    commitDoc(() => makeDefaultDocument());
  }, [commitDoc]);

  return {
    fonts: doc.fonts,
    activeFont,
    activeTarget: doc.activeTarget,
    activeWordmark,
    activeLetter,
    testWord: doc.testWord,
    previewTrackingPct: doc.previewTrackingPct,
    accent,
    setAccent,
    surface,
    setSurface,
    previewSwatch,
    setPreviewSwatch,
    locale,
    setLocale,
    tool,
    setTool,
    selectedCells,
    setSelectedCells,
    viewClean,
    setViewClean,
    focusMode,
    setFocusMode,
    overviewMode,
    setOverviewMode,
    showPreview,
    setShowPreview,
    saveState,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    undo,
    redo,
    beginTransaction,
    endTransaction,
    selectFont,
    renameFont,
    createNewFont,
    duplicateFont,
    updateFontParams,
    selectTarget,
    createWordmark,
    createLetter,
    setCellsShape,
    updateSelectedCellsProps,
    addBridge,
    removeBridge,
    toggleColTrack,
    toggleRowTrack,
    addColRight,
    addColLeft,
    removeCol,
    addRowBottom,
    addRowTop,
    removeRow,
    toggleCut,
    setCutKerning,
    linkWordmarkLetters,
    unlinkSpan,
    dropLetterOntoWordmark,
    updateTargetMeta,
    duplicateActiveTarget,
    clearActiveTarget,
    deleteActiveTarget,
    setTestWord,
    setPreviewTrackingPct,
    addTestWord,
    removeTestWord,
    exportProjectJson,
    importProjectJson,
    resetToPresets,
  };
}

export type GridTypeStore = ReturnType<typeof useGridTypeStore>;
