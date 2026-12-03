import React, { useEffect, useMemo, useState } from 'react';
import { CellInspectorBar } from './components/CellInspectorBar';
import { EditorCanvas } from './components/EditorCanvas';
import { LeftSidebar } from './components/LeftSidebar';
import { DocsModal, PartsModal } from './components/Modals';
import { OverviewPanel } from './components/OverviewPanel';
import { PreviewBar } from './components/PreviewBar';
import { RightSidebar } from './components/RightSidebar';
import { ToolStrip } from './components/ToolStrip';
import { TopBar } from './components/TopBar';
import { resolveWordmarkGrid } from './engine/tracks';
import { useGridTypeStore } from './store/useGridTypeStore';
import { Point } from './types/gridType';

function isTypingElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

export const App: React.FC = () => {
  const store = useGridTypeStore();
  const [pointerCoord, setPointerCoord] = useState<Point | null>(null);
  const [modal, setModal] = useState<'docs' | 'parts' | null>(null);

  const selectedKeys = useMemo(
    () => Array.from(store.selectedCells),
    [store.selectedCells]
  );

  const activeCells = useMemo(() => {
    if (store.activeTarget.kind === 'wordmark' && store.activeWordmark) {
      return resolveWordmarkGrid(store.activeFont, store.activeWordmark).cells;
    }
    if (store.activeTarget.kind === 'letter' && store.activeLetter) {
      return store.activeLetter.cells;
    }
    return {};
  }, [
    store.activeFont,
    store.activeLetter,
    store.activeTarget.kind,
    store.activeWordmark,
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (modal) {
          setModal(null);
          return;
        }
        if (store.selectedCells.size > 0) {
          store.setSelectedCells(new Set());
          return;
        }
      }

      if (isTypingElement(e.target)) return;

      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) store.redo();
        else store.undo();
        return;
      }

      if (mod) return;

      switch (e.key.toLowerCase()) {
        case 'v':
          store.setTool('select');
          break;
        case 'f':
          store.setTool('fill');
          break;
        case 's':
          store.setTool('connect');
          break;
        case 't':
          store.setTool('split');
          break;
        case 'o':
          store.setTool('arc');
          break;
        case 'k':
          store.setTool('tilt');
          break;
        case 'backspace':
        case 'delete':
          if (store.selectedCells.size > 0) {
            e.preventDefault();
            store.updateSelectedCellsProps(Array.from(store.selectedCells), 'clear');
            store.setSelectedCells(new Set());
          }
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modal, store]);

  return (
    <div
      className="studio-root"
      data-accent={store.accent}
      data-surface={store.surface}
    >
      <TopBar
        locale={store.locale}
        saveState={store.saveState}
        pointerCoord={pointerCoord}
        cellWidth={store.activeFont.params.cellWidth}
        cellHeight={store.activeFont.params.cellHeight}
        accent={store.accent}
        surface={store.surface}
        onChangeLocale={store.setLocale}
        onChangeAccent={store.setAccent}
        onChangeSurface={store.setSurface}
        onOpenDocs={() => setModal('docs')}
        onOpenParts={() => setModal('parts')}
      />

      <main className="studio-body">
        {!store.focusMode && (
          <LeftSidebar
            locale={store.locale}
            fonts={store.fonts}
            activeFont={store.activeFont}
            activeTarget={store.activeTarget}
            overviewMode={store.overviewMode}
            onToggleOverview={() => store.setOverviewMode((v) => !v)}
            onSelectFont={store.selectFont}
            onRenameFont={store.renameFont}
            onCreateFont={store.createNewFont}
            onDuplicateFont={store.duplicateFont}
            onSelectTarget={store.selectTarget}
            onCreateWordmark={store.createWordmark}
            onCreateLetter={store.createLetter}
          />
        )}

        {store.overviewMode ? (
          <OverviewPanel
            locale={store.locale}
            font={store.activeFont}
            activeTarget={store.activeTarget}
            onSelectTarget={store.selectTarget}
            onCloseOverview={() => store.setOverviewMode(false)}
            onCreateWordmark={store.createWordmark}
            onCreateLetter={store.createLetter}
          />
        ) : (
          <section className="center-column">
            <EditorCanvas
              locale={store.locale}
              font={store.activeFont}
              targetKind={store.activeTarget.kind}
              wordmark={store.activeWordmark}
              letter={store.activeLetter}
              tool={store.tool}
              selectedCells={store.selectedCells}
              viewClean={store.viewClean}
              focusMode={store.focusMode}
              onToggleViewClean={() => store.setViewClean((v) => !v)}
              onToggleFocus={() => store.setFocusMode((v) => !v)}
              onSelectCells={store.setSelectedCells}
              onSelectTarget={store.selectTarget}
              onPointerCoordChange={setPointerCoord}
              onBeginTransaction={store.beginTransaction}
              onEndTransaction={store.endTransaction}
              onSetCellsShape={store.setCellsShape}
              onClearSeparateOnCells={(keys) =>
                store.updateSelectedCellsProps(keys, { separate: false })
              }
              onAddBridge={store.addBridge}
              onRemoveBridge={store.removeBridge}
              onToggleColTrack={store.toggleColTrack}
              onToggleRowTrack={store.toggleRowTrack}
              onRemoveCol={(col) => store.removeCol(col)}
              onRemoveRow={(row) => store.removeRow(row)}
              onToggleCut={store.toggleCut}
              onSetCutKerning={store.setCutKerning}
              onUnlinkSpan={(spanId) => {
                if (store.activeWordmark) {
                  store.unlinkSpan(store.activeWordmark.id, spanId);
                }
              }}
              onDropLetter={(letterId, targetCol, altCopy) => {
                if (store.activeWordmark) {
                  store.dropLetterOntoWordmark(
                    store.activeWordmark.id,
                    letterId,
                    targetCol,
                    altCopy
                  );
                }
              }}
            />

            <CellInspectorBar
              locale={store.locale}
              selectedKeys={selectedKeys}
              cells={activeCells}
              onApplyShape={(shape) =>
                store.updateSelectedCellsProps(selectedKeys, { shape })
              }
              onClear={() => {
                store.updateSelectedCellsProps(selectedKeys, 'clear');
                store.setSelectedCells(new Set());
              }}
              onSetSeparate={(separate) =>
                store.updateSelectedCellsProps(selectedKeys, { separate })
              }
              onToggleChamfer={() => {
                const allChamfer = selectedKeys.every(
                  (k) => activeCells[k]?.chamfer
                );
                store.updateSelectedCellsProps(selectedKeys, {
                  chamfer: !allChamfer,
                });
              }}
              onToggleNoCurve={() => {
                const allNoCurve = selectedKeys.every(
                  (k) => activeCells[k]?.noCurve
                );
                store.updateSelectedCellsProps(selectedKeys, {
                  noCurve: !allNoCurve,
                });
              }}
            />

            <ToolStrip
              locale={store.locale}
              activeTool={store.tool}
              canUndo={store.canUndo}
              canRedo={store.canRedo}
              onSelectTool={store.setTool}
              onUndo={store.undo}
              onRedo={store.redo}
            />

            <PreviewBar
              locale={store.locale}
              font={store.activeFont}
              activeTarget={store.activeTarget}
              activeWordmark={store.activeWordmark}
              testWord={store.testWord}
              previewTrackingPct={store.previewTrackingPct}
              previewSwatch={store.previewSwatch}
              showPreview={store.showPreview}
              onChangeTestWord={store.setTestWord}
              onKeepTestWord={store.addTestWord}
              onRemoveTestWord={store.removeTestWord}
              onChangeTracking={store.setPreviewTrackingPct}
              onChangeSwatch={store.setPreviewSwatch}
              onToggleShowPreview={() => store.setShowPreview((v) => !v)}
            />
          </section>
        )}

        {!store.focusMode && (
          <RightSidebar
            locale={store.locale}
            font={store.activeFont}
            targetKind={store.activeTarget.kind}
            wordmark={store.activeWordmark}
            letter={store.activeLetter}
            onBeginTransaction={store.beginTransaction}
            onEndTransaction={store.endTransaction}
            onUpdateParams={store.updateFontParams}
            onAddRowBottom={store.addRowBottom}
            onAddRowTop={store.addRowTop}
            onRemoveRow={() => store.removeRow()}
            onAddColRight={store.addColRight}
            onAddColLeft={store.addColLeft}
            onRemoveCol={() => store.removeCol()}
            onUpdateTargetMeta={store.updateTargetMeta}
            onDuplicateTarget={store.duplicateActiveTarget}
            onLinkLetters={store.linkWordmarkLetters}
            onClearTarget={store.clearActiveTarget}
            onDeleteTarget={store.deleteActiveTarget}
          />
        )}
      </main>

      {modal === 'docs' && (
        <DocsModal locale={store.locale} onClose={() => setModal(null)} />
      )}
      {modal === 'parts' && (
        <PartsModal
          locale={store.locale}
          font={store.activeFont}
          targetKind={store.activeTarget.kind}
          wordmark={store.activeWordmark}
          letter={store.activeLetter}
          exportJson={store.exportProjectJson}
          onImportJson={store.importProjectJson}
          onResetPresets={store.resetToPresets}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
};

export default App;
