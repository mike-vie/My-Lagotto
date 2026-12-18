import type { Opening, Vec2, Wall } from '../types';

export const uid = (prefix = 'id'): string =>
  `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`;

export const dist = (a: Vec2, b: Vec2): number => Math.hypot(b.x - a.x, b.y - a.y);

export const add = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, y: a.y - b.y });
export const scale = (a: Vec2, s: number): Vec2 => ({ x: a.x * s, y: a.y * s });
export const lerp = (a: Vec2, b: Vec2, t: number): Vec2 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
export const samePoint = (a: Vec2, b: Vec2, eps = 0.5): boolean => Math.abs(a.x - b.x) < eps && Math.abs(a.y - b.y) < eps;

export const snapValue = (v: number, step: number): number => Math.round(v / step) * step;
export const snapPoint = (p: Vec2, step: number): Vec2 => ({ x: snapValue(p.x, step), y: snapValue(p.y, step) });

export const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));

export const wallLength = (w: Wall): number => dist(w.a, w.b);

/** Kąt ściany w radianach (od osi X w układzie 2D, oś Y w dół). */
export const wallAngle = (w: Wall): number => Math.atan2(w.b.y - w.a.y, w.b.x - w.a.x);

export interface Projection {
  point: Vec2;
  t: number;
  distance: number;
}

/** Rzut punktu na odcinek. */
export function projectOnSegment(p: Vec2, a: Vec2, b: Vec2): Projection {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  t = clamp(t, 0, 1);
  const point = { x: a.x + dx * t, y: a.y + dy * t };
  return { point, t, distance: dist(p, point) };
}

/** Pole wielokąta (wzór Gaussa), w jednostkach^2. */
export function polygonArea(points: Vec2[]): number {
  let s = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const q = points[(i + 1) % points.length];
    s += p.x * q.y - q.x * p.y;
  }
  return Math.abs(s) / 2;
}

export function polygonPerimeter(points: Vec2[]): number {
  let s = 0;
  for (let i = 0; i < points.length; i++) s += dist(points[i], points[(i + 1) % points.length]);
  return s;
}

/** Środek ciężkości wielokąta – dobry punkt dla etykiety. */
export function polygonCentroid(points: Vec2[]): Vec2 {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const q = points[(i + 1) % points.length];
    const f = p.x * q.y - q.x * p.y;
    a += f;
    cx += (p.x + q.x) * f;
    cy += (p.y + q.y) * f;
  }
  if (Math.abs(a) < 1e-6) {
    const n = points.length || 1;
    return { x: points.reduce((s, p) => s + p.x, 0) / n, y: points.reduce((s, p) => s + p.y, 0) / n };
  }
  return { x: cx / (3 * a), y: cy / (3 * a) };
}

export function pointInPolygon(p: Vec2, poly: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    if (yi > p.y !== yj > p.y && p.x < ((xj - xi) * (p.y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Narożniki prostokąta mebla po obrocie. */
export function rectCorners(cx: number, cy: number, w: number, d: number, rotationDeg: number): Vec2[] {
  const r = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  return [
    [-w / 2, -d / 2],
    [w / 2, -d / 2],
    [w / 2, d / 2],
    [-w / 2, d / 2],
  ].map(([x, y]) => ({ x: cx + x * cos - y * sin, y: cy + x * sin + y * cos }));
}

/** Przyciąganie kąta odcinka do wielokrotności `stepDeg`. */
export function snapAngle(from: Vec2, to: Vec2, stepDeg: number): Vec2 {
  const len = dist(from, to);
  const ang = Math.atan2(to.y - from.y, to.x - from.x);
  const step = (stepDeg * Math.PI) / 180;
  const snapped = Math.round(ang / step) * step;
  return { x: from.x + Math.cos(snapped) * len, y: from.y + Math.sin(snapped) * len };
}

/** Zakres (t0..t1) otworu na ścianie, z ograniczeniem do długości ściany. */
export function openingSpan(o: Opening, w: Wall): { start: number; end: number } {
  const len = wallLength(w);
  const start = clamp(o.offset - o.width / 2, 0, len);
  const end = clamp(o.offset + o.width / 2, 0, len);
  return { start, end };
}

export function boundsOf(points: Vec2[]): { minX: number; minY: number; maxX: number; maxY: number } | null {
  if (!points.length) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  return { minX, minY, maxX, maxY };
}

export const formatLength = (cm: number): string => (cm >= 100 ? `${(cm / 100).toFixed(2)} m` : `${Math.round(cm)} cm`);
export const formatArea = (cm2: number): string => `${(cm2 / 10000).toFixed(2)} m²`;
