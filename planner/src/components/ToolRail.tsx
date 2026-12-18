import type { ReactNode } from 'react';
import { DoorOpen, Hand, MousePointer2, PenLine, Pentagon, Ruler, SquareDashed, AppWindow } from 'lucide-react';
import { useStore } from '../store/useStore';
import type { Tool } from '../types';

const TOOLS: { id: Tool; label: string; key: string; icon: ReactNode }[] = [
  { id: 'select', label: 'Zaznacz i przesuwaj', key: 'V', icon: <MousePointer2 size={19} /> },
  { id: 'pan', label: 'Przesuwanie widoku', key: 'H', icon: <Hand size={19} /> },
  { id: 'room', label: 'Pomieszczenie prostokątne', key: 'R', icon: <SquareDashed size={19} /> },
  { id: 'polygon', label: 'Pomieszczenie wielokątne', key: 'P', icon: <Pentagon size={19} /> },
  { id: 'wall', label: 'Ściana', key: 'W', icon: <PenLine size={19} /> },
  { id: 'door', label: 'Drzwi', key: 'D', icon: <DoorOpen size={19} /> },
  { id: 'window', label: 'Okno', key: 'O', icon: <AppWindow size={19} /> },
  { id: 'measure', label: 'Miarka', key: 'M', icon: <Ruler size={19} /> },
];

export const TOOL_KEYS: Record<string, Tool> = Object.fromEntries(TOOLS.map((t) => [t.key.toLowerCase(), t.id]));

export function ToolRail() {
  const tool = useStore((s) => s.tool);
  const setTool = useStore((s) => s.setTool);
  const viewMode = useStore((s) => s.viewMode);
  const setViewMode = useStore((s) => s.setViewMode);
  const autoWalls = useStore((s) => s.autoWalls);
  const setAutoWalls = useStore((s) => s.setAutoWalls);

  return (
    <nav className="toolrail" aria-label="Narzędzia">
      {TOOLS.map((t, i) => (
        <div key={t.id} className="tool-wrap">
          {(i === 2 || i === 5 || i === 7) && <div className="rail-sep" />}
          <button
            type="button"
            className={`tool-btn ${tool === t.id ? 'active' : ''}`}
            onClick={() => {
              setTool(t.id);
              if (viewMode === '3d' && t.id !== 'select') setViewMode('split');
            }}
            aria-label={t.label}
            aria-pressed={tool === t.id}
          >
            {t.icon}
            <span className="tooltip">
              {t.label} <kbd>{t.key}</kbd>
            </span>
          </button>
        </div>
      ))}
      {(tool === 'room' || tool === 'polygon') && (
        <label className="rail-toggle" title="Twórz ściany wokół nowego pomieszczenia">
          <input type="checkbox" checked={autoWalls} onChange={(e) => setAutoWalls(e.target.checked)} />
          <span>Ściany</span>
        </label>
      )}
    </nav>
  );
}
