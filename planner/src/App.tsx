import { lazy, Suspense, useEffect } from 'react';
import { useStore } from './store/useStore';
import { TopBar } from './components/TopBar';
import { ToolRail, TOOL_KEYS } from './components/ToolRail';
import { LeftPanel } from './components/LeftPanel';
import { Inspector } from './components/Inspector';
import { HelpModal, Toasts } from './components/Overlays';
import { Editor2D } from './editor2d/Editor2D';
import { exportProjectJSON } from './lib/io';

// widok 3D (three.js) ładowany leniwie – szybszy start aplikacji
const Viewer3D = lazy(() => import('./viewer3d/Viewer3D').then((m) => ({ default: m.Viewer3D })));

export default function App() {
  const viewMode = useStore((s) => s.viewMode);
  useGlobalShortcuts();

  return (
    <div className="app">
      <TopBar />
      <main className="workspace">
        <ToolRail />
        <LeftPanel />
        <section className={`views mode-${viewMode}`}>
          {viewMode !== '3d' && (
            <div className="view-pane">
              <span className="view-badge">Rzut 2D</span>
              <Editor2D />
            </div>
          )}
          {viewMode !== '2d' && (
            <div className="view-pane">
              <span className="view-badge">Widok 3D</span>
              <Suspense fallback={<div className="loading">Ładowanie widoku 3D…</div>}>
                <Viewer3D />
              </Suspense>
            </div>
          )}
        </section>
        <Inspector />
      </main>
      <Toasts />
      <HelpModal />
    </div>
  );
}

function useGlobalShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (document.pointerLockElement) return; // tryb spaceru – klawisze sterują ruchem
      const s = useStore.getState();
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      if (mod) {
        if (key === 'z' && !e.shiftKey) {
          e.preventDefault();
          s.undo();
        } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
          e.preventDefault();
          s.redo();
        } else if (key === 'd') {
          e.preventDefault();
          s.duplicateSelection();
        } else if (key === 's') {
          e.preventDefault();
          exportProjectJSON(s.project);
          s.toast('Zapisano projekt do pliku');
        }
        return;
      }
      if (e.altKey) return;
      // w trybie spaceru W/A/S/D i strzałki sterują kamerą
      if (s.cameraMode === 'walk' && s.viewMode !== '2d' && (['w', 'a', 's', 'd', 'q', 'e'].includes(key) || e.key.startsWith('Arrow'))) return;

      if (key === 'delete' || key === 'backspace') {
        if (s.selection) {
          e.preventDefault();
          s.deleteSelection();
        }
        return;
      }
      if (e.key.startsWith('Arrow') && s.selection) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        s.nudgeSelection(dx, dy);
        return;
      }
      if (key === 'q' || key === 'e') {
        s.rotateSelection((key === 'q' ? -1 : 1) * (e.shiftKey ? 90 : 15));
        return;
      }
      if (key === 'f') {
        s.requestFit();
        return;
      }
      if (key === '1' || key === '2' || key === '3') {
        s.setViewMode(key === '1' ? '2d' : key === '2' ? 'split' : '3d');
        return;
      }
      if (e.key === '?') {
        s.setShowHelp(true);
        return;
      }
      const tool = TOOL_KEYS[key];
      if (tool && !e.shiftKey) {
        s.setTool(tool);
        if (s.viewMode === '3d' && tool !== 'select') s.setViewMode('split');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
