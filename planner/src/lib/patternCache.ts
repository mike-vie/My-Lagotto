import { drawFloorPattern, getFloorMaterial } from './materials';

const urlCache = new Map<string, string>();
const canvasCache = new Map<string, HTMLCanvasElement>();

/** Kanwa z wzorem podłogi (współdzielona między widokiem 2D, 3D i miniaturami). */
export function floorCanvas(id: string, size = 512): HTMLCanvasElement {
  const key = `${id}@${size}`;
  let c = canvasCache.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    if (ctx) drawFloorPattern(ctx, getFloorMaterial(id), size);
    canvasCache.set(key, c);
  }
  return c;
}

export function floorPatternUrl(id: string): string {
  let u = urlCache.get(id);
  if (!u) {
    u = floorCanvas(id, 256).toDataURL('image/jpeg', 0.85);
    urlCache.set(id, u);
  }
  return u;
}
