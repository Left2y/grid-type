import React, { useMemo, useState } from 'react';
import { computeGridGeometry } from '../engine/geometry';
import { resolveWordmarkGrid } from '../engine/tracks';
import {
  buildStandaloneSvg,
  copySvgToClipboard,
  downloadSvg,
  typesetText,
} from '../engine/svgExport';
import { UI_STRINGS, UiLocale } from '../i18n';
import { FontProject, PreviewSwatch, WordmarkDoc } from '../types/gridType';
import { TickSlider } from './TickSlider';

interface PreviewBarProps {
  locale: UiLocale;
  font: FontProject;
  activeTarget: { kind: 'wordmark' | 'letter'; id: string };
  activeWordmark?: WordmarkDoc;
  testWord: string;
  previewTrackingPct: number;
  previewSwatch: PreviewSwatch;
  showPreview: boolean;
  onChangeTestWord: (val: string) => void;
  onKeepTestWord: (val: string) => void;
  onRemoveTestWord: (word: string) => void;
  onChangeTracking: (val: number) => void;
  onChangeSwatch: (swatch: PreviewSwatch) => void;
  onToggleShowPreview: () => void;
}

const SWATCH_COLORS: Record<PreviewSwatch, { bg: string; fg: string }> = {
  0: { bg: '#121211', fg: 'var(--accent)' },
  1: { bg: '#121211', fg: '#eaeae4' },
  2: { bg: '#e8e9e3', fg: '#141414' },
  3: { bg: 'var(--accent)', fg: '#141414' },
};

export const PreviewBar: React.FC<PreviewBarProps> = ({
  locale,
  font,
  activeTarget,
  activeWordmark,
  testWord,
  previewTrackingPct,
  previewSwatch,
  showPreview,
  onChangeTestWord,
  onKeepTestWord,
  onRemoveTestWord,
  onChangeTracking,
  onChangeSwatch,
  onToggleShowPreview,
}) => {
  const t = UI_STRINGS[locale].preview;
  const [copiedMsg, setCopiedMsg] = useState(false);

  const typeset = useMemo(
    () => typesetText(font, testWord, previewTrackingPct),
    [font, previewTrackingPct, testWord]
  );

  const wordmarkExportGeom = useMemo(() => {
    if (activeTarget.kind !== 'wordmark' || !activeWordmark) return null;
    const res = resolveWordmarkGrid(font, activeWordmark);
    return computeGridGeometry(
      font.params,
      res.colTracks,
      res.cells,
      res.bridges,
      res.cuts,
      activeWordmark.trackingPct
    );
  }, [activeTarget.kind, activeWordmark, font]);

  const chipMissingCounts = useMemo(() => {
    return font.testWords.map((word) => {
      const res = typesetText(font, word, previewTrackingPct);
      return { word, missing: res.missingCount };
    });
  }, [font, previewTrackingPct]);

  const getExportSvg = (): { svg: string; name: string } => {
    // Export live typeset text when non-empty & has glyphs, otherwise export active wordmark
    const hasTypesetGlyphs = typeset.glyphs.some((g) => !g.missing && g.shapes.length > 0);
    if (testWord.trim().length > 0 && hasTypesetGlyphs) {
      const shapeGroups: Array<{ transform?: string; pathD: string }> = [];
      for (const g of typeset.glyphs) {
        if (g.missing) continue;
        for (const s of g.shapes) {
          shapeGroups.push({
            transform: `translate(${g.xOffset.toFixed(2)}, 0)`,
            pathD: s.pathD,
          });
        }
      }
      return {
        svg: buildStandaloneSvg(shapeGroups, typeset.bounds),
        name: `${font.name}_${testWord.trim()}`,
      };
    }

    if (wordmarkExportGeom && activeWordmark) {
      return {
        svg: buildStandaloneSvg(
          wordmarkExportGeom.shapes.map((s) => ({ pathD: s.pathD })),
          wordmarkExportGeom.bounds
        ),
        name: `${font.name}_${activeWordmark.name}`,
      };
    }

    return {
      svg: buildStandaloneSvg([], typeset.bounds),
      name: font.name,
    };
  };

  const handleSaveSvg = () => {
    const { svg, name } = getExportSvg();
    downloadSvg(svg, name.replace(/\s+/g, '_').toLowerCase());
  };

  const handleCopySvg = async () => {
    const { svg } = getExportSvg();
    const ok = await copySvgToClipboard(svg);
    if (ok) {
      setCopiedMsg(true);
      window.setTimeout(() => setCopiedMsg(false), 1400);
    }
  };

  const swatchTheme = SWATCH_COLORS[previewSwatch];
  const pad = 24;
  const vb = `${typeset.bounds.minX - pad} ${typeset.bounds.minY - pad} ${typeset.bounds.width + pad * 2} ${typeset.bounds.height + pad * 2}`;

  return (
    <>
      <div className="preview-controls-row">
        <input
          className="test-word-input"
          value={testWord}
          onChange={(e) => onChangeTestWord(e.target.value)}
          placeholder={t.placeholder}
          aria-label={t.ariaInput}
        />

        <button
          type="button"
          className="keep-word-btn"
          onClick={() => onKeepTestWord(testWord)}
        >
          {t.keepAsTestWord}
        </button>

        <div className="preview-swatch-group" role="group" aria-label={t.swatchAriaLabel}>
          {([0, 1, 2, 3] as PreviewSwatch[]).map((sw) => (
            <button
              key={sw}
              type="button"
              className={`preview-swatch-item ${previewSwatch === sw ? 'active' : ''}`}
              style={{ background: SWATCH_COLORS[sw].bg }}
              title={t.swatches[sw]}
              onClick={() => onChangeSwatch(sw)}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  background: SWATCH_COLORS[sw].fg,
                  display: 'block',
                }}
              />
            </button>
          ))}
        </div>

        <div className="preview-tracking-wrap">
          <TickSlider
            label={t.tracking}
            value={previewTrackingPct}
            min={-15}
            max={160}
            defaultValue={15}
            unit="%"
            onChange={onChangeTracking}
          />
        </div>
      </div>

      {showPreview ? (
        <div
          className="chamfer-shell preview-banner-shell"
          style={{ ['--chamfer-bg' as string]: swatchTheme.bg }}
        >
          <div
            className="chamfer-inner preview-banner-inner"
            style={{ color: swatchTheme.fg }}
          >
            <span className="preview-banner-tag">WORD 03 ← 140PT</span>

            <svg
              viewBox={vb}
              style={{ width: '100%', height: '82px', display: 'block' }}
              preserveAspectRatio="xMidYMid meet"
            >
              {typeset.glyphs.map((g, idx) =>
                g.missing ? (
                  <g
                    key={`missing_${idx}`}
                    transform={`translate(${g.xOffset}, 0)`}
                  >
                    <rect
                      x={4}
                      y={6}
                      width={Math.max(20, g.width - 8)}
                      height={Math.max(40, typeset.bounds.height - 12)}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2}
                      strokeDasharray="6 4"
                      opacity={0.4}
                    />
                    <text
                      x={g.width * 0.5}
                      y={typeset.bounds.height * 0.55}
                      textAnchor="middle"
                      fontSize={font.params.cellHeight * 0.65}
                      fontFamily="var(--font-mono)"
                      fill="currentColor"
                      opacity={0.5}
                    >
                      {g.char}
                    </text>
                  </g>
                ) : (
                  <g
                    key={`glyph_${idx}`}
                    transform={`translate(${g.xOffset}, 0)`}
                  >
                    {g.shapes.map((s) => (
                      <path
                        key={s.id}
                        d={s.pathD}
                        fill="currentColor"
                        fillRule="evenodd"
                      />
                    ))}
                  </g>
                )
              )}
            </svg>

            <button
              type="button"
              className="preview-hide-btn"
              onClick={onToggleShowPreview}
            >
              {t.hidePreview}
            </button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="view-toggle-btn"
            onClick={onToggleShowPreview}
          >
            {t.showPreview}
          </button>
        </div>
      )}

      <div className="preview-footer-row">
        <div className="test-chips-list">
          {chipMissingCounts.map(({ word, missing }) => {
            const isActive = testWord === word;
            return (
              <div
                key={word}
                className={`test-chip ${isActive ? 'active' : ''}`}
                onClick={() => onChangeTestWord(word)}
              >
                <span>{word}</span>
                {missing > 0 && (
                  <span className="test-chip-missing">{t.missing(missing)}</span>
                )}
                <button
                  type="button"
                  className="test-chip-x"
                  aria-label={t.removeWordAria(word)}
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveTestWord(word);
                  }}
                >
                  ×
                </button>
              </div>
            );
          })}
        </div>

        <div className="export-btn-group">
          <button type="button" className="export-btn" onClick={handleSaveSvg}>
            {t.saveSvg}
          </button>
          <button type="button" className="export-btn" onClick={handleCopySvg}>
            {copiedMsg ? t.copiedSvg : t.copySvg}
          </button>
        </div>
      </div>

      <div className="export-micro-footer">{t.footer}</div>
    </>
  );
};
