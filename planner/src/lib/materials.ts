export type FloorPattern = 'planks' | 'parquet' | 'tiles' | 'smallTiles' | 'carpet' | 'concrete' | 'marble';

export interface FloorMaterial {
  id: string;
  name: string;
  pattern: FloorPattern;
  base: string;
  accent: string;
  /** Szacunkowa cena za m² (PLN) – do kosztorysu. */
  pricePerM2: number;
  roughness: number;
}

export const FLOOR_MATERIALS: FloorMaterial[] = [
  { id: 'oak', name: 'Dąb – deski', pattern: 'planks', base: '#c89b6d', accent: '#a87c50', pricePerM2: 180, roughness: 0.65 },
  { id: 'walnut', name: 'Orzech – deski', pattern: 'planks', base: '#7a5236', accent: '#5e3d26', pricePerM2: 260, roughness: 0.6 },
  { id: 'parquet', name: 'Parkiet – kosteczka', pattern: 'parquet', base: '#d2a877', accent: '#b0865a', pricePerM2: 290, roughness: 0.6 },
  { id: 'tiles-white', name: 'Płytki białe 60×60', pattern: 'tiles', base: '#eceae6', accent: '#cfcac2', pricePerM2: 140, roughness: 0.3 },
  { id: 'tiles-grey', name: 'Płytki szare 60×60', pattern: 'tiles', base: '#9a9a98', accent: '#7c7c7a', pricePerM2: 150, roughness: 0.35 },
  { id: 'mosaic', name: 'Mozaika łazienkowa', pattern: 'smallTiles', base: '#a9c7cf', accent: '#86a9b2', pricePerM2: 210, roughness: 0.25 },
  { id: 'marble', name: 'Marmur', pattern: 'marble', base: '#f1efec', accent: '#b9b4ad', pricePerM2: 420, roughness: 0.15 },
  { id: 'carpet', name: 'Wykładzina', pattern: 'carpet', base: '#8d8fa3', accent: '#7d7f93', pricePerM2: 90, roughness: 0.95 },
  { id: 'concrete', name: 'Beton dekoracyjny', pattern: 'concrete', base: '#b6b3ad', accent: '#9e9b95', pricePerM2: 230, roughness: 0.8 },
];

export const getFloorMaterial = (id: string): FloorMaterial =>
  FLOOR_MATERIALS.find((m) => m.id === id) ?? FLOOR_MATERIALS[0];

export const WALL_COLORS = ['#f5f3ef', '#e9e4da', '#d9d2c5', '#c9d4cf', '#bfcbd8', '#e5d0c4', '#4a4f57', '#2f3640'];

export const FURNITURE_COLORS = [
  '#f4f1ea', '#d9d2c5', '#a68a6d', '#7a5236', '#3d3d3d', '#6b7b8c',
  '#3f5f8a', '#5d7d5a', '#b5654a', '#c9a227', '#8c4a6b', '#1f2430',
];

/** Rysuje wzór podłogi na kanwie – używane jako tekstura 3D i miniatura w UI. */
export function drawFloorPattern(ctx: CanvasRenderingContext2D, m: FloorMaterial, size: number): void {
  const rand = mulberry32(hash(m.id));
  ctx.fillStyle = m.base;
  ctx.fillRect(0, 0, size, size);

  switch (m.pattern) {
    case 'planks': {
      const rows = 8;
      const h = size / rows;
      for (let r = 0; r < rows; r++) {
        let x = -rand() * size * 0.5;
        while (x < size) {
          const len = size * (0.35 + rand() * 0.4);
          ctx.fillStyle = shade(m.base, (rand() - 0.5) * 0.16);
          ctx.fillRect(x, r * h, len, h);
          // słoje
          ctx.strokeStyle = withAlpha(m.accent, 0.35);
          ctx.lineWidth = 1;
          for (let g = 0; g < 4; g++) {
            const gy = r * h + rand() * h;
            ctx.beginPath();
            ctx.moveTo(x, gy);
            ctx.bezierCurveTo(x + len * 0.3, gy + (rand() - 0.5) * 6, x + len * 0.6, gy + (rand() - 0.5) * 6, x + len, gy);
            ctx.stroke();
          }
          ctx.fillStyle = withAlpha(m.accent, 0.9);
          ctx.fillRect(x, r * h, 2, h);
          x += len;
        }
        ctx.fillStyle = withAlpha(m.accent, 0.9);
        ctx.fillRect(0, r * h, size, 2);
      }
      break;
    }
    case 'parquet': {
      // kosteczka – bloki z naprzemiennie ułożonymi klepkami (bezszwowo powtarzalna)
      const blocks = 4;
      const bs = size / blocks;
      const strips = 3;
      for (let i = 0; i < blocks; i++) {
        for (let j = 0; j < blocks; j++) {
          const horizontal = (i + j) % 2 === 0;
          for (let k = 0; k < strips; k++) {
            ctx.fillStyle = shade(m.base, (rand() - 0.5) * 0.2);
            const sw = bs / strips;
            if (horizontal) ctx.fillRect(i * bs, j * bs + k * sw, bs, sw);
            else ctx.fillRect(i * bs + k * sw, j * bs, sw, bs);
            ctx.strokeStyle = withAlpha(m.accent, 0.9);
            ctx.lineWidth = 1.5;
            if (horizontal) ctx.strokeRect(i * bs, j * bs + k * sw, bs, sw);
            else ctx.strokeRect(i * bs + k * sw, j * bs, sw, bs);
          }
        }
      }
      break;
    }
    case 'tiles':
    case 'smallTiles': {
      const n = m.pattern === 'tiles' ? 4 : 12;
      const s = size / n;
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          ctx.fillStyle = shade(m.base, (rand() - 0.5) * (m.pattern === 'tiles' ? 0.05 : 0.14));
          ctx.fillRect(i * s, j * s, s, s);
        }
      }
      ctx.strokeStyle = m.accent;
      ctx.lineWidth = m.pattern === 'tiles' ? 3 : 2;
      for (let i = 0; i <= n; i++) {
        ctx.beginPath();
        ctx.moveTo(i * s, 0);
        ctx.lineTo(i * s, size);
        ctx.moveTo(0, i * s);
        ctx.lineTo(size, i * s);
        ctx.stroke();
      }
      break;
    }
    case 'carpet': {
      for (let i = 0; i < size * size * 0.15; i++) {
        ctx.fillStyle = shade(m.base, (rand() - 0.5) * 0.25);
        ctx.fillRect(rand() * size, rand() * size, 2, 2);
      }
      break;
    }
    case 'concrete': {
      for (let i = 0; i < 400; i++) {
        const r = rand() * size * 0.08;
        ctx.fillStyle = withAlpha(shade(m.base, (rand() - 0.5) * 0.2), 0.25);
        ctx.beginPath();
        ctx.arc(rand() * size, rand() * size, r, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < 1500; i++) {
        ctx.fillStyle = withAlpha(m.accent, 0.4);
        ctx.fillRect(rand() * size, rand() * size, 1.5, 1.5);
      }
      break;
    }
    case 'marble': {
      ctx.lineCap = 'round';
      for (let v = 0; v < 14; v++) {
        ctx.strokeStyle = withAlpha(m.accent, 0.15 + rand() * 0.35);
        ctx.lineWidth = 0.5 + rand() * 2.5;
        let x = rand() * size;
        let y = 0;
        ctx.beginPath();
        ctx.moveTo(x, y);
        while (y < size) {
          x += (rand() - 0.5) * 40;
          y += 10 + rand() * 30;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      const n = 2;
      ctx.strokeStyle = withAlpha(m.accent, 0.5);
      ctx.lineWidth = 2;
      for (let i = 0; i <= n; i++) {
        ctx.beginPath();
        ctx.moveTo((i * size) / n, 0);
        ctx.lineTo((i * size) / n, size);
        ctx.moveTo(0, (i * size) / n);
        ctx.lineTo(size, (i * size) / n);
        ctx.stroke();
      }
      break;
    }
  }
}

/** Rozmiar w cm, który pokrywa jedno powtórzenie tekstury. */
export const patternRepeatCm = (m: FloorMaterial): number => {
  switch (m.pattern) {
    case 'tiles':
      return 240;
    case 'smallTiles':
      return 60;
    case 'marble':
      return 240;
    case 'parquet':
      return 160;
    case 'planks':
      return 160;
    default:
      return 200;
  }
};

// ——— pomocnicze ———

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function mulberry32(a: number): () => number {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shade(hex: string, amount: number): string {
  const { r, g, b } = hexToRgb(hex);
  const f = (c: number) => Math.round(clamp255(amount >= 0 ? c + (255 - c) * amount : c * (1 + amount)));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

export function withAlpha(color: string, a: number): string {
  if (color.startsWith('rgb(')) return color.replace('rgb(', 'rgba(').replace(')', `,${a})`);
  const { r, g, b } = hexToRgb(color);
  return `rgba(${r},${g},${b},${a})`;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const h = hex.replace('#', '');
  const v = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(v, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

const clamp255 = (v: number) => Math.max(0, Math.min(255, v));
