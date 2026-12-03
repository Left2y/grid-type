import React, { useMemo, useState } from 'react';
import { computeGridGeometry } from '../engine/geometry';
import { resolveWordmarkGrid } from '../engine/tracks';
import { UI_STRINGS, UiLocale } from '../i18n';
import { FontProject, LetterGlyph, WordmarkDoc } from '../types/gridType';

interface DocsModalProps {
  locale: UiLocale;
  onClose: () => void;
}

export const DocsModal: React.FC<DocsModalProps> = ({ locale, onClose }) => {
  const t = UI_STRINGS[locale].modals;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="panel-index-tag" style={{ marginRight: 8 }}>
              {locale === 'zh' ? '说明' : 'DOCS'}
            </span>
            <strong>{t.docsHeading}</strong>
          </div>
          <button type="button" className="view-toggle-btn" onClick={onClose}>
            {t.closeEsc}
          </button>
        </div>

        <div style={{ fontSize: 12, lineHeight: 1.6 }}>
          <p style={{ marginTop: 0 }}>
            <strong>{t.docsIntroTitle}</strong> {t.docsIntroBody}
          </p>
          <p>
            <strong>{t.docsLinkTitle}</strong> {t.docsLinkBody}
          </p>
          <p>
            <strong>{t.docsShortcutsTitle}</strong> {t.docsShortcutsBody}
          </p>
        </div>
      </div>
    </div>
  );
};

interface PartsModalProps {
  locale: UiLocale;
  font: FontProject;
  targetKind: 'wordmark' | 'letter';
  wordmark?: WordmarkDoc;
  letter?: LetterGlyph;
  exportJson: () => string;
  onImportJson: (raw: string) => boolean;
  onResetPresets: () => void;
  onClose: () => void;
}

export const PartsModal: React.FC<PartsModalProps> = ({
  locale,
  font,
  targetKind,
  wordmark,
  letter,
  exportJson,
  onImportJson,
  onResetPresets,
  onClose,
}) => {
  const t = UI_STRINGS[locale].modals;
  const [jsonInput, setJsonInput] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const telemetry = useMemo(() => {
    if (targetKind === 'wordmark' && wordmark) {
      const res = resolveWordmarkGrid(font, wordmark);
      const geom = computeGridGeometry(
        font.params,
        res.colTracks,
        res.cells,
        res.bridges,
        res.cuts,
        wordmark.trackingPct
      );
      return {
        label: t.wordmarkName(wordmark.name),
        shapes: geom.shapes.length,
        cells: Object.keys(res.cells).length,
        bridges: res.bridges.length,
        cuts: res.cuts.length,
        linkedSpans: res.linkedSpans.length,
        bounds: geom.bounds,
      };
    }
    if (letter) {
      const geom = computeGridGeometry(
        font.params,
        letter.colTracks,
        letter.cells,
        letter.bridges,
        [],
        0
      );
      return {
        label: t.letterChar(letter.char),
        shapes: geom.shapes.length,
        cells: Object.keys(letter.cells).length,
        bridges: letter.bridges.length,
        cuts: 0,
        linkedSpans: 0,
        bounds: geom.bounds,
      };
    }
    return null;
  }, [font, letter, t, targetKind, wordmark]);

  const handleLoadJsonDump = () => {
    setJsonInput(exportJson());
    setStatusMsg(t.jsonLoadedMsg);
  };

  const handleImport = () => {
    const ok = onImportJson(jsonInput);
    setStatusMsg(ok ? t.importOkMsg : t.importErrMsg);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="panel-index-tag" style={{ marginRight: 8 }}>
              {locale === 'zh' ? '部件' : 'PARTS'}
            </span>
            <strong>{t.partsHeading}</strong>
          </div>
          <button type="button" className="view-toggle-btn" onClick={onClose}>
            {t.closeEsc}
          </button>
        </div>

        {telemetry && (
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 11,
              background: 'var(--bg-canvas)',
              padding: 10,
              border: '1px solid var(--border)',
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 6,
            }}
          >
            <div>
              {t.targetLabel}: {telemetry.label}
            </div>
            <div>
              {t.svgShapes}: {telemetry.shapes}
            </div>
            <div>
              {t.activeCells}: {telemetry.cells}
            </div>
            <div>
              {t.bridges}: {telemetry.bridges}
            </div>
            <div>
              {t.cutsLinked}: {telemetry.cuts} / {telemetry.linkedSpans}
            </div>
            <div>
              {t.bbox}: {Math.round(telemetry.bounds.width)} ×{' '}
              {Math.round(telemetry.bounds.height)}
            </div>
          </div>
        )}

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn-dark" onClick={handleLoadJsonDump}>
            {t.dumpJson}
          </button>
          <button type="button" className="btn-dark" onClick={handleImport}>
            {t.importJson}
          </button>
          <button
            type="button"
            className="inspector-btn danger"
            style={{ marginLeft: 'auto' }}
            onClick={() => {
              onResetPresets();
              setStatusMsg(t.resetOkMsg);
            }}
          >
            {t.resetPresets}
          </button>
        </div>

        {statusMsg && (
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>
            ◆ {statusMsg}
          </div>
        )}

        <textarea
          className="modal-code-box"
          placeholder={t.jsonPlaceholder}
          value={jsonInput}
          onChange={(e) => setJsonInput(e.target.value)}
        />
      </div>
    </div>
  );
};
