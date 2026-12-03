import React, { useMemo } from 'react';
import { computeGridGeometry } from '../engine/geometry';
import { resolveWordmarkGrid } from '../engine/tracks';
import { UI_STRINGS, UiLocale } from '../i18n';
import { FontProject } from '../types/gridType';

interface OverviewPanelProps {
  locale: UiLocale;
  font: FontProject;
  activeTarget: { kind: 'wordmark' | 'letter'; id: string };
  onSelectTarget: (kind: 'wordmark' | 'letter', id: string) => void;
  onCloseOverview: () => void;
  onCreateWordmark: () => void;
  onCreateLetter: () => void;
}

export const OverviewPanel: React.FC<OverviewPanelProps> = ({
  locale,
  font,
  activeTarget,
  onSelectTarget,
  onCloseOverview,
  onCreateWordmark,
  onCreateLetter,
}) => {
  const t = UI_STRINGS[locale].overview;
  const wmGeoms = useMemo(
    () =>
      font.wordmarks.map((wm) => {
        const res = resolveWordmarkGrid(font, wm);
        return {
          wm,
          geom: computeGridGeometry(
            font.params,
            res.colTracks,
            res.cells,
            res.bridges,
            res.cuts,
            wm.trackingPct
          ),
        };
      }),
    [font]
  );

  const letterGeoms = useMemo(
    () =>
      font.letters.map((l) => ({
        letter: l,
        geom: computeGridGeometry(
          font.params,
          l.colTracks,
          l.cells,
          l.bridges,
          [],
          0
        ),
      })),
    [font.letters, font.params]
  );

  return (
    <div className="overview-container">
      <div className="overview-header">
        <div>
          <span className="panel-index-tag" style={{ marginRight: 8 }}>
            OVERVIEW
          </span>
          <strong style={{ fontSize: 18 }}>
            {t.summary(font.name, font.wordmarks.length, font.letters.length)}
          </strong>
        </div>
        <button
          type="button"
          className="overview-pill-btn active"
          onClick={onCloseOverview}
        >
          {t.backToEditor}
        </button>
      </div>

      <div>
        <div className="sidebar-section-header">
          <span className="panel-index-tag">01</span>
          <span className="sidebar-section-title">{t.wordmarks}</span>
          <button
            type="button"
            className="btn-dark"
            style={{ marginLeft: 'auto' }}
            onClick={onCreateWordmark}
          >
            {t.newWordmarkBtn}
          </button>
        </div>
        <div className="overview-wordmark-grid">
          {wmGeoms.map(({ wm, geom }, idx) => {
            const pad = 16;
            const vb = `${geom.bounds.minX - pad} ${geom.bounds.minY - pad} ${geom.bounds.width + pad * 2} ${geom.bounds.height + pad * 2}`;
            const isSel =
              activeTarget.kind === 'wordmark' && activeTarget.id === wm.id;
            const tone = idx % 2 === 0 ? 'light' : 'dark';
            return (
              <div
                key={wm.id}
                className={`chamfer-shell wordmark-card-shell ${tone} ${
                  isSel ? 'selected' : ''
                }`}
                onClick={() => onSelectTarget('wordmark', wm.id)}
              >
                <div className="chamfer-inner wordmark-card-inner">
                  <div className="wordmark-card-meta">
                    <span>
                      A/{String(idx + 1).padStart(2, '0')} ◢ {wm.name}
                    </span>
                    <span>{t.colsCount(wm.cols)}</span>
                  </div>
                  <svg
                    viewBox={vb}
                    style={{
                      width: '100%',
                      height: 68,
                      color: tone === 'dark' ? '#eaeae4' : '#141414',
                    }}
                  >
                    {geom.shapes.map((s) => (
                      <path
                        key={s.id}
                        d={s.pathD}
                        fill="currentColor"
                        fillRule="evenodd"
                      />
                    ))}
                  </svg>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <div className="sidebar-section-header">
          <span className="panel-index-tag">02</span>
          <span className="sidebar-section-title">{t.letters}</span>
          <button
            type="button"
            className="btn-dark"
            style={{ marginLeft: 'auto' }}
            onClick={onCreateLetter}
          >
            {t.newLetterBtn}
          </button>
        </div>
        <div className="overview-letters-grid">
          {letterGeoms.map(({ letter, geom }, idx) => {
            const pad = 16;
            const vb = `${geom.bounds.minX - pad} ${geom.bounds.minY - pad} ${geom.bounds.width + pad * 2} ${geom.bounds.height + pad * 2}`;
            const isSel =
              activeTarget.kind === 'letter' && activeTarget.id === letter.id;
            const cp = (letter.char.codePointAt(0) ?? 63)
              .toString(16)
              .padStart(4, '0');
            return (
              <div
                key={letter.id}
                className={`chamfer-shell letter-tile-shell ${
                  isSel ? 'selected' : ''
                }`}
                onClick={() => onSelectTarget('letter', letter.id)}
              >
                <div
                  className="chamfer-inner letter-tile-inner"
                  style={{ height: 84, padding: 6 }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontFamily: 'var(--font-mono)',
                      fontSize: 9,
                      color: '#989a93',
                    }}
                  >
                    <span>{String(idx + 1).padStart(2, '0')}</span>
                    <strong style={{ color: '#eaeae4' }}>{letter.char}</strong>
                  </div>
                  <svg
                    viewBox={vb}
                    style={{ width: '100%', height: 42, display: 'block' }}
                  >
                    {geom.shapes.map((s) => (
                      <path
                        key={s.id}
                        d={s.pathD}
                        fill="currentColor"
                        fillRule="evenodd"
                      />
                    ))}
                  </svg>
                  <span className="letter-tile-uni">u+{cp}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
