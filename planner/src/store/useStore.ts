import { create } from 'zustand';
import { produce } from 'immer';
import type { CameraMode, EntityKind, Furniture, Opening, Project, Room, Selection, Tool, Vec2, ViewMode, Wall } from '../types';
import { add, samePoint, uid } from '../lib/geometry';
import { emptyProject, furnitureFromCatalog, sampleProject } from '../lib/templates';

const STORAGE_KEY = 'planer-wnetrz:project';
const HISTORY_LIMIT = 100;

export interface Toast {
  id: number;
  text: string;
}

interface State {
  project: Project;
  past: Project[];
  future: Project[];
  selection: Selection | null;
  tool: Tool;
  viewMode: ViewMode;
  cameraMode: CameraMode;
  /** Pora dnia 6–22 – położenie słońca w 3D. */
  sunHour: number;
  lowWalls: boolean;
  /** Narzędzia pomieszczeń tworzą też ściany. */
  autoWalls: boolean;
  showHelp: boolean;
  toasts: Toast[];
  /** Żądanie dopasowania widoku 2D (licznik zmienia się przy każdym żądaniu). */
  fitRequest: number;

  setTool: (t: Tool) => void;
  setViewMode: (m: ViewMode) => void;
  setCameraMode: (m: CameraMode) => void;
  setSunHour: (h: number) => void;
  setLowWalls: (v: boolean) => void;
  setAutoWalls: (v: boolean) => void;
  setShowHelp: (v: boolean) => void;
  toast: (text: string) => void;
  requestFit: () => void;

  select: (s: Selection | null) => void;

  /** Zmiana z zapisem w historii (jeden krok cofania). */
  commit: (recipe: (draft: Project) => void) => void;
  /** Rozpoczyna gest (np. przeciąganie) – zapisuje stan do historii jeden raz. */
  beginGesture: () => void;
  /** Zmiana w trakcie gestu – bez nowego wpisu w historii. */
  patch: (recipe: (draft: Project) => void) => void;

  undo: () => void;
  redo: () => void;

  loadProject: (p: Project, message?: string) => void;
  newProject: (template: 'empty' | 'sample') => void;
  renameProject: (name: string) => void;

  addWall: (a: Vec2, b: Vec2) => string;
  addRoomRect: (a: Vec2, b: Vec2, withWalls: boolean) => void;
  addRoomPolygon: (points: Vec2[], withWalls: boolean) => void;
  addOpening: (o: Omit<Opening, 'id'>) => void;
  addFurniture: (type: string, at: Vec2) => void;

  updateWall: (id: string, patch: Partial<Wall>) => void;
  updateOpening: (id: string, patch: Partial<Opening>) => void;
  updateRoom: (id: string, patch: Partial<Room>) => void;
  updateFurniture: (id: string, patch: Partial<Furniture>) => void;

  deleteSelection: () => void;
  duplicateSelection: () => void;
  rotateSelection: (deg: number) => void;
  nudgeSelection: (dx: number, dy: number) => void;
}

function loadInitial(): Project {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Project;
      if (p && p.version === 1 && Array.isArray(p.walls)) return normalizeProject(p);
    }
  } catch {
    /* uszkodzony zapis – zaczynamy od przykładu */
  }
  return sampleProject();
}

/** Uzupełnia brakujące pola (np. w plikach z innych wersji). */
export function normalizeProject(p: Project): Project {
  const base = emptyProject();
  return {
    ...base,
    ...p,
    settings: { ...base.settings, ...(p.settings ?? {}) },
    walls: p.walls ?? [],
    openings: p.openings ?? [],
    rooms: p.rooms ?? [],
    furniture: p.furniture ?? [],
  };
}

/** Przesuwa wszystkie końce ścian leżące w punkcie `from` do `to` (zachowuje połączenia). */
export function moveJoint(draft: Project, fromPoint: Vec2, to: Vec2): void {
  const from = { x: fromPoint.x, y: fromPoint.y };
  for (const w of draft.walls) {
    if (samePoint(w.a, from)) w.a = { ...to };
    if (samePoint(w.b, from)) w.b = { ...to };
  }
}

const collectionOf = (draft: Project, kind: EntityKind): { id: string }[] => {
  switch (kind) {
    case 'wall':
      return draft.walls;
    case 'opening':
      return draft.openings;
    case 'room':
      return draft.rooms;
    case 'furniture':
      return draft.furniture;
  }
};

let toastSeq = 0;

export const useStore = create<State>((set, get) => {
  const pushHistory = () => {
    const { project, past } = get();
    const nextPast = [...past, project];
    if (nextPast.length > HISTORY_LIMIT) nextPast.shift();
    set({ past: nextPast, future: [] });
  };

  return {
    project: loadInitial(),
    past: [],
    future: [],
    selection: null,
    tool: 'select',
    viewMode: 'split',
    cameraMode: 'orbit',
    sunHour: 14,
    lowWalls: false,
    autoWalls: true,
    showHelp: false,
    toasts: [],
    fitRequest: 0,

    setTool: (tool) => set({ tool, selection: tool === 'select' ? get().selection : null }),
    setViewMode: (viewMode) => set({ viewMode }),
    setCameraMode: (cameraMode) => set({ cameraMode }),
    setSunHour: (sunHour) => set({ sunHour }),
    setLowWalls: (lowWalls) => set({ lowWalls }),
    setAutoWalls: (autoWalls) => set({ autoWalls }),
    setShowHelp: (showHelp) => set({ showHelp }),
    toast: (text) => {
      const id = ++toastSeq;
      set({ toasts: [...get().toasts, { id, text }] });
      window.setTimeout(() => set({ toasts: get().toasts.filter((t) => t.id !== id) }), 2600);
    },
    requestFit: () => set({ fitRequest: get().fitRequest + 1 }),

    select: (selection) => set({ selection }),

    commit: (recipe) => {
      pushHistory();
      set({ project: produce(get().project, recipe) });
    },
    beginGesture: () => pushHistory(),
    patch: (recipe) => set({ project: produce(get().project, recipe) }),

    undo: () => {
      const { past, project, future } = get();
      if (!past.length) return;
      const prev = past[past.length - 1];
      set({ project: prev, past: past.slice(0, -1), future: [project, ...future], selection: validSelection(prev, get().selection) });
    },
    redo: () => {
      const { past, project, future } = get();
      if (!future.length) return;
      const next = future[0];
      set({ project: next, past: [...past, project], future: future.slice(1), selection: validSelection(next, get().selection) });
    },

    loadProject: (p, message) => {
      pushHistory();
      set({ project: normalizeProject(p), selection: null });
      get().requestFit();
      if (message) get().toast(message);
    },
    newProject: (template) => {
      get().loadProject(template === 'sample' ? sampleProject() : emptyProject(), template === 'sample' ? 'Wczytano przykładowe mieszkanie' : 'Utworzono pusty projekt');
      if (template === 'empty') set({ tool: 'room' });
    },
    renameProject: (name) => get().commit((d) => void (d.name = name)),

    addWall: (a, b) => {
      const id = uid('w');
      const { wallThickness, wallHeight, wallColor } = get().project.settings;
      get().commit((d) => {
        d.walls.push({ id, a: { ...a }, b: { ...b }, thickness: wallThickness, height: wallHeight, color: wallColor });
      });
      return id;
    },

    addRoomRect: (a, b, withWalls) => {
      const pts = [
        { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y) },
        { x: Math.max(a.x, b.x), y: Math.min(a.y, b.y) },
        { x: Math.max(a.x, b.x), y: Math.max(a.y, b.y) },
        { x: Math.min(a.x, b.x), y: Math.max(a.y, b.y) },
      ];
      get().addRoomPolygon(pts, withWalls);
    },

    addRoomPolygon: (points, withWalls) => {
      const roomId = uid('room');
      const { wallThickness, wallHeight, wallColor } = get().project.settings;
      get().commit((d) => {
        d.rooms.push({ id: roomId, name: `Pomieszczenie ${d.rooms.length + 1}`, points: points.map((p) => ({ ...p })), floor: 'oak' });
        if (withWalls) {
          for (let i = 0; i < points.length; i++) {
            const a = points[i];
            const b = points[(i + 1) % points.length];
            // pomijamy odcinek, jeśli taka ściana już istnieje (wspólne ściany sąsiednich pomieszczeń)
            const exists = d.walls.some((w) => (samePoint(w.a, a) && samePoint(w.b, b)) || (samePoint(w.a, b) && samePoint(w.b, a)));
            if (!exists) d.walls.push({ id: uid('w'), a: { ...a }, b: { ...b }, thickness: wallThickness, height: wallHeight, color: wallColor });
          }
        }
      });
      set({ selection: { kind: 'room', id: roomId } });
    },

    addOpening: (o) => {
      const id = uid('op');
      get().commit((d) => void d.openings.push({ ...o, id }));
      set({ selection: { kind: 'opening', id } });
    },

    addFurniture: (type, at) => {
      const f = furnitureFromCatalog(type, Math.round(at.x), Math.round(at.y));
      get().commit((d) => void d.furniture.push(f));
      set({ selection: { kind: 'furniture', id: f.id }, tool: 'select' });
    },

    updateWall: (id, p) =>
      get().commit((d) => {
        const w = d.walls.find((x) => x.id === id);
        if (!w) return;
        // przesunięcie końców ściany przenosi też połączone ściany
        const oa = { ...w.a };
        const ob = { ...w.b };
        if (p.a) moveJoint(d, oa, p.a);
        if (p.b) moveJoint(d, ob, p.b);
        Object.assign(w, p);
      }),
    updateOpening: (id, p) =>
      get().commit((d) => {
        const o = d.openings.find((x) => x.id === id);
        if (o) Object.assign(o, p);
      }),
    updateRoom: (id, p) =>
      get().commit((d) => {
        const r = d.rooms.find((x) => x.id === id);
        if (r) Object.assign(r, p);
      }),
    updateFurniture: (id, p) =>
      get().commit((d) => {
        const f = d.furniture.find((x) => x.id === id);
        if (f) Object.assign(f, p);
      }),

    deleteSelection: () => {
      const sel = get().selection;
      if (!sel) return;
      get().commit((d) => {
        if (sel.kind === 'wall') {
          d.walls = d.walls.filter((w) => w.id !== sel.id);
          d.openings = d.openings.filter((o) => o.wallId !== sel.id);
        } else if (sel.kind === 'opening') d.openings = d.openings.filter((o) => o.id !== sel.id);
        else if (sel.kind === 'room') d.rooms = d.rooms.filter((r) => r.id !== sel.id);
        else d.furniture = d.furniture.filter((f) => f.id !== sel.id);
      });
      set({ selection: null });
    },

    duplicateSelection: () => {
      const sel = get().selection;
      if (!sel) return;
      const offset = { x: 30, y: 30 };
      const newId = uid(sel.kind);
      let ok = true;
      get().commit((d) => {
        if (sel.kind === 'furniture') {
          const f = d.furniture.find((x) => x.id === sel.id);
          if (f) d.furniture.push({ ...f, id: newId, x: f.x + offset.x, y: f.y + offset.y });
        } else if (sel.kind === 'room') {
          const r = d.rooms.find((x) => x.id === sel.id);
          if (r) d.rooms.push({ ...r, id: newId, name: `${r.name} (kopia)`, points: r.points.map((p) => add(p, offset)) });
        } else if (sel.kind === 'wall') {
          const w = d.walls.find((x) => x.id === sel.id);
          if (w) d.walls.push({ ...w, id: newId, a: add(w.a, offset), b: add(w.b, offset) });
        } else ok = false;
      });
      if (ok) set({ selection: { kind: sel.kind, id: newId } });
    },

    rotateSelection: (deg) => {
      const sel = get().selection;
      if (sel?.kind !== 'furniture') return;
      get().commit((d) => {
        const f = d.furniture.find((x) => x.id === sel.id);
        if (f) f.rotation = (((f.rotation + deg) % 360) + 360) % 360;
      });
    },

    nudgeSelection: (dx, dy) => {
      const sel = get().selection;
      if (!sel) return;
      const delta = { x: dx, y: dy };
      get().commit((d) => {
        if (sel.kind === 'furniture') {
          const f = d.furniture.find((x) => x.id === sel.id);
          if (f && !f.locked) {
            f.x += dx;
            f.y += dy;
          }
        } else if (sel.kind === 'room') {
          const r = d.rooms.find((x) => x.id === sel.id);
          if (r) r.points = r.points.map((p) => add(p, delta));
        } else if (sel.kind === 'wall') {
          const w = d.walls.find((x) => x.id === sel.id);
          if (w) {
            const oa = { ...w.a };
            const ob = { ...w.b };
            moveJoint(d, oa, add(oa, delta));
            moveJoint(d, ob, add(ob, delta));
          }
        }
      });
    },
  };
});

function validSelection(p: Project, sel: Selection | null): Selection | null {
  if (!sel) return null;
  return collectionOf(p, sel.kind).some((e) => e.id === sel.id) ? sel : null;
}

export function findEntity(p: Project, sel: Selection | null): Wall | Opening | Room | Furniture | undefined {
  if (!sel) return undefined;
  return collectionOf(p, sel.kind).find((e) => e.id === sel.id) as Wall | Opening | Room | Furniture | undefined;
}

// ——— automatyczny zapis w przeglądarce ———
let saveTimer: number | undefined;
useStore.subscribe((state, prev) => {
  if (state.project === prev.project) return;
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.project));
    } catch {
      /* brak miejsca – pomijamy */
    }
  }, 400);
});

// zapis stanu początkowego (np. przykładowego projektu przy pierwszym uruchomieniu)
try {
  if (!localStorage.getItem(STORAGE_KEY)) localStorage.setItem(STORAGE_KEY, JSON.stringify(useStore.getState().project));
} catch {
  /* tryb prywatny / brak dostępu */
}
