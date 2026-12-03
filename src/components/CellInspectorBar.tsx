import React, { useState } from 'react';
import { getCellPolygon } from '../engine/primitives';
import { UI_STRINGS, UiLocale } from '../i18n';
import { CellData, CellShape } from '../types/gridType';

interface CellInspectorBarProps {
  locale: UiLocale;
  selectedKeys: string[];
  cells: Record<string, CellData>;
  onApplyShape: (shape: CellShape) => void;
  onClear: () => void;
  onSetSeparate: (separate: boolean) => void;
  onToggleChamfer: () => void;
  onToggleNoCurve: () => void;
}

const PRIMITIVE_GROUPS: Record<
  'all' | 'corner' | 'trim' | 'arc',
  CellShape[]
> = {
  all: [
    'tri-tl',
    'tri-tr',
    'tri-bl',
    'tri-br',
    'diag-slash',
    'diag-backslash',
    'full',
    'half-top',
    'half-bottom',
    'half-left',
    'half-right',
    'trap-tl',
    'trap-tr',
    'trap-bl',
    'trap-br',
    'arc-tl',
    'arc-tr',
    'arc-bl',
    'arc-br',
  ],
  corner: [
    'tri-tl',
    'tri-tr',
    'tri-bl',
    'tri-br',
    'diag-slash',
    'diag-backslash',
    'full',
  ],
  trim: [
    'half-top',
    'half-bottom',
    'half-left',
    'half-right',
    'trap-tl',
    'trap-tr',
    'trap-bl',
    'trap-br',
  ],
  arc: ['arc-tl', 'arc-tr', 'arc-bl', 'arc-br'],
};

const PrimitiveIcon: React.FC<{ shape: CellShape }> = ({ shape }) => {
  const pts = getCellPolygon(shape, 1, 1, 15, 15, 14, 14);
  if (!pts) return null;
  const polyStr = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <polygon points={polyStr} fill="currentColor" />
    </svg>
  );
};

export const CellInspectorBar: React.FC<CellInspectorBarProps> = ({
  locale,
  selectedKeys,
  cells,
  onApplyShape,
  onClear,
  onSetSeparate,
  onToggleChamfer,
  onToggleNoCurve,
}) => {
  const [mode, setMode] = useState<'all' | 'corner' | 'trim' | 'arc'>('all');
  const t = UI_STRINGS[locale].cellInspector;

  if (selectedKeys.length === 0) return null;

  const selectedCells = selectedKeys.map((k) => cells[k]).filter(Boolean);
  const firstShape = selectedCells[0]?.shape;
  const allSameShape =
    selectedCells.length > 0 &&
    selectedCells.every((c) => c?.shape === firstShape);

  const anySeparate = selectedCells.some((c) => c?.separate);
  const allSeparate =
    selectedCells.length > 0 && selectedCells.every((c) => c?.separate);
  const allChamfer =
    selectedCells.length > 0 && selectedCells.every((c) => c?.chamfer);
  const allNoCurve =
    selectedCells.length > 0 && selectedCells.every((c) => c?.noCurve);

  const shapesToShow = PRIMITIVE_GROUPS[mode];

  return (
    <div className="cell-inspector-bar">
      <span className="cell-inspector-count">
        {t.selectedCount(selectedKeys.length)}
      </span>

      <select
        className="cell-mode-select"
        value={mode}
        onChange={(e) =>
          setMode(e.target.value as 'all' | 'corner' | 'trim' | 'arc')
        }
        aria-label={t.modeAriaLabel}
      >
        <option value="all">{t.modes.all}</option>
        <option value="corner">{t.modes.corner}</option>
        <option value="trim">{t.modes.trim}</option>
        <option value="arc">{t.modes.arc}</option>
      </select>

      <div className="cell-primitive-grid">
        {shapesToShow.map((shape) => (
          <button
            key={shape}
            type="button"
            className={`prim-btn ${
              allSameShape && firstShape === shape ? 'active' : ''
            }`}
            title={t.shapes[shape]}
            onClick={() => onApplyShape(shape)}
          >
            <PrimitiveIcon shape={shape} />
          </button>
        ))}
      </div>

      <div className="cell-action-group">
        <button type="button" className="cell-act-btn" onClick={onClear}>
          {t.clear}
        </button>
        <button
          type="button"
          className={`cell-act-btn ${!anySeparate && selectedCells.length > 0 ? 'active' : ''}`}
          onClick={() => onSetSeparate(false)}
        >
          {t.connect}
        </button>
        <button
          type="button"
          className={`cell-act-btn ${allSeparate ? 'active' : ''}`}
          onClick={() => onSetSeparate(true)}
        >
          {t.separate}
        </button>
        <button
          type="button"
          className={`cell-act-btn dark ${allChamfer ? 'active' : ''}`}
          onClick={onToggleChamfer}
          title={t.chamferTitle}
        >
          {t.chamfer}
        </button>
        <button
          type="button"
          className={`cell-act-btn dark ${allNoCurve ? 'active' : ''}`}
          onClick={onToggleNoCurve}
          title={t.noCurveTitle}
        >
          {t.noCurve}
        </button>
      </div>
    </div>
  );
};
