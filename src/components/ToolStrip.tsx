import React from 'react';
import { UI_STRINGS, UiLocale } from '../i18n';
import { EditorTool } from '../types/gridType';

interface ToolStripProps {
  locale: UiLocale;
  activeTool: EditorTool;
  canUndo: boolean;
  canRedo: boolean;
  onSelectTool: (tool: EditorTool) => void;
  onUndo: () => void;
  onRedo: () => void;
}

const TOOL_META: Array<{ id: EditorTool; keyLabel: string; num: string }> = [
  { id: 'select', keyLabel: 'V', num: '01' },
  { id: 'fill', keyLabel: 'F', num: '02' },
  { id: 'connect', keyLabel: 'S', num: '03' },
  { id: 'split', keyLabel: 'T', num: '04' },
  { id: 'arc', keyLabel: 'O', num: '05' },
  { id: 'tilt', keyLabel: 'K', num: '06' },
];

export const ToolStrip: React.FC<ToolStripProps> = ({
  locale,
  activeTool,
  canUndo,
  canRedo,
  onSelectTool,
  onUndo,
  onRedo,
}) => {
  const t = UI_STRINGS[locale].tools;
  return (
    <div className="tool-strip">
      {TOOL_META.map((item) => {
        const isActive = activeTool === item.id;
        const label = t[item.id];
        return (
          <div
            key={item.id}
            className={`chamfer-shell tool-btn-shell ${isActive ? 'active' : ''}`}
          >
            <div className="chamfer-inner">
              <button
                type="button"
                className="tool-btn"
                onClick={() => onSelectTool(item.id)}
                title={`${label} (${item.keyLabel})`}
              >
                <span className="tool-btn-sub">
                  {item.keyLabel} {item.num}
                </span>
                <span className="tool-btn-label">{label}</span>
              </button>
            </div>
          </div>
        );
      })}

      <button
        type="button"
        className="history-btn"
        disabled={!canUndo}
        onClick={onUndo}
        title={t.undoTitle}
      >
        ◀ {locale === 'zh' ? t.undo : '⌘Z'}
      </button>
      <button
        type="button"
        className="history-btn"
        disabled={!canRedo}
        onClick={onRedo}
        title={t.redoTitle}
      >
        ▶ {locale === 'zh' ? t.redo : '⇧⌘Z'}
      </button>
    </div>
  );
};
