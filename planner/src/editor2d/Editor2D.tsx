import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { Maximize, Minus, Plus } from 'lucide-react';
import { findEntity, useStore } from '../store/useStore';
import type { Furniture, Opening, Project, Room, Vec2, Wall } from '../types';
import {
  boundsOf,
  clamp,
  dist,
  formatArea,
  formatLength,
  openingSpan,
  polygonArea,
  polygonCentroid,
  projectOnSegment,
  samePoint,
  snapValue,
  wallAngle,
  wallLength,
} from '../lib/geometry';
import { getFloorMaterial, patternRepeatCm } from '../lib/materials';
import { floorPatternUrl } from '../lib/patternCache';
import { FurnitureSymbol } from './symbols';
import { magnetizeFurniture, snapWallPoint, snapWorld, type SnapResult } from './snapping';

interface View {
  cx: number;
  cy: number;
  zoom: number; // px na cm
}

type Joint = { wallId: string; end: 'a' | 'b' };

type Drag =
  | { type: 'pan'; startClient: Vec2; startView: View; moved: boolean }
  | { type: 'furniture'; id: string; grab: Vec2; moved: boolean }
  | { type: 'rotate'; id: string; moved: boolean }
  | { type: 'resize'; id: string; moved: boolean }
  | { type: 'wall'; id: string; start: Vec2; origA: Vec2; origB: Vec2; jointsA: Joint[]; jointsB: Joint[]; moved: boolean }
  | { type: 'wall-end'; id: string; joints: Joint[]; moved: boolean }
  | { type: 'opening'; id: string; moved: boolean }
  | { type: 'room'; id: string; start: Vec2; orig: Vec2[]; moved: boolean }
  | { type: 'room-vertex'; id: string; index: number; moved: boolean }
  | { type: 'rect'; start: Vec2; moved: boolean };

interface OpeningPreview {
  wall: Wall;
  offset: number;
  valid: boolean;
}

const MIN_ZOOM = 0.08;
const MAX_ZOOM = 8;
export const PLAN_SVG_ID = 'plan-svg';

const jointsAt = (p: Project, pt: Vec2): Joint[] => {
  const out: Joint[] = [];
  for (const w of p.walls) {
    if (samePoint(w.a, pt)) out.push({ wallId: w.id, end: 'a' });
    if (samePoint(w.b, pt)) out.push({ wallId: w.id, end: 'b' });
  }
  return out;
};

const applyJoints = (d: Project, joints: Joint[], to: Vec2) => {
  for (const j of joints) {
    const w = d.walls.find((x) => x.id === j.wallId);
    if (w) w[j.end] = { ...to };
  }
};

export function Editor2D() {
  const project = useStore((s) => s.project);
  const selection = useStore((s) => s.selection);
  const tool = useStore((s) => s.tool);
  const fitRequest = useStore((s) => s.fitRequest);
  const viewMode = useStore((s) => s.viewMode);
  const autoWalls = useStore((s) => s.autoWalls);
  const { select, patch, beginGesture, addWall, addRoomRect, addRoomPolygon, addOpening, addFurniture, setTool } = useStore.getState();

  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [view, setView] = useState<View>({ cx: 500, cy: 325, zoom: 0.8 });
  const viewRef = useRef(view);
  viewRef.current = view;

  const [cursor, setCursor] = useState<Vec2 | null>(null);
  const [snap, setSnap] = useState<SnapResult | null>(null);
  const [wallChain, setWallChain] = useState<Vec2[]>([]);
  const [polygon, setPolygon] = useState<Vec2[]>([]);
  const [rectStart, setRectStart] = useState<Vec2 | null>(null);
  const [measure, setMeasure] = useState<{ a: Vec2; b: Vec2 | null } | null>(null);
  const [openingPreview, setOpeningPreview] = useState<OpeningPreview | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [spaceDown, setSpaceDown] = useState(false);
  const dragRef = useRef<Drag | null>(null);
  const [dragging, setDragging] = useState<Drag['type'] | null>(null);

  const px = 1 / view.zoom; // 1 piksel ekranu w cm

  // ——— rozmiar kontenera ———
  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.max(1, e.contentRect.width), h: Math.max(1, e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ——— dopasowanie widoku do zawartości ———
  const fit = useCallback(() => {
    const p = useStore.getState().project;
    const pts: Vec2[] = [...p.walls.flatMap((w) => [w.a, w.b]), ...p.rooms.flatMap((r) => r.points), ...p.furniture.map((f) => ({ x: f.x, y: f.y }))];
    const b = boundsOf(pts);
    const el = containerRef.current;
    if (!el) return;
    const w = el.clientWidth || 800;
    const h = el.clientHeight || 600;
    if (!b) {
      setView({ cx: 400, cy: 300, zoom: Math.min(w, h) / 900 });
      return;
    }
    const pad = 80;
    const zoom = clamp(Math.min((w - pad * 2) / Math.max(100, b.maxX - b.minX), (h - pad * 2) / Math.max(100, b.maxY - b.minY)), MIN_ZOOM, MAX_ZOOM);
    setView({ cx: (b.minX + b.maxX) / 2, cy: (b.minY + b.maxY) / 2, zoom });
  }, []);

  useEffect(() => {
    // dopasowanie przy starcie, na żądanie i po zmianie układu widoków
    const id = requestAnimationFrame(() => requestAnimationFrame(fit));
    return () => cancelAnimationFrame(id);
  }, [fit, fitRequest, viewMode]);

  // reset stanów narzędzi przy zmianie narzędzia
  useEffect(() => {
    setWallChain([]);
    setPolygon([]);
    setRectStart(null);
    setMeasure(null);
    setOpeningPreview(null);
  }, [tool]);

  // ——— klawiatura lokalna (Esc / Enter / spacja) ———
  const finishPolygon = useCallback(() => {
    if (polygon.length >= 3) addRoomPolygon(polygon, autoWalls);
    setPolygon([]);
  }, [polygon, addRoomPolygon, autoWalls]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('input, textarea, select')) return;
      if (e.code === 'Space') {
        setSpaceDown(true);
        if (target === document.body) e.preventDefault();
      }
      if (e.key === 'Escape') {
        if (wallChain.length || polygon.length || rectStart || measure) {
          setWallChain([]);
          setPolygon([]);
          setRectStart(null);
          setMeasure(null);
        } else if (tool !== 'select') setTool('select');
        else select(null);
      }
      if (e.key === 'Enter' && tool === 'polygon') finishPolygon();
      if (e.key === 'Enter' && tool === 'wall') setWallChain([]);
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpaceDown(false);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [wallChain.length, polygon.length, rectStart, measure, tool, setTool, select, finishPolygon]);

  // ——— przeliczenia współrzędnych ———
  const toWorld = useCallback(
    (clientX: number, clientY: number): Vec2 => {
      const rect = svgRef.current!.getBoundingClientRect();
      const v = viewRef.current;
      return { x: (clientX - rect.left - rect.width / 2) / v.zoom + v.cx, y: (clientY - rect.top - rect.height / 2) / v.zoom + v.cy };
    },
    [],
  );

  // ——— zoom kółkiem (natywny listener, aby móc wywołać preventDefault) ———
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const v = viewRef.current;
      const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
      const zoom = clamp(v.zoom * factor, MIN_ZOOM, MAX_ZOOM);
      const rect = el.getBoundingClientRect();
      const mx = e.clientX - rect.left - rect.width / 2;
      const my = e.clientY - rect.top - rect.height / 2;
      const wx = mx / v.zoom + v.cx;
      const wy = my / v.zoom + v.cy;
      setView({ zoom, cx: wx - mx / zoom, cy: wy - my / zoom });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const zoomBy = (f: number) => setView((v) => ({ ...v, zoom: clamp(v.zoom * f, MIN_ZOOM, MAX_ZOOM) }));

  // ——— przyciąganie ———
  const snapRadius = 12 * px;
  const doSnap = (raw: Vec2, alt: boolean, exclude?: (p: Vec2) => boolean) =>
    snapWorld(raw, { project: useStore.getState().project, radius: snapRadius, disabled: alt, exclude });

  const openingAt = (raw: Vec2, kind: 'door' | 'window'): OpeningPreview | null => {
    const p = useStore.getState().project;
    let best: { wall: Wall; t: number; d: number } | null = null;
    for (const w of p.walls) {
      const pr = projectOnSegment(raw, w.a, w.b);
      const limit = w.thickness / 2 + 14 * px;
      if (pr.distance < limit && (!best || pr.distance < best.d)) best = { wall: w, t: pr.t, d: pr.distance };
    }
    if (!best) return null;
    const len = wallLength(best.wall);
    const width = kind === 'door' ? 90 : 120;
    const offset = clamp(snapValue(best.t * len, 5), width / 2, len - width / 2);
    const valid =
      len >= width &&
      !p.openings.some((o) => {
        if (o.wallId !== best!.wall.id) return false;
        const s = openingSpan(o, best!.wall);
        return offset + width / 2 > s.start && offset - width / 2 < s.end;
      });
    return { wall: best.wall, offset, valid };
  };

  // ——— zdarzenia wskaźnika ———
  const startDrag = (e: ReactPointerEvent, d: Drag) => {
    dragRef.current = d;
    setDragging(d.type);
    svgRef.current?.setPointerCapture(e.pointerId);
  };

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.button === 2) {
      // prawy przycisk kończy rysowanie
      setWallChain([]);
      if (tool === 'polygon') finishPolygon();
      return;
    }
    const raw = toWorld(e.clientX, e.clientY);
    if (e.button === 1 || tool === 'pan' || spaceDown) {
      e.preventDefault();
      startDrag(e, { type: 'pan', startClient: { x: e.clientX, y: e.clientY }, startView: viewRef.current, moved: false });
      return;
    }
    const s = useStore.getState();
    switch (tool) {
      case 'select':
        select(null);
        startDrag(e, { type: 'pan', startClient: { x: e.clientX, y: e.clientY }, startView: viewRef.current, moved: false });
        break;
      case 'wall': {
        const last = wallChain[wallChain.length - 1];
        const p = last ? snapWallPoint(last, raw, { project: s.project, radius: snapRadius, disabled: e.altKey, strictAngle: e.shiftKey }).point : doSnap(raw, e.altKey).point;
        if (!last) {
          setWallChain([p]);
        } else if (dist(last, p) > 1) {
          addWall(last, p);
          // zamknięcie obwodu – kliknięcie w punkt początkowy
          if (wallChain.length > 1 && samePoint(p, wallChain[0])) setWallChain([]);
          else setWallChain([...wallChain, p]);
        }
        break;
      }
      case 'room':
        setRectStart(doSnap(raw, e.altKey).point);
        startDrag(e, { type: 'rect', start: raw, moved: false });
        break;
      case 'polygon': {
        const p = doSnap(raw, e.altKey).point;
        if (polygon.length >= 3 && dist(p, polygon[0]) < snapRadius) finishPolygon();
        else if (!polygon.length || dist(p, polygon[polygon.length - 1]) > 1) setPolygon([...polygon, p]);
        break;
      }
      case 'door':
      case 'window': {
        const prev = openingAt(raw, tool);
        if (prev?.valid) {
          addOpening({
            wallId: prev.wall.id,
            kind: tool,
            offset: prev.offset,
            width: tool === 'door' ? 90 : 120,
            height: tool === 'door' ? 210 : 145,
            sill: tool === 'door' ? 0 : 85,
            flipX: false,
            flipY: false,
          });
        } else if (prev) s.toast('Brak miejsca na ścianie w tym punkcie');
        else s.toast('Kliknij na ścianę, aby wstawić ' + (tool === 'door' ? 'drzwi' : 'okno'));
        break;
      }
      case 'measure': {
        const p = doSnap(raw, e.altKey).point;
        if (!measure || measure.b) setMeasure({ a: p, b: null });
        else setMeasure({ a: measure.a, b: p });
        break;
      }
    }
  };

  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const raw = toWorld(e.clientX, e.clientY);
    const d = dragRef.current;
    const s = useStore.getState();
    const proj = s.project;

    if (!d) {
      // podgląd narzędzi
      if (tool === 'wall') {
        const last = wallChain[wallChain.length - 1];
        const r = last ? snapWallPoint(last, raw, { project: proj, radius: snapRadius, disabled: e.altKey, strictAngle: e.shiftKey }) : doSnap(raw, e.altKey);
        setSnap(r);
        setCursor(r.point);
      } else if (tool === 'door' || tool === 'window') {
        setOpeningPreview(openingAt(raw, tool));
        setCursor(raw);
      } else if (tool === 'polygon' || tool === 'measure' || tool === 'room') {
        const r = doSnap(raw, e.altKey);
        setSnap(r);
        setCursor(r.point);
      } else {
        setCursor(raw);
        if (snap) setSnap(null);
      }
      return;
    }

    if (!d.moved) {
      if (d.type === 'pan') {
        if (Math.hypot(e.clientX - d.startClient.x, e.clientY - d.startClient.y) < 3) return;
      } else if (d.type !== 'rect') beginGesture();
      d.moved = true;
    }

    switch (d.type) {
      case 'pan':
        setView({
          ...d.startView,
          cx: d.startView.cx - (e.clientX - d.startClient.x) / d.startView.zoom,
          cy: d.startView.cy - (e.clientY - d.startClient.y) / d.startView.zoom,
        });
        break;
      case 'rect': {
        const r = doSnap(raw, e.altKey);
        setSnap(r);
        setCursor(r.point);
        break;
      }
      case 'furniture': {
        const f = proj.furniture.find((x) => x.id === d.id);
        if (!f) break;
        let pos = { x: raw.x - d.grab.x, y: raw.y - d.grab.y };
        if (!e.altKey) {
          if (proj.settings.snapToGrid) pos = { x: snapValue(pos.x, 5), y: snapValue(pos.y, 5) };
          pos = magnetizeFurniture(f, pos, proj.walls);
        }
        patch((dr) => {
          const ff = dr.furniture.find((x) => x.id === d.id);
          if (ff) {
            ff.x = Math.round(pos.x * 10) / 10;
            ff.y = Math.round(pos.y * 10) / 10;
          }
        });
        break;
      }
      case 'rotate': {
        const f = proj.furniture.find((x) => x.id === d.id);
        if (!f) break;
        let deg = (Math.atan2(raw.x - f.x, -(raw.y - f.y)) * 180) / Math.PI;
        if (!e.shiftKey) deg = Math.round(deg / 15) * 15;
        deg = ((Math.round(deg) % 360) + 360) % 360;
        patch((dr) => {
          const ff = dr.furniture.find((x) => x.id === d.id);
          if (ff) ff.rotation = deg;
        });
        break;
      }
      case 'resize': {
        const f = proj.furniture.find((x) => x.id === d.id);
        if (!f) break;
        const r = (-f.rotation * Math.PI) / 180;
        const lx = (raw.x - f.x) * Math.cos(r) - (raw.y - f.y) * Math.sin(r);
        const ly = (raw.x - f.x) * Math.sin(r) + (raw.y - f.y) * Math.cos(r);
        const step = e.altKey ? 1 : 5;
        patch((dr) => {
          const ff = dr.furniture.find((x) => x.id === d.id);
          if (!ff) return;
          ff.width = Math.max(10, snapValue(Math.abs(lx) * 2, step));
          ff.depth = Math.max(1, snapValue(Math.abs(ly) * 2, step));
        });
        break;
      }
      case 'wall': {
        const g = proj.settings.snapToGrid && !e.altKey ? proj.settings.gridSize : 1;
        const delta = { x: snapValue(raw.x - d.start.x, g), y: snapValue(raw.y - d.start.y, g) };
        patch((dr) => {
          applyJoints(dr, d.jointsA, { x: d.origA.x + delta.x, y: d.origA.y + delta.y });
          applyJoints(dr, d.jointsB, { x: d.origB.x + delta.x, y: d.origB.y + delta.y });
        });
        break;
      }
      case 'wall-end': {
        const wall = proj.walls.find((w) => w.id === d.id);
        if (!wall) break;
        const end = d.joints.find((j) => j.wallId === d.id)?.end ?? 'a';
        const other = end === 'a' ? wall.b : wall.a;
        const movingPt = wall[end];
        const r = snapWallPoint(other, raw, {
          project: proj,
          radius: snapRadius,
          disabled: e.altKey,
          strictAngle: e.shiftKey,
          exclude: (p) => samePoint(p, movingPt),
        });
        setSnap(r);
        patch((dr) => applyJoints(dr, d.joints, r.point));
        break;
      }
      case 'opening': {
        const o = proj.openings.find((x) => x.id === d.id);
        const w = o && proj.walls.find((x) => x.id === o.wallId);
        if (!o || !w) break;
        const len = wallLength(w);
        const pr = projectOnSegment(raw, w.a, w.b);
        const offset = clamp(snapValue(pr.t * len, e.altKey ? 1 : 5), o.width / 2, Math.max(o.width / 2, len - o.width / 2));
        patch((dr) => {
          const oo = dr.openings.find((x) => x.id === d.id);
          if (oo) oo.offset = offset;
        });
        break;
      }
      case 'room': {
        const g = proj.settings.snapToGrid && !e.altKey ? proj.settings.gridSize : 1;
        const delta = { x: snapValue(raw.x - d.start.x, g), y: snapValue(raw.y - d.start.y, g) };
        patch((dr) => {
          const r = dr.rooms.find((x) => x.id === d.id);
          if (r) r.points = d.orig.map((p) => ({ x: p.x + delta.x, y: p.y + delta.y }));
        });
        break;
      }
      case 'room-vertex': {
        const room = proj.rooms.find((x) => x.id === d.id);
        if (!room) break;
        const cur = room.points[d.index];
        const r = doSnap(raw, e.altKey, (p) => p === cur || samePoint(p, cur));
        setSnap(r);
        patch((dr) => {
          const rr = dr.rooms.find((x) => x.id === d.id);
          if (rr) rr.points[d.index] = r.point;
        });
        break;
      }
    }
  };

  const onPointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    const d = dragRef.current;
    dragRef.current = null;
    setDragging(null);
    if (svgRef.current?.hasPointerCapture(e.pointerId)) svgRef.current.releasePointerCapture(e.pointerId);
    if (d?.type === 'rect' && rectStart) {
      const end = cursor ?? rectStart;
      if (Math.abs(end.x - rectStart.x) >= 50 && Math.abs(end.y - rectStart.y) >= 50) addRoomRect(rectStart, end, autoWalls);
      else useStore.getState().toast('Przeciągnij, aby narysować pomieszczenie (min. 50×50 cm)');
      setRectStart(null);
    }
    if (d && d.type !== 'pan' && d.type !== 'rect') setSnap(null);
  };

  const onDoubleClick = () => {
    if (tool === 'wall') setWallChain([]);
    if (tool === 'polygon') finishPolygon();
  };

  // ——— start przeciągania elementów ———
  const onFurnitureDown = (e: ReactPointerEvent, f: Furniture) => {
    if (tool !== 'select' || e.button !== 0 || spaceDown) return;
    e.stopPropagation();
    select({ kind: 'furniture', id: f.id });
    if (f.locked) return;
    const raw = toWorld(e.clientX, e.clientY);
    startDrag(e, { type: 'furniture', id: f.id, grab: { x: raw.x - f.x, y: raw.y - f.y }, moved: false });
  };

  const onWallDown = (e: ReactPointerEvent, w: Wall) => {
    if (tool !== 'select' || e.button !== 0 || spaceDown) return;
    e.stopPropagation();
    select({ kind: 'wall', id: w.id });
    startDrag(e, {
      type: 'wall',
      id: w.id,
      start: toWorld(e.clientX, e.clientY),
      origA: { ...w.a },
      origB: { ...w.b },
      jointsA: jointsAt(project, w.a),
      jointsB: jointsAt(project, w.b),
      moved: false,
    });
  };

  const onWallEndDown = (e: ReactPointerEvent, w: Wall, end: 'a' | 'b') => {
    if (e.button !== 0) return;
    e.stopPropagation();
    const joints = jointsAt(project, w[end]);
    startDrag(e, { type: 'wall-end', id: w.id, joints, moved: false });
  };

  const onOpeningDown = (e: ReactPointerEvent, o: Opening) => {
    if (tool !== 'select' || e.button !== 0 || spaceDown) return;
    e.stopPropagation();
    select({ kind: 'opening', id: o.id });
    startDrag(e, { type: 'opening', id: o.id, moved: false });
  };

  const onRoomDown = (e: ReactPointerEvent, r: Room) => {
    if (tool !== 'select' || e.button !== 0 || spaceDown) return;
    e.stopPropagation();
    select({ kind: 'room', id: r.id });
    startDrag(e, { type: 'room', id: r.id, start: toWorld(e.clientX, e.clientY), orig: r.points.map((p) => ({ ...p })), moved: false });
  };

  // ——— upuszczanie mebli z katalogu ———
  const onDrop = (e: React.DragEvent) => {
    const type = e.dataTransfer.getData('application/x-furniture');
    if (!type) return;
    e.preventDefault();
    const p = toWorld(e.clientX, e.clientY);
    addFurniture(type, { x: snapValue(p.x, 5), y: snapValue(p.y, 5) });
  };

  // ——— pochodne do renderowania ———
  const viewBox = `${view.cx - size.w / 2 / view.zoom} ${view.cy - size.h / 2 / view.zoom} ${size.w / view.zoom} ${size.h / view.zoom}`;
  const wallsById = useMemo(() => new Map(project.walls.map((w) => [w.id, w])), [project.walls]);
  const selected = findEntity(project, selection);
  const usedFloors = useMemo(() => Array.from(new Set(project.rooms.map((r) => r.floor))), [project.rooms]);
  const fontSize = 12 * px;

  const cursorClass =
    dragging === 'pan' ? 'cursor-grabbing' : tool === 'pan' || spaceDown ? 'cursor-grab' : tool === 'select' ? 'cursor-default' : 'cursor-crosshair';

  const gridMinor = project.settings.gridSize;
  const showMinor = gridMinor * view.zoom >= 7;

  return (
    <div
      ref={containerRef}
      className="editor2d"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('application/x-furniture')) e.preventDefault();
      }}
      onDrop={onDrop}
    >
      <svg
        id={PLAN_SVG_ID}
        ref={svgRef}
        className={cursorClass}
        width={size.w}
        height={size.h}
        viewBox={viewBox}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={() => !dragRef.current && setCursor(null)}
        onDoubleClick={onDoubleClick}
        onContextMenu={(e) => e.preventDefault()}
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id="grid-minor" width={gridMinor} height={gridMinor} patternUnits="userSpaceOnUse">
            <path d={`M ${gridMinor} 0 L 0 0 0 ${gridMinor}`} fill="none" stroke="var(--grid-minor)" strokeWidth={px} />
          </pattern>
          <pattern id="grid-major" width={100} height={100} patternUnits="userSpaceOnUse">
            {showMinor && <rect width={100} height={100} fill="url(#grid-minor)" />}
            <path d="M 100 0 L 0 0 0 100" fill="none" stroke="var(--grid-major)" strokeWidth={px} />
          </pattern>
          {usedFloors.map((id) => {
            const rep = patternRepeatCm(getFloorMaterial(id));
            return (
              <pattern key={id} id={`floor-${id}`} width={rep} height={rep} patternUnits="userSpaceOnUse">
                <image href={floorPatternUrl(id)} width={rep} height={rep} preserveAspectRatio="none" />
              </pattern>
            );
          })}
        </defs>

        <rect
          x={view.cx - size.w / 2 / view.zoom}
          y={view.cy - size.h / 2 / view.zoom}
          width={size.w / view.zoom}
          height={size.h / view.zoom}
          fill={project.settings.showGrid ? 'url(#grid-major)' : 'transparent'}
        />

        {/* Pomieszczenia */}
        <g>
          {project.rooms.map((r) => {
            const isSel = selection?.kind === 'room' && selection.id === r.id;
            return (
              <polygon
                key={r.id}
                points={r.points.map((p) => `${p.x},${p.y}`).join(' ')}
                fill={`url(#floor-${r.floor})`}
                fillOpacity={0.75}
                stroke={isSel ? 'var(--accent)' : hover === r.id ? 'var(--accent-soft)' : 'transparent'}
                strokeWidth={2 * px}
                onPointerDown={(e) => onRoomDown(e, r)}
                onPointerEnter={() => tool === 'select' && setHover(r.id)}
                onPointerLeave={() => setHover(null)}
                className={tool === 'select' ? 'hit-move' : undefined}
              />
            );
          })}
        </g>

        {/* Ściany */}
        <g>
          {project.walls.map((w) => {
            const isSel = selection?.kind === 'wall' && selection.id === w.id;
            return (
              <g key={w.id}>
                <line
                  x1={w.a.x}
                  y1={w.a.y}
                  x2={w.b.x}
                  y2={w.b.y}
                  stroke={isSel ? 'var(--accent)' : hover === w.id ? 'var(--wall-hover)' : 'var(--wall)'}
                  strokeWidth={w.thickness}
                  strokeLinecap="square"
                />
                <line
                  x1={w.a.x}
                  y1={w.a.y}
                  x2={w.b.x}
                  y2={w.b.y}
                  stroke="transparent"
                  strokeWidth={Math.max(w.thickness, 10 * px)}
                  onPointerDown={(e) => onWallDown(e, w)}
                  onPointerEnter={() => tool === 'select' && setHover(w.id)}
                  onPointerLeave={() => setHover(null)}
                  className={tool === 'select' ? 'hit-move' : undefined}
                />
              </g>
            );
          })}
        </g>

        {/* Otwory: drzwi i okna */}
        <g>
          {project.openings.map((o) => {
            const w = wallsById.get(o.wallId);
            if (!w) return null;
            return (
              <OpeningSymbol
                key={o.id}
                o={o}
                w={w}
                px={px}
                selected={selection?.kind === 'opening' && selection.id === o.id}
                hovered={hover === o.id}
                onPointerDown={(e) => onOpeningDown(e, o)}
                onHover={(h) => tool === 'select' && setHover(h ? o.id : null)}
              />
            );
          })}
        </g>

        {/* Wymiary ścian */}
        {project.settings.showDimensions && (
          <g className="dims" pointerEvents="none">
            {project.walls.map((w) => (
              <WallDimension key={w.id} w={w} px={px} fontSize={fontSize} rooms={project.rooms} zoom={view.zoom} />
            ))}
          </g>
        )}

        {/* Meble */}
        <g>
          {[...project.furniture]
            .sort((a, b) => (a.type === 'rug' ? -1 : 0) - (b.type === 'rug' ? -1 : 0) || a.elevation - b.elevation)
            .map((f) => {
              const isSel = selection?.kind === 'furniture' && selection.id === f.id;
              return (
                <g
                  key={f.id}
                  transform={`translate(${f.x} ${f.y}) rotate(${f.rotation})`}
                  onPointerDown={(e) => onFurnitureDown(e, f)}
                  onPointerEnter={() => tool === 'select' && setHover(f.id)}
                  onPointerLeave={() => setHover(null)}
                  className={tool === 'select' ? (f.locked ? 'hit-locked' : 'hit-move') : undefined}
                  opacity={f.elevation > 120 ? 0.75 : 1}
                >
                  <FurnitureSymbol f={f} px={px} />
                  {(isSel || hover === f.id) && (
                    <rect
                      x={-f.width / 2 - 3 * px}
                      y={-f.depth / 2 - 3 * px}
                      width={f.width + 6 * px}
                      height={f.depth + 6 * px}
                      fill="none"
                      stroke="var(--accent)"
                      strokeWidth={(isSel ? 2 : 1) * px}
                      strokeDasharray={isSel ? undefined : `${4 * px} ${3 * px}`}
                      rx={3 * px}
                    />
                  )}
                </g>
              );
            })}
        </g>

        {/* Etykiety pomieszczeń */}
        <g pointerEvents="none">
          {project.rooms.map((r) => {
            const c = polygonCentroid(r.points);
            return (
              <g key={r.id} transform={`translate(${c.x} ${c.y})`}>
                <text className="room-label" y={-fontSize * 0.2} fontSize={fontSize * 1.15} textAnchor="middle" fontWeight={600}>
                  {r.name}
                </text>
                <text className="room-label room-area" y={fontSize * 1.1} fontSize={fontSize} textAnchor="middle">
                  {formatArea(polygonArea(r.points))}
                </text>
              </g>
            );
          })}
        </g>

        {/* Uchwyty zaznaczonego elementu */}
        {selection?.kind === 'furniture' && selected && !(selected as Furniture).locked && tool === 'select' && (
          <FurnitureHandles
            f={selected as Furniture}
            px={px}
            onRotateDown={(e) => {
              e.stopPropagation();
              startDrag(e, { type: 'rotate', id: selected.id, moved: false });
            }}
            onResizeDown={(e) => {
              e.stopPropagation();
              startDrag(e, { type: 'resize', id: selected.id, moved: false });
            }}
          />
        )}
        {selection?.kind === 'wall' && selected && tool === 'select' && (
          <g>
            {(['a', 'b'] as const).map((end) => (
              <circle
                key={end}
                className="handle"
                cx={(selected as Wall)[end].x}
                cy={(selected as Wall)[end].y}
                r={6 * px}
                strokeWidth={2 * px}
                onPointerDown={(e) => onWallEndDown(e, selected as Wall, end)}
              />
            ))}
          </g>
        )}
        {selection?.kind === 'room' && selected && tool === 'select' && (
          <g>
            {(selected as Room).points.map((p, i) => (
              <rect
                key={i}
                className="handle"
                x={p.x - 5 * px}
                y={p.y - 5 * px}
                width={10 * px}
                height={10 * px}
                strokeWidth={2 * px}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  e.stopPropagation();
                  startDrag(e, { type: 'room-vertex', id: selected.id, index: i, moved: false });
                }}
              />
            ))}
          </g>
        )}

        {/* Podgląd narzędzi */}
        <g pointerEvents="none">
          {tool === 'wall' && wallChain.length > 0 && cursor && (
            <>
              <polyline
                points={[...wallChain, cursor].map((p) => `${p.x},${p.y}`).join(' ')}
                fill="none"
                stroke="var(--accent)"
                strokeOpacity={0.55}
                strokeWidth={project.settings.wallThickness}
                strokeLinecap="square"
                strokeLinejoin="miter"
              />
              <LengthLabel a={wallChain[wallChain.length - 1]} b={cursor} px={px} fontSize={fontSize} />
            </>
          )}
          {tool === 'room' && rectStart && cursor && (
            <>
              <rect
                x={Math.min(rectStart.x, cursor.x)}
                y={Math.min(rectStart.y, cursor.y)}
                width={Math.abs(cursor.x - rectStart.x)}
                height={Math.abs(cursor.y - rectStart.y)}
                fill="var(--accent)"
                fillOpacity={0.12}
                stroke="var(--accent)"
                strokeWidth={autoWalls ? project.settings.wallThickness : 2 * px}
                strokeOpacity={0.6}
              />
              <text
                className="tool-label"
                x={(rectStart.x + cursor.x) / 2}
                y={(rectStart.y + cursor.y) / 2}
                fontSize={fontSize * 1.1}
                textAnchor="middle"
                dominantBaseline="middle"
              >
                {formatLength(Math.abs(cursor.x - rectStart.x))} × {formatLength(Math.abs(cursor.y - rectStart.y))}
              </text>
            </>
          )}
          {tool === 'polygon' && polygon.length > 0 && (
            <>
              <polygon
                points={[...polygon, ...(cursor ? [cursor] : [])].map((p) => `${p.x},${p.y}`).join(' ')}
                fill="var(--accent)"
                fillOpacity={0.12}
                stroke="var(--accent)"
                strokeWidth={2 * px}
                strokeDasharray={`${6 * px} ${4 * px}`}
              />
              {polygon.map((p, i) => (
                <circle key={i} cx={p.x} cy={p.y} r={(i === 0 ? 6 : 4) * px} fill={i === 0 ? 'var(--accent)' : '#fff'} stroke="var(--accent)" strokeWidth={2 * px} />
              ))}
              {cursor && <LengthLabel a={polygon[polygon.length - 1]} b={cursor} px={px} fontSize={fontSize} />}
            </>
          )}
          {(tool === 'door' || tool === 'window') && openingPreview && (
            <OpeningPreviewMark preview={openingPreview} kind={tool} px={px} />
          )}
          {tool === 'measure' && measure && (measure.b || cursor) && (
            <MeasureLine a={measure.a} b={measure.b ?? cursor!} px={px} fontSize={fontSize} />
          )}
          {snap && (snap.kind === 'endpoint' || snap.kind === 'wall') && (
            <circle cx={snap.point.x} cy={snap.point.y} r={7 * px} fill="none" stroke="var(--snap)" strokeWidth={2 * px} />
          )}
        </g>
      </svg>

      {/* Nakładki ekranowe */}
      <ScaleBar zoom={view.zoom} />
      <div className="zoom-controls">
        <button type="button" onClick={() => zoomBy(1 / 1.25)} title="Oddal" aria-label="Oddal">
          <Minus size={16} />
        </button>
        <span className="zoom-value">{Math.round(view.zoom * 100)}%</span>
        <button type="button" onClick={() => zoomBy(1.25)} title="Przybliż" aria-label="Przybliż">
          <Plus size={16} />
        </button>
        <button type="button" onClick={fit} title="Dopasuj widok (F)" aria-label="Dopasuj widok">
          <Maximize size={15} />
        </button>
      </div>
      {cursor && (
        <div className="coords">
          x {Math.round(cursor.x)} · y {Math.round(cursor.y)} cm
        </div>
      )}
      <ToolHint tool={tool} drawing={wallChain.length > 0 || polygon.length > 0} />
    </div>
  );
}

// ——————————————————————————————————————————— elementy pomocnicze

function OpeningSymbol({
  o,
  w,
  px,
  selected,
  hovered,
  onPointerDown,
  onHover,
}: {
  o: Opening;
  w: Wall;
  px: number;
  selected: boolean;
  hovered: boolean;
  onPointerDown: (e: ReactPointerEvent) => void;
  onHover: (h: boolean) => void;
}) {
  const len = wallLength(w);
  const ang = (wallAngle(w) * 180) / Math.PI;
  const { start, end } = openingSpan(o, w);
  const width = end - start;
  const t = w.thickness;
  const color = selected ? 'var(--accent)' : hovered ? 'var(--wall-hover)' : 'var(--opening)';
  if (len < 1) return null;

  return (
    <g
      transform={`translate(${w.a.x} ${w.a.y}) rotate(${ang}) translate(${start} 0)`}
      onPointerDown={onPointerDown}
      onPointerEnter={() => onHover(true)}
      onPointerLeave={() => onHover(false)}
      className="hit-move"
    >
      {/* przerwa w ścianie */}
      <rect x={0} y={-t / 2 - 0.5} width={width} height={t + 1} fill="var(--opening-bg)" />
      {o.kind === 'window' ? (
        <>
          <rect x={0} y={-t / 2} width={width} height={t} fill="none" stroke={color} strokeWidth={1.5 * px} />
          <line x1={0} y1={-t / 6} x2={width} y2={-t / 6} stroke={color} strokeWidth={1.5 * px} />
          <line x1={0} y1={t / 6} x2={width} y2={t / 6} stroke={color} strokeWidth={1.5 * px} />
        </>
      ) : (
        (() => {
          // drzwi: skrzydło i łuk otwierania
          const hingeX = o.flipX ? width : 0;
          const dirY = o.flipY ? 1 : -1;
          const y0 = (dirY * t) / 2;
          const leafEndX = hingeX;
          const leafEndY = y0 + dirY * width;
          const arcEndX = o.flipX ? 0 : width;
          const sweep = (o.flipX ? 1 : 0) ^ (o.flipY ? 1 : 0) ? 0 : 1;
          return (
            <>
              <line x1={0} y1={-t / 2} x2={0} y2={t / 2} stroke={color} strokeWidth={2 * px} />
              <line x1={width} y1={-t / 2} x2={width} y2={t / 2} stroke={color} strokeWidth={2 * px} />
              <line x1={hingeX} y1={y0} x2={leafEndX} y2={leafEndY} stroke={color} strokeWidth={2.5 * px} />
              <path
                d={`M ${leafEndX} ${leafEndY} A ${width} ${width} 0 0 ${sweep} ${arcEndX} ${y0}`}
                fill="none"
                stroke={color}
                strokeWidth={1 * px}
                strokeDasharray={`${4 * px} ${3 * px}`}
              />
              {/* niewidoczny obszar kliknięcia dla łuku */}
              <rect x={0} y={Math.min(y0, leafEndY)} width={width} height={Math.abs(leafEndY - y0)} fill="transparent" />
            </>
          );
        })()
      )}
      {selected && (
        <rect x={-2 * px} y={-t / 2 - 3 * px} width={width + 4 * px} height={t + 6 * px} fill="none" stroke="var(--accent)" strokeWidth={2 * px} rx={2 * px} />
      )}
    </g>
  );
}

function OpeningPreviewMark({ preview, kind, px }: { preview: OpeningPreview; kind: 'door' | 'window'; px: number }) {
  const { wall, offset, valid } = preview;
  const width = kind === 'door' ? 90 : 120;
  const ang = (wallAngle(wall) * 180) / Math.PI;
  return (
    <g transform={`translate(${wall.a.x} ${wall.a.y}) rotate(${ang}) translate(${offset - width / 2} 0)`}>
      <rect
        x={0}
        y={-wall.thickness / 2 - 3 * px}
        width={width}
        height={wall.thickness + 6 * px}
        fill={valid ? 'var(--accent)' : 'var(--danger)'}
        fillOpacity={0.35}
        stroke={valid ? 'var(--accent)' : 'var(--danger)'}
        strokeWidth={2 * px}
      />
    </g>
  );
}

function WallDimension({ w, px, fontSize, rooms, zoom }: { w: Wall; px: number; fontSize: number; rooms: Room[]; zoom: number }) {
  const len = wallLength(w);
  // etykieta musi zmieścić się wzdłuż ściany
  if (len * zoom < 70) return null;
  const angle = wallAngle(w);
  const dir = { x: Math.cos(angle), y: Math.sin(angle) };
  const n = { x: -dir.y, y: dir.x };
  const mid = { x: (w.a.x + w.b.x) / 2, y: (w.a.y + w.b.y) / 2 };
  // etykietę umieszczamy po stronie, po której nie ma pomieszczenia (zewnętrzna strona)
  const probe = (s: number) => ({ x: mid.x + n.x * s * (w.thickness / 2 + 20), y: mid.y + n.y * s * (w.thickness / 2 + 20) });
  const inRoom = (p: Vec2) => rooms.some((r) => pointInPoly(p, r.points));
  const inPlus = inRoom(probe(1));
  const inMinus = inRoom(probe(-1));
  // ściany działowe pokazujemy dopiero przy większym przybliżeniu, by nie zaśmiecać rzutu
  if (inPlus && inMinus && zoom < 1.1) return null;
  let side = 1;
  if (inPlus && !inMinus) side = -1;
  const off = w.thickness / 2 + 14 * px;
  const p = { x: mid.x + n.x * off * side, y: mid.y + n.y * off * side };
  let deg = (angle * 180) / Math.PI;
  if (deg > 90 || deg <= -90) deg += 180;
  const label = formatLength(len);
  const tw = label.length * fontSize * 0.58 + 8 * px;
  return (
    <g transform={`translate(${p.x} ${p.y}) rotate(${deg})`}>
      <rect x={-tw / 2} y={-fontSize * 0.75} width={tw} height={fontSize * 1.5} rx={3 * px} className="dim-bg" />
      <text fontSize={fontSize} textAnchor="middle" dominantBaseline="central" className="dim-text">
        {label}
      </text>
    </g>
  );
}

function pointInPoly(p: Vec2, poly: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

function LengthLabel({ a, b, px, fontSize }: { a: Vec2; b: Vec2; px: number; fontSize: number }) {
  const len = dist(a, b);
  if (len < 1) return null;
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const label = `${formatLength(len)}`;
  const tw = label.length * fontSize * 0.6 + 10 * px;
  return (
    <g transform={`translate(${mid.x} ${mid.y - 18 * px})`}>
      <rect x={-tw / 2} y={-fontSize * 0.8} width={tw} height={fontSize * 1.6} rx={4 * px} fill="var(--accent)" />
      <text fontSize={fontSize} textAnchor="middle" dominantBaseline="central" fill="#fff" fontWeight={600}>
        {label}
      </text>
    </g>
  );
}

function MeasureLine({ a, b, px, fontSize }: { a: Vec2; b: Vec2; px: number; fontSize: number }) {
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const n = { x: -Math.sin(ang) * 6 * px, y: Math.cos(ang) * 6 * px };
  return (
    <g>
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--measure)" strokeWidth={2 * px} />
      {[a, b].map((p, i) => (
        <line key={i} x1={p.x - n.x} y1={p.y - n.y} x2={p.x + n.x} y2={p.y + n.y} stroke="var(--measure)" strokeWidth={2 * px} />
      ))}
      <LengthLabel a={a} b={b} px={px} fontSize={fontSize} />
    </g>
  );
}

function FurnitureHandles({
  f,
  px,
  onRotateDown,
  onResizeDown,
}: {
  f: Furniture;
  px: number;
  onRotateDown: (e: ReactPointerEvent) => void;
  onResizeDown: (e: ReactPointerEvent) => void;
}) {
  const rotY = -f.depth / 2 - 26 * px;
  return (
    <g transform={`translate(${f.x} ${f.y}) rotate(${f.rotation})`}>
      <line x1={0} y1={-f.depth / 2 - 3 * px} x2={0} y2={rotY} stroke="var(--accent)" strokeWidth={1.5 * px} />
      <circle className="handle handle-rotate" cx={0} cy={rotY} r={7 * px} strokeWidth={2 * px} onPointerDown={onRotateDown}>
        <title>Obróć (Shift – bez przyciągania co 15°)</title>
      </circle>
      <rect
        className="handle handle-resize"
        x={f.width / 2 - 5 * px}
        y={f.depth / 2 - 5 * px}
        width={10 * px}
        height={10 * px}
        strokeWidth={2 * px}
        onPointerDown={onResizeDown}
      >
        <title>Zmień rozmiar</title>
      </rect>
    </g>
  );
}

function ScaleBar({ zoom }: { zoom: number }) {
  // dobieramy „okrągłą” długość, która ma ok. 80–160 px
  const candidates = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000];
  const cm = candidates.find((c) => c * zoom >= 70) ?? 5000;
  return (
    <div className="scale-bar" aria-hidden>
      <div className="scale-bar-line" style={{ width: cm * zoom }} />
      <span>{formatLength(cm)}</span>
    </div>
  );
}

const HINTS: Record<string, string> = {
  select: 'Kliknij, aby zaznaczyć · przeciągnij tło, by przesuwać widok · kółko myszy – zoom',
  pan: 'Przeciągnij, aby przesuwać widok',
  wall: 'Klikaj kolejne punkty ściany · dwuklik / Enter / Esc – koniec · Shift – kąt co 15° · Alt – bez przyciągania',
  room: 'Przeciągnij, aby narysować prostokątne pomieszczenie',
  polygon: 'Klikaj wierzchołki · kliknij pierwszy punkt lub Enter, aby zamknąć',
  door: 'Kliknij na ścianę, aby wstawić drzwi',
  window: 'Kliknij na ścianę, aby wstawić okno',
  measure: 'Kliknij dwa punkty, aby zmierzyć odległość',
};

function ToolHint({ tool, drawing }: { tool: string; drawing: boolean }) {
  return <div className={`tool-hint ${drawing ? 'active' : ''}`}>{HINTS[tool]}</div>;
}
