import React, { useMemo } from 'react';
import { computeGridGeometry } from '../engine/geometry';
import { resolveWordmarkGrid } from '../engine/tracks';
import { UI_STRINGS, UiLocale } from '../i18n';
import { FontProject, LetterGlyph, WordmarkDoc } from '../types/gridType';

interface LeftSidebarProps {
  locale: UiLocale;
  fonts: FontProject[];
  activeFont: FontProject;
  activeTarget: { kind: 'wordmark' | 'letter'; id: string };
  overviewMode: boolean;
  onToggleOverview: () => void;
  onSelectFont: (fontId: string) => void;
  onRenameFont: (name: string) => void;
  onCreateFont: () => void;
  onDuplicateFont: () => void;
  onSelectTarget: (kind: 'wordmark' | 'letter', id: string) => void;
  onCreateWordmark: () => void;
  onCreateLetter: () => void;
}

const WordmarkThumb: React.FC<{ font: FontProject; wm: WordmarkDoc }> = ({
  font,
  wm,
}) => {
  const geom = useMemo(() => {
    const res = resolveWordmarkGrid(font, wm);
    return computeGridGeometry(
      font.params,
      res.colTracks,
      res.cells,
      res.bridges,
      res.cuts,
      wm.trackingPct
    );
  }, [font, wm]);

  const pad = 12;
  const vb = `${geom.bounds.minX - pad} ${geom.bounds.minY - pad} ${geom.bounds.width + pad * 2} ${geom.bounds.height + pad * 2}`;

  return (
    <svg
      viewBox={vb}
      style={{ width: '100%', height: '34px', display: 'block' }}
      preserveAspectRatio="xMidYMid meet"
    >
      {geom.shapes.map((s) => (
        <path key={s.id} d={s.pathD} fill="currentColor" fillRule="evenodd" />
      ))}
    </svg>
  );
};

const LetterThumb: React.FC<{ font: FontProject; letter: LetterGlyph }> = ({
  font,
  letter,
}) => {
  const geom = useMemo(
    () =>
      computeGridGeometry(
        font.params,
        letter.colTracks,
        letter.cells,
        letter.bridges,
        [],
        0
      ),
    [font.params, letter]
  );

  const pad = 14;
  const vb = `${geom.bounds.minX - pad} ${geom.bounds.minY - pad} ${geom.bounds.width + pad * 2} ${geom.bounds.height + pad * 2}`;

  return (
    <svg
      viewBox={vb}
      style={{ width: '100%', height: '22px', display: 'block' }}
      preserveAspectRatio="xMidYMid meet"
    >
      {geom.shapes.map((s) => (
        <path key={s.id} d={s.pathD} fill="currentColor" fillRule="evenodd" />
      ))}
    </svg>
  );
};

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  locale,
  fonts,
  activeFont,
  activeTarget,
  overviewMode,
  onToggleOverview,
  onSelectFont,
  onRenameFont,
  onCreateFont,
  onDuplicateFont,
  onSelectTarget,
  onCreateWordmark,
  onCreateLetter,
}) => {
  const t = UI_STRINGS[locale].left;
  const handleLetterDragStart = (
    e: React.DragEvent<HTMLDivElement>,
    letterId: string
  ) => {
    e.dataTransfer.setData('application/x-gridtype-letter', letterId);
    e.dataTransfer.setData('text/plain', letterId);
    e.dataTransfer.effectAllowed = 'copyMove';
  };

  return (
    <aside className="left-sidebar">
      <div className="left-top-meta">
        <span>{t.badgeMeta}</span>
        <button
          type="button"
          className={`overview-pill-btn ${overviewMode ? 'active' : ''}`}
          onClick={onToggleOverview}
        >
          {t.overview}
        </button>
      </div>

      <div className="logo-row">
        {/* Custom angular grid-type geometric wordmark */}
        <svg
          width="190"
          height="38"
          viewBox="0 0 220 44"
          aria-label="grid type"
          style={{ display: 'block', flexShrink: 0 }}
        >
          <g fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinejoin="miter">
            {/* g */}
            <path d="M26 14 H6 V28 H26 V38 H6" />
            {/* r */}
            <path d="M34 28 V14 H52" />
            {/* i */}
            <path d="M59 8 V10 M59 14 V28" />
            {/* d */}
            <path d="M84 4 V28 H66 V14 H84" />
            {/* t */}
            <path d="M108 6 V28 H122 M100 14 H120" />
            {/* y */}
            <path d="M128 14 V28 H148 M148 14 V38 H128" />
            {/* p */}
            <path d="M156 38 V14 H176 V28 H156" />
            {/* e */}
            <path d="M204 28 H184 V14 H204 V21 H184" />
          </g>
        </svg>

        <div className="logo-spec">
          <div>← {activeFont.params.cellHeight}pt</div>
          <div>
            {activeFont.params.slantVerticalDeg !== 0
              ? t.slantShort(activeFont.params.slantVerticalDeg)
              : t.roundShort(activeFont.params.roundOuterPct)}
          </div>
          <div>unit 1.00</div>
        </div>
      </div>

      <div className="font-selector-row">
        <div className="font-select-wrap">
          <select
            className="font-select"
            value={activeFont.id}
            onChange={(e) => onSelectFont(e.target.value)}
            aria-label={t.selectFont}
          >
            {fonts.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
          <span className="font-select-arrow">▼</span>
        </div>

        <div className="font-name-wrap">
          <input
            className="font-name-input"
            value={activeFont.name}
            onChange={(e) => onRenameFont(e.target.value)}
            aria-label={t.fontNameLabel}
          />
          <span className="font-name-hint">{t.fontNameHint}</span>
        </div>
      </div>

      <div className="font-action-row">
        <button type="button" className="btn-dark" onClick={onCreateFont}>
          {t.newFont}
        </button>
        <button
          type="button"
          className="btn-light-on-accent"
          onClick={onDuplicateFont}
        >
          {t.duplicateFont}
        </button>
      </div>

      {/* 01 Wordmarks */}
      <div className="sidebar-section-header">
        <span className="panel-index-tag">01</span>
        <span className="sidebar-section-title">{t.wordmarks}</span>
      </div>

      <div className="wordmarks-block">
        <div className="wordmarks-list">
          {activeFont.wordmarks.map((wm, idx) => {
            const isSelected =
              activeTarget.kind === 'wordmark' && activeTarget.id === wm.id;
            const cardTone = idx % 2 === 0 ? 'light' : 'dark';
            return (
              <div
                key={wm.id}
                className={`chamfer-shell wordmark-card-shell ${cardTone} ${
                  isSelected ? 'selected' : ''
                }`}
                onClick={() => onSelectTarget('wordmark', wm.id)}
              >
                <div className="chamfer-inner wordmark-card-inner">
                  <div className="wordmark-card-meta">
                    <span>
                      A/{String(idx + 1).padStart(2, '0')} ◢ {wm.name}
                    </span>
                    {wm.linkedSpans.length > 0 && <span>∞</span>}
                  </div>
                  <div
                    className="wordmark-card-preview"
                    style={{
                      color: cardTone === 'dark' ? '#eaeae4' : '#141414',
                    }}
                  >
                    <WordmarkThumb font={activeFont} wm={wm} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div
          className="vertical-tip"
          style={locale === 'zh' ? { transform: 'none' } : undefined}
        >
          {t.wordmarksTip}
        </div>
      </div>

      <button
        type="button"
        className="sidebar-new-row"
        onClick={onCreateWordmark}
      >
        <span>{t.newWordmark}</span>
        <span className="plus-square">+</span>
      </button>

      {/* 02 Letters */}
      <div className="sidebar-section-header">
        <span className="panel-index-tag">02</span>
        <span className="sidebar-section-title">{t.letters}</span>
      </div>

      <div className="letters-grid">
        {activeFont.letters.map((letter, idx) => {
          const isSelected =
            activeTarget.kind === 'letter' && activeTarget.id === letter.id;
          const cp = (letter.char.codePointAt(0) ?? 63)
            .toString(16)
            .padStart(4, '0');
          return (
            <div
              key={letter.id}
              draggable
              onDragStart={(e) => handleLetterDragStart(e, letter.id)}
              className={`chamfer-shell letter-tile-shell ${
                isSelected ? 'selected' : ''
              }`}
              onClick={() => onSelectTarget('letter', letter.id)}
              title={t.letterTileTitle(letter.char, cp)}
            >
              <div className="chamfer-inner letter-tile-inner">
                <span className="letter-tile-idx">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <div className="letter-tile-svg">
                  <LetterThumb font={activeFont} letter={letter} />
                </div>
                <span className="letter-tile-uni">u+{cp}</span>
              </div>
            </div>
          );
        })}
      </div>

      <button type="button" className="sidebar-new-row" onClick={onCreateLetter}>
        <span>{t.newLetter}</span>
        <span className="plus-square">+</span>
      </button>

      <div className="letters-hint">{t.lettersHint}</div>

      <div className="left-colophon">
        <div>{t.colophonDevice}</div>
        <div>{t.colophonGrid}</div>
        <div className="left-colophon-brand">
          <span>◆</span>
          <span>GT-2097 STUDIO</span>
        </div>
        <div>{t.colophonReg}</div>
      </div>
    </aside>
  );
};
