import { useRef, useState } from 'react';
import { Box, Columns2, Download, FileImage, FilePlus2, FolderOpen, HelpCircle, Home, Redo2, Square, Undo2, ChevronDown } from 'lucide-react';
import { useStore } from '../store/useStore';
import { exportPlanPNG, exportProjectJSON, readProjectFile } from '../lib/io';
import { PLAN_SVG_ID } from '../editor2d/Editor2D';
import type { ViewMode } from '../types';
import { useClickOutside } from './useClickOutside';

export function TopBar() {
  const name = useStore((s) => s.project.name);
  const canUndo = useStore((s) => s.past.length > 0);
  const canRedo = useStore((s) => s.future.length > 0);
  const viewMode = useStore((s) => s.viewMode);
  const { undo, redo, setViewMode, renameProject, loadProject, newProject, toast, setShowHelp } = useStore.getState();
  const fileRef = useRef<HTMLInputElement>(null);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useClickOutside(menuRef, () => setMenu(false), menu);

  const onFile = async (file?: File) => {
    if (!file) return;
    try {
      const p = await readProjectFile(file);
      loadProject(p, `Wczytano projekt „${p.name}”`);
    } catch (e) {
      toast((e as Error).message);
    }
  };

  const exportPng = async () => {
    const svg = document.getElementById(PLAN_SVG_ID) as SVGSVGElement | null;
    if (!svg) {
      toast('Przełącz na widok 2D, aby wyeksportować rzut');
      return;
    }
    try {
      await exportPlanPNG(svg, name);
      toast('Zapisano rzut 2D jako PNG');
    } catch (e) {
      toast((e as Error).message);
    }
  };

  const views: { id: ViewMode; label: string; icon: JSX.Element }[] = [
    { id: '2d', label: '2D', icon: <Square size={15} /> },
    { id: 'split', label: '2D + 3D', icon: <Columns2 size={15} /> },
    { id: '3d', label: '3D', icon: <Box size={15} /> },
  ];

  return (
    <header className="topbar">
      <div className="brand">
        <span className="brand-logo" aria-hidden>
          <Home size={18} />
        </span>
        <span className="brand-name">Planer Wnętrz</span>
      </div>

      <div className="project-name">
        <input
          aria-label="Nazwa projektu"
          value={name}
          onChange={(e) => useStore.setState((s) => ({ project: { ...s.project, name: e.target.value } }))}
          onBlur={(e) => e.target.value.trim() === '' && renameProject('Bez nazwy')}
          spellCheck={false}
        />
      </div>

      <div className="menu" ref={menuRef}>
        <button type="button" className="btn ghost" onClick={() => setMenu((m) => !m)} aria-expanded={menu} aria-haspopup="menu">
          Projekt <ChevronDown size={14} />
        </button>
        {menu && (
          <div className="dropdown" role="menu" onClick={() => setMenu(false)}>
            <button type="button" role="menuitem" onClick={() => newProject('empty')}>
              <FilePlus2 size={16} /> Nowy pusty projekt
            </button>
            <button type="button" role="menuitem" onClick={() => newProject('sample')}>
              <Home size={16} /> Przykładowe mieszkanie
            </button>
            <hr />
            <button type="button" role="menuitem" onClick={() => fileRef.current?.click()}>
              <FolderOpen size={16} /> Otwórz z pliku…
            </button>
            <button type="button" role="menuitem" onClick={() => exportProjectJSON(useStore.getState().project)}>
              <Download size={16} /> Zapisz do pliku <kbd>Ctrl+S</kbd>
            </button>
            <button type="button" role="menuitem" onClick={exportPng}>
              <FileImage size={16} /> Eksportuj rzut 2D (PNG)
            </button>
          </div>
        )}
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={(e) => onFile(e.target.files?.[0]).finally(() => (e.target.value = ''))} />
      </div>

      <div className="history">
        <button type="button" className="icon-btn" onClick={undo} disabled={!canUndo} title="Cofnij (Ctrl+Z)" aria-label="Cofnij">
          <Undo2 size={18} />
        </button>
        <button type="button" className="icon-btn" onClick={redo} disabled={!canRedo} title="Ponów (Ctrl+Y)" aria-label="Ponów">
          <Redo2 size={18} />
        </button>
      </div>

      <div className="spacer" />

      <div className="segmented view-switch" role="group" aria-label="Widok">
        {views.map((v, i) => (
          <button key={v.id} type="button" className={viewMode === v.id ? 'active' : ''} onClick={() => setViewMode(v.id)} title={`${v.label} (${i + 1})`}>
            {v.icon}
            <span>{v.label}</span>
          </button>
        ))}
      </div>

      <button type="button" className="icon-btn" onClick={() => setShowHelp(true)} title="Pomoc i skróty (?)" aria-label="Pomoc">
        <HelpCircle size={19} />
      </button>
    </header>
  );
}
