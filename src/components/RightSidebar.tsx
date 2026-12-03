import React, { useMemo } from 'react';
import { resolveWordmarkGrid } from '../engine/tracks';
import { UI_STRINGS, UiLocale } from '../i18n';
import { FontParams, FontProject, LetterGlyph, WordmarkDoc } from '../types/gridType';
import { TickSlider } from './TickSlider';

interface RightSidebarProps {
  locale: UiLocale;
  font: FontProject;
  targetKind: 'wordmark' | 'letter';
  wordmark?: WordmarkDoc;
  letter?: LetterGlyph;
  onBeginTransaction: () => void;
  onEndTransaction: () => void;
  onUpdateParams: (patch: Partial<FontParams>, recordUndo?: boolean) => void;
  onAddRowBottom: () => void;
  onAddRowTop: () => void;
  onRemoveRow: () => void;
  onAddColRight: () => void;
  onAddColLeft: () => void;
  onRemoveCol: () => void;
  onUpdateTargetMeta: (
    patch: { name?: string; char?: string; trackingPct?: number },
    recordUndo?: boolean
  ) => void;
  onDuplicateTarget: () => void;
  onLinkLetters: (wordmarkId: string) => void;
  onClearTarget: () => void;
  onDeleteTarget: () => void;
}

export const RightSidebar: React.FC<RightSidebarProps> = ({
  locale,
  font,
  targetKind,
  wordmark,
  letter,
  onBeginTransaction,
  onEndTransaction,
  onUpdateParams,
  onAddRowBottom,
  onAddRowTop,
  onRemoveRow,
  onAddColRight,
  onAddColLeft,
  onRemoveCol,
  onUpdateTargetMeta,
  onDuplicateTarget,
  onLinkLetters,
  onClearTarget,
  onDeleteTarget,
}) => {
  const t = UI_STRINGS[locale].right;
  const { params } = font;

  const resolvedWordmark = useMemo(() => {
    if (targetKind !== 'wordmark' || !wordmark) return null;
    return resolveWordmarkGrid(font, wordmark);
  }, [font, targetKind, wordmark]);

  const unlinkableCount = useMemo(() => {
    if (!resolvedWordmark) return 0;
    const sortedCuts = [...resolvedWordmark.cuts].sort(
      (a, b) => a.afterCol - b.afterCol
    );
    const segments: number[] = [0];
    for (const c of sortedCuts) segments.push(c.afterCol + 1);
    const linkedStarts = new Set(
      resolvedWordmark.linkedSpans.map((s) => s.startCol)
    );
    return segments.filter((start) => !linkedStarts.has(start)).length;
  }, [resolvedWordmark]);

  const currentCols =
    targetKind === 'wordmark'
      ? resolvedWordmark?.cols ?? wordmark?.cols ?? 0
      : letter?.cols ?? 0;

  return (
    <aside className="right-sidebar">
      <div className="font-panel">
        <div className="sidebar-section-header" style={{ marginBottom: 0 }}>
          <span className="panel-index-tag">06</span>
          <span className="sidebar-section-title">{t.fontTitle}</span>
        </div>
        <div className="font-panel-sub">{t.fontSub}</div>

        {/* Cell */}
        <div>
          <span className="param-group-tag">{t.groups.cell}</span>
          <TickSlider
            label={t.sliders.width}
            value={params.cellWidth}
            min={20}
            max={180}
            defaultValue={100}
            hero
            onChangeStart={onBeginTransaction}
            onChange={(v) => onUpdateParams({ cellWidth: v }, false)}
            onChangeEnd={onEndTransaction}
          />
          <TickSlider
            label={t.sliders.height}
            value={params.cellHeight}
            min={20}
            max={180}
            defaultValue={100}
            onChangeStart={onBeginTransaction}
            onChange={(v) => onUpdateParams({ cellHeight: v }, false)}
            onChangeEnd={onEndTransaction}
          />
        </div>

        {/* Counter */}
        <div>
          <span className="param-group-tag">{t.groups.counter}</span>
          <TickSlider
            label={t.sliders.width}
            value={params.counterWidthPct}
            min={5}
            max={200}
            defaultValue={100}
            unit="%"
            onChangeStart={onBeginTransaction}
            onChange={(v) => onUpdateParams({ counterWidthPct: v }, false)}
            onChangeEnd={onEndTransaction}
          />
          <TickSlider
            label={t.sliders.height}
            value={params.counterHeightPct}
            min={5}
            max={200}
            defaultValue={68}
            unit="%"
            hero
            onChangeStart={onBeginTransaction}
            onChange={(v) => onUpdateParams({ counterHeightPct: v }, false)}
            onChangeEnd={onEndTransaction}
          />
          <TickSlider
            label={t.sliders.shiftX}
            value={params.shiftXPct}
            min={-100}
            max={100}
            defaultValue={0}
            unit="%"
            bipolar
            onChangeStart={onBeginTransaction}
            onChange={(v) => onUpdateParams({ shiftXPct: v }, false)}
            onChangeEnd={onEndTransaction}
          />
          <TickSlider
            label={t.sliders.shiftY}
            value={params.shiftYPct}
            min={-100}
            max={100}
            defaultValue={0}
            unit="%"
            bipolar
            onChangeStart={onBeginTransaction}
            onChange={(v) => onUpdateParams({ shiftYPct: v }, false)}
            onChangeEnd={onEndTransaction}
          />
        </div>

        {/* Form */}
        <div>
          <span className="param-group-tag">{t.groups.form}</span>
          <TickSlider
            label={t.sliders.roundOuter}
            value={params.roundOuterPct}
            min={0}
            max={100}
            defaultValue={0}
            unit="%"
            hero
            onChangeStart={onBeginTransaction}
            onChange={(v) => onUpdateParams({ roundOuterPct: v }, false)}
            onChangeEnd={onEndTransaction}
          />
          <TickSlider
            label={t.sliders.roundInner}
            value={params.roundInnerPct}
            min={0}
            max={100}
            defaultValue={0}
            unit="%"
            onChangeStart={onBeginTransaction}
            onChange={(v) => onUpdateParams({ roundInnerPct: v }, false)}
            onChangeEnd={onEndTransaction}
          />
          <TickSlider
            label={t.sliders.chamferW}
            value={params.chamferWPct}
            min={0}
            max={100}
            defaultValue={25}
            unit="%"
            onChangeStart={onBeginTransaction}
            onChange={(v) => onUpdateParams({ chamferWPct: v }, false)}
            onChangeEnd={onEndTransaction}
          />
          <TickSlider
            label={t.sliders.chamferH}
            value={params.chamferHPct}
            min={0}
            max={100}
            defaultValue={25}
            unit="%"
            onChangeStart={onBeginTransaction}
            onChange={(v) => onUpdateParams({ chamferHPct: v }, false)}
            onChangeEnd={onEndTransaction}
          />
        </div>

        {/* Slant */}
        <div>
          <span className="param-group-tag">{t.groups.slant}</span>
          <TickSlider
            label={t.sliders.verticals}
            value={params.slantVerticalDeg}
            min={-40}
            max={40}
            defaultValue={0}
            unit="°"
            bipolar
            onChangeStart={onBeginTransaction}
            onChange={(v) => onUpdateParams({ slantVerticalDeg: v }, false)}
            onChangeEnd={onEndTransaction}
          />
          <TickSlider
            label={t.sliders.horizontals}
            value={params.slantHorizontalDeg}
            min={-40}
            max={40}
            defaultValue={0}
            unit="°"
            bipolar
            onChangeStart={onBeginTransaction}
            onChange={(v) => onUpdateParams({ slantHorizontalDeg: v }, false)}
            onChangeEnd={onEndTransaction}
          />
        </div>

        {/* Rows & Columns */}
        <div>
          <span className="param-group-tag">{t.groups.rows}</span>
          <div className="stepper-row">
            <span>{t.steppers.rowCount(params.rows)}</span>
            <div className="stepper-controls">
              <button
                type="button"
                className="stepper-btn"
                onClick={onRemoveRow}
                disabled={params.rows <= 1}
              >
                -
              </button>
              <button
                type="button"
                className="stepper-btn"
                onClick={onAddRowBottom}
              >
                +
              </button>
              <button
                type="button"
                className="stepper-btn"
                onClick={onAddRowTop}
              >
                {t.steppers.addOnTop}
              </button>
            </div>
          </div>
          <div className="stepper-row">
            <span>{t.steppers.belowBaseline(params.belowBaseline)}</span>
            <div className="stepper-controls">
              <button
                type="button"
                className="stepper-btn"
                onClick={() =>
                  onUpdateParams({
                    belowBaseline: Math.max(0, params.belowBaseline - 1),
                  })
                }
                disabled={params.belowBaseline <= 0}
              >
                -
              </button>
              <button
                type="button"
                className="stepper-btn"
                onClick={() =>
                  onUpdateParams({
                    belowBaseline: Math.min(
                      params.rows - 1,
                      params.belowBaseline + 1
                    ),
                  })
                }
                disabled={params.belowBaseline >= params.rows - 1}
              >
                +
              </button>
            </div>
          </div>
        </div>

        <div>
          <span className="param-group-tag">{t.groups.columns}</span>
          <div className="stepper-row">
            <span>{t.steppers.colCount(currentCols)}</span>
            <div className="stepper-controls">
              <button
                type="button"
                className="stepper-btn"
                onClick={onRemoveCol}
                disabled={currentCols <= 1}
              >
                -
              </button>
              <button
                type="button"
                className="stepper-btn"
                onClick={onAddColRight}
              >
                +
              </button>
              <button
                type="button"
                className="stepper-btn"
                onClick={onAddColLeft}
              >
                {t.steppers.addLeft}
              </button>
            </div>
          </div>
        </div>

        <div className="font-panel-sub" style={{ paddingTop: 2 }}>
          PANEL/05 ◢<br />
          NOT A TOY
        </div>
      </div>

      {/* 07 Wordmark / Letter Contextual Inspector */}
      <div className="chamfer-shell inspector-shell">
        <div className="chamfer-inner inspector-inner">
          <div className="inspector-header">
            <span className="inspector-tag">07</span>
            <span className="inspector-title">
              {targetKind === 'wordmark'
                ? t.inspector.wordmark
                : t.inspector.letter}
            </span>
          </div>

          {targetKind === 'wordmark' && wordmark ? (
            <>
              <div className="inspector-field-row">
                <label htmlFor="wm-name-input">{t.inspector.name}</label>
                <input
                  id="wm-name-input"
                  className="inspector-input"
                  value={wordmark.name}
                  onChange={(e) =>
                    onUpdateTargetMeta({ name: e.target.value })
                  }
                />
              </div>

              <TickSlider
                label={t.sliders.tracking}
                value={wordmark.trackingPct}
                min={-20}
                max={160}
                defaultValue={15}
                unit="%"
                inverted
                onChangeStart={onBeginTransaction}
                onChange={(v) =>
                  onUpdateTargetMeta({ trackingPct: v }, false)
                }
                onChangeEnd={onEndTransaction}
              />

              <div className="inspector-btn-row">
                <button
                  type="button"
                  className="inspector-btn"
                  onClick={onDuplicateTarget}
                >
                  {t.inspector.duplicate}
                </button>
                {unlinkableCount > 0 && (
                  <button
                    type="button"
                    className="inspector-btn link"
                    onClick={() => onLinkLetters(wordmark.id)}
                    title={t.inspector.linkLettersTitle}
                  >
                    {t.inspector.linkLetters(unlinkableCount)}
                  </button>
                )}
                <button
                  type="button"
                  className="inspector-btn"
                  onClick={onClearTarget}
                >
                  {t.inspector.clear}
                </button>
                <button
                  type="button"
                  className="inspector-btn danger"
                  onClick={onDeleteTarget}
                >
                  {t.inspector.delete}
                </button>
              </div>
            </>
          ) : letter ? (
            <>
              <div className="inspector-field-row">
                <label htmlFor="letter-char-input">{t.inspector.character}</label>
                <input
                  id="letter-char-input"
                  className="inspector-input"
                  maxLength={2}
                  value={letter.char}
                  onChange={(e) =>
                    onUpdateTargetMeta({
                      char: e.target.value.slice(0, 1) || '?',
                    })
                  }
                />
              </div>

              <TickSlider
                label={t.sliders.tracking}
                value={letter.trackingPct ?? 0}
                min={-30}
                max={120}
                defaultValue={0}
                unit="%"
                inverted
                onChangeStart={onBeginTransaction}
                onChange={(v) =>
                  onUpdateTargetMeta({ trackingPct: v }, false)
                }
                onChangeEnd={onEndTransaction}
              />

              <div className="inspector-btn-row">
                <button
                  type="button"
                  className="inspector-btn"
                  onClick={onDuplicateTarget}
                >
                  {t.inspector.duplicate}
                </button>
                <button
                  type="button"
                  className="inspector-btn"
                  onClick={onClearTarget}
                >
                  {t.inspector.clear}
                </button>
                <button
                  type="button"
                  className="inspector-btn danger"
                  onClick={onDeleteTarget}
                >
                  {t.inspector.delete}
                </button>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </aside>
  );
};
