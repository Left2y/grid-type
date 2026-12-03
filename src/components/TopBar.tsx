import React from 'react';
import { UI_STRINGS, UiLocale } from '../i18n';
import { AccentColor, Point, SurfaceMode } from '../types/gridType';

interface TopBarProps {
  locale: UiLocale;
  saveState: 'saved' | 'saving';
  pointerCoord: Point | null;
  cellWidth: number;
  cellHeight: number;
  accent: AccentColor;
  surface: SurfaceMode;
  onChangeLocale: (locale: UiLocale) => void;
  onChangeAccent: (accent: AccentColor) => void;
  onChangeSurface: (surface: SurfaceMode) => void;
  onOpenDocs: () => void;
  onOpenParts: () => void;
}

const BARCODE_WIDTHS = [2, 1, 3, 1, 1, 2, 1, 2, 3, 1, 2, 1, 1, 2, 1, 3, 1, 2, 1, 2];

export const TopBar: React.FC<TopBarProps> = ({
  locale,
  saveState,
  pointerCoord,
  cellWidth,
  cellHeight,
  accent,
  surface,
  onChangeLocale,
  onChangeAccent,
  onChangeSurface,
  onOpenDocs,
  onOpenParts,
}) => {
  const t = UI_STRINGS[locale].topbar;
  const xStr = pointerCoord ? String(Math.round(pointerCoord.x)).padStart(4, '0') : '0347';
  const yStr = pointerCoord ? String(Math.round(pointerCoord.y)).padStart(4, '0') : '0120';

  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="topbar-meta-block">
          <span className="topbar-meta-title">GT-2097 ◢ RSTR.SYS</span>
          <span className="topbar-meta-sub">GRID/TYPE.ALT.GFX</span>
        </div>

        <div className="topbar-flag" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
        </div>

        <div className="topbar-meta-block">
          <span className="topbar-meta-title">0047-A / 30.11.26</span>
          <span className="topbar-meta-sub">
            X {xStr} &nbsp; Y {yStr} &nbsp; -45.0
          </span>
        </div>
      </div>

      <div className="topbar-right">
        <div className="topbar-meta-block" style={{ textAlign: 'right' }}>
          <span className="topbar-meta-sub">
            ↔ {Math.round(cellWidth)}U &nbsp; ↕ {Math.round(cellHeight)}U
          </span>
          <span className="topbar-meta-sub">MITER M0-1 ◢ VEC</span>
        </div>

        <svg width="56" height="16" viewBox="0 0 56 16" aria-hidden="true">
          {BARCODE_WIDTHS.reduce<{ x: number; els: React.ReactNode[] }>(
            (acc, w, idx) => {
              if (idx % 2 === 0) {
                acc.els.push(
                  <rect
                    key={idx}
                    x={acc.x}
                    y={1}
                    width={w}
                    height={14}
                    fill="#eaeae4"
                    opacity={0.85}
                  />
                );
              }
              acc.x += w + 1;
              return acc;
            },
            { x: 0, els: [] }
          ).els}
        </svg>

        <span className="topbar-save-status">
          ◆ {saveState === 'saving' ? t.saving : t.saved}
        </span>

        <button type="button" className="topbar-btn" onClick={onOpenDocs}>
          {t.docs}
        </button>
        <button type="button" className="topbar-btn" onClick={onOpenParts}>
          {t.parts}
        </button>

        <div className="surface-toggle" role="group" aria-label={t.localeGroupLabel}>
          <button
            type="button"
            className={locale === 'zh' ? 'active' : ''}
            onClick={() => onChangeLocale('zh')}
          >
            {t.zhLabel}
          </button>
          <button
            type="button"
            className={locale === 'en' ? 'active' : ''}
            onClick={() => onChangeLocale('en')}
          >
            {t.enLabel}
          </button>
        </div>

        <div className="topbar-swatches" role="group" aria-label={t.accentGroupLabel}>
          <button
            type="button"
            className={`swatch-btn yellow ${accent === 'yellow' ? 'active' : ''}`}
            title={t.accentYellow}
            onClick={() => onChangeAccent('yellow')}
          />
          <button
            type="button"
            className={`swatch-btn red ${accent === 'red' ? 'active' : ''}`}
            title={t.accentRed}
            onClick={() => onChangeAccent('red')}
          />
        </div>

        <div className="surface-toggle" role="group" aria-label={t.surfaceGroupLabel}>
          <button
            type="button"
            className={surface === 'light' ? 'active' : ''}
            onClick={() => onChangeSurface('light')}
          >
            {t.light}
          </button>
          <button
            type="button"
            className={surface === 'dark' ? 'active' : ''}
            onClick={() => onChangeSurface('dark')}
          >
            {t.dark}
          </button>
        </div>
      </div>
    </header>
  );
};
