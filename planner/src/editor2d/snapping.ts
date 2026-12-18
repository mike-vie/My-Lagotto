import type { Furniture, Project, Vec2, Wall } from '../types';
import { dist, projectOnSegment, rectCorners, snapPoint, wallLength } from '../lib/geometry';

export interface SnapResult {
  point: Vec2;
  /** Rodzaj przyciągnięcia – do podpowiedzi wizualnej. */
  kind: 'endpoint' | 'wall' | 'grid' | 'angle' | 'none';
}

interface SnapOptions {
  project: Project;
  /** Promień przyciągania w cm (zależny od powiększenia). */
  radius: number;
  disabled?: boolean;
  /** Punkty wykluczone (np. przeciągany koniec ściany). */
  exclude?: (p: Vec2) => boolean;
  /** Przyciąganie do krawędzi ścian (nie tylko do końców). */
  toWalls?: boolean;
}

/** Przyciąga punkt do końców ścian, wierzchołków pomieszczeń, ścian i siatki. */
export function snapWorld(raw: Vec2, opts: SnapOptions): SnapResult {
  const { project, radius, disabled, exclude, toWalls = true } = opts;
  if (disabled) return { point: raw, kind: 'none' };

  let best: Vec2 | null = null;
  let bestD = radius;
  const consider = (p: Vec2) => {
    if (exclude?.(p)) return;
    const d = dist(raw, p);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  };
  for (const w of project.walls) {
    consider(w.a);
    consider(w.b);
  }
  for (const r of project.rooms) r.points.forEach(consider);
  if (best) return { point: { ...(best as Vec2) }, kind: 'endpoint' };

  if (toWalls) {
    let bw: Vec2 | null = null;
    let bwd = radius * 0.8;
    for (const w of project.walls) {
      const pr = projectOnSegment(raw, w.a, w.b);
      if (pr.distance < bwd) {
        bwd = pr.distance;
        bw = pr.point;
      }
    }
    if (bw) {
      const p = bw as Vec2;
      return { point: { x: Math.round(p.x), y: Math.round(p.y) }, kind: 'wall' };
    }
  }

  if (project.settings.snapToGrid) return { point: snapPoint(raw, project.settings.gridSize), kind: 'grid' };
  return { point: { x: Math.round(raw.x), y: Math.round(raw.y) }, kind: 'none' };
}

/**
 * Przyciąganie ściany w trakcie rysowania: kąty co 45° (miękko) lub co 15° (z Shift),
 * długość zaokrąglona do siatki.
 */
export function snapWallPoint(start: Vec2, raw: Vec2, opts: SnapOptions & { strictAngle: boolean }): SnapResult {
  const s = snapWorld(raw, { ...opts, toWalls: true });
  if (s.kind === 'endpoint' || s.kind === 'wall' || opts.disabled) return s;
  const dx = raw.x - start.x;
  const dy = raw.y - start.y;
  const len = Math.hypot(dx, dy);
  if (len < 1) return s;
  const ang = Math.atan2(dy, dx);
  const step = opts.strictAngle ? Math.PI / 12 : Math.PI / 4;
  const snapped = Math.round(ang / step) * step;
  if (opts.strictAngle || Math.abs(snapped - ang) < (8 * Math.PI) / 180) {
    const g = opts.project.settings.snapToGrid ? opts.project.settings.gridSize : 1;
    const l = Math.max(g, Math.round(len / g) * g);
    return {
      point: { x: Math.round(start.x + Math.cos(snapped) * l), y: Math.round(start.y + Math.sin(snapped) * l) },
      kind: 'angle',
    };
  }
  return s;
}

interface WallSnapCandidate {
  shift: Vec2;
  gap: number;
  normal: Vec2;
}

/** „Magnetyczne” ściany – dosuwa mebel do lica ściany, jeśli jest równoległy i blisko. */
export function magnetizeFurniture(f: Furniture, pos: Vec2, walls: Wall[], threshold = 14): Vec2 {
  const candidates: WallSnapCandidate[] = [];
  const rot = (f.rotation * Math.PI) / 180;
  for (const w of walls) {
    const len = wallLength(w);
    if (len < 1) continue;
    const dir = { x: (w.b.x - w.a.x) / len, y: (w.b.y - w.a.y) / len };
    const wallAng = Math.atan2(dir.y, dir.x);
    let rel = Math.abs((rot - wallAng) % (Math.PI / 2));
    rel = Math.min(rel, Math.PI / 2 - rel);
    if (rel > 0.03) continue;
    const n = { x: -dir.y, y: dir.x };
    const rx = pos.x - w.a.x;
    const ry = pos.y - w.a.y;
    const side = Math.sign(rx * n.x + ry * n.y);
    if (side === 0) continue;
    const along = rx * dir.x + ry * dir.y;
    const half = Math.max(f.width, f.depth) / 2;
    if (along < -half || along > len + half) continue;
    const corners = rectCorners(pos.x, pos.y, f.width, f.depth, f.rotation);
    let minD = Infinity;
    for (const c of corners) minD = Math.min(minD, side * ((c.x - w.a.x) * n.x + (c.y - w.a.y) * n.y));
    const gap = minD - w.thickness / 2;
    if (Math.abs(gap) < threshold) {
      candidates.push({ shift: { x: -gap * side * n.x, y: -gap * side * n.y }, gap: Math.abs(gap), normal: n });
    }
  }
  if (!candidates.length) return pos;
  candidates.sort((a, b) => a.gap - b.gap);
  const first = candidates[0];
  let out = { x: pos.x + first.shift.x, y: pos.y + first.shift.y };
  const second = candidates.find((c) => Math.abs(c.normal.x * first.normal.x + c.normal.y * first.normal.y) < 0.1);
  if (second) out = { x: out.x + second.shift.x, y: out.y + second.shift.y };
  return out;
}
