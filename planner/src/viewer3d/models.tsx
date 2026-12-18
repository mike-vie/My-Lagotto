import type { ReactElement, ReactNode } from 'react';
import type { Furniture } from '../types';
import { shade } from '../lib/materials';

type V3 = [number, number, number];

interface MatProps {
  c: string;
  r?: number;
  m?: number;
  o?: number;
  e?: string;
  ei?: number;
}

function Mat({ c, r = 0.7, m = 0, o, e, ei }: MatProps) {
  return (
    <meshStandardMaterial
      color={c}
      roughness={r}
      metalness={m}
      transparent={o !== undefined}
      opacity={o ?? 1}
      emissive={e ?? '#000000'}
      emissiveIntensity={ei ?? 0}
    />
  );
}

/** Prostopadłościan: p – środek, s – rozmiar (metry). */
function B({ p, s, c, r, m, o, rot }: { p: V3; s: V3; c: string; r?: number; m?: number; o?: number; rot?: V3 }) {
  return (
    <mesh position={p} rotation={rot} castShadow={o === undefined} receiveShadow>
      <boxGeometry args={s} />
      <Mat c={c} r={r} m={m} o={o} />
    </mesh>
  );
}

/** Walec: p – środek, rt/rb – promienie, h – wysokość. */
function C({ p, rt, rb, h, c, r, m, seg = 24, rot }: { p: V3; rt: number; rb?: number; h: number; c: string; r?: number; m?: number; seg?: number; rot?: V3 }) {
  return (
    <mesh position={p} rotation={rot} castShadow receiveShadow>
      <cylinderGeometry args={[rt, rb ?? rt, h, seg]} />
      <Mat c={c} r={r} m={m} />
    </mesh>
  );
}

function S({ p, rad, c, r, sc }: { p: V3; rad: number; c: string; r?: number; sc?: V3 }) {
  return (
    <mesh position={p} scale={sc} castShadow>
      <sphereGeometry args={[rad, 20, 14]} />
      <Mat c={c} r={r} />
    </mesh>
  );
}

const METAL = '#9aa0a6';
const DARK_METAL = '#3b3f45';
const WHITE = '#f7f7f5';

function legs(W: number, D: number, h: number, inset: number, c: string, rad = 0.02): ReactNode {
  const xs = [-W / 2 + inset, W / 2 - inset];
  const zs = [-D / 2 + inset, D / 2 - inset];
  return xs.flatMap((x) => zs.map((z) => <C key={`${x}-${z}`} p={[x, h / 2, z]} rt={rad} h={h} c={c} seg={10} />));
}

/**
 * Model mebla w lokalnym układzie: środek podstawy w (0,0,0), szerokość wzdłuż X, głębokość wzdłuż Z,
 * tył mebla po stronie -Z. Wymiary w metrach.
 */
export function FurnitureModel({ f, lampsOn }: { f: Furniture; lampsOn: boolean }): ReactElement {
  const W = f.width / 100;
  const D = f.depth / 100;
  const H = f.height / 100;
  const c = f.color;
  const dark = shade(c, -0.25);
  const light = shade(c, 0.2);

  switch (f.type) {
    case 'sofa':
    case 'armchair': {
      const arm = Math.min(W * 0.14, 0.22);
      const seatH = 0.42;
      const backD = D * 0.24;
      const seats = f.type === 'sofa' ? Math.max(1, Math.round((W - 2 * arm) / 0.7)) : 1;
      const sw = (W - 2 * arm) / seats;
      return (
        <group>
          <B p={[0, 0.14, 0]} s={[W, 0.2, D]} c={dark} r={0.9} />
          <B p={[0, (H + 0.1) / 2, -D / 2 + backD / 2]} s={[W, H - 0.1, backD]} c={c} r={0.95} />
          <B p={[-W / 2 + arm / 2, 0.33, 0]} s={[arm, 0.58 - 0.08, D]} c={c} r={0.95} />
          <B p={[W / 2 - arm / 2, 0.33, 0]} s={[arm, 0.58 - 0.08, D]} c={c} r={0.95} />
          {Array.from({ length: seats }, (_, i) => (
            <B key={i} p={[-W / 2 + arm + sw * (i + 0.5), seatH - 0.07, backD / 2 + 0.01]} s={[sw - 0.02, 0.16, D - backD - 0.04]} c={light} r={0.95} />
          ))}
          {legs(W, D, 0.04, 0.06, '#2b2b2b', 0.018)}
        </group>
      );
    }
    case 'sofa-corner': {
      const depthMain = Math.min(0.95, D * 0.55);
      const chaise = Math.min(1.0, W * 0.4);
      return (
        <group>
          <B p={[0, 0.14, -D / 2 + depthMain / 2]} s={[W, 0.2, depthMain]} c={dark} r={0.9} />
          <B p={[W / 2 - chaise / 2, 0.14, depthMain / 2]} s={[chaise, 0.2, D - depthMain]} c={dark} r={0.9} />
          <B p={[0, (H + 0.1) / 2, -D / 2 + 0.12]} s={[W, H - 0.1, 0.24]} c={c} r={0.95} />
          <B p={[-W / 2 + 0.11, 0.33, -D / 2 + depthMain / 2]} s={[0.22, 0.5, depthMain]} c={c} r={0.95} />
          <B p={[0.11 - chaise / 2, 0.35, -D / 2 + 0.24 + (depthMain - 0.24) / 2]} s={[W - chaise - 0.22, 0.16, depthMain - 0.26]} c={light} r={0.95} />
          <B p={[W / 2 - chaise / 2, 0.35, -D / 2 + 0.24 + (D - 0.24) / 2]} s={[chaise - 0.04, 0.16, D - 0.26]} c={light} r={0.95} />
        </group>
      );
    }
    case 'bed-double':
    case 'bed-single': {
      const frameH = 0.32;
      const mattH = 0.22;
      const pillows = f.type === 'bed-double' ? 2 : 1;
      const pw = (W - 0.2 - 0.08 * (pillows - 1)) / pillows;
      return (
        <group>
          <B p={[0, frameH / 2, 0]} s={[W, frameH, D]} c={shade(c, -0.3)} r={0.8} />
          <B p={[0, H / 2 + 0.05, -D / 2 + 0.04]} s={[W, H + 0.1, 0.08]} c={shade(c, -0.3)} r={0.8} />
          <B p={[0, frameH + mattH / 2, 0.02]} s={[W - 0.08, mattH, D - 0.1]} c={WHITE} r={0.95} />
          {Array.from({ length: pillows }, (_, i) => (
            <B key={i} p={[-W / 2 + 0.1 + pw / 2 + i * (pw + 0.08), frameH + mattH + 0.06, -D / 2 + 0.3]} s={[pw, 0.12, 0.38]} c="#ffffff" r={1} />
          ))}
          <B p={[0, frameH + mattH + 0.02, D * 0.12]} s={[W - 0.04, 0.06, D * 0.68]} c={c} r={1} />
        </group>
      );
    }
    case 'wardrobe': {
      const doors = Math.max(2, Math.round(W / 0.5));
      const dw = W / doors;
      return (
        <group>
          <B p={[0, H / 2, 0]} s={[W, H, D]} c={c} r={0.55} />
          {Array.from({ length: doors }, (_, i) => (
            <group key={i}>
              <B p={[-W / 2 + dw * (i + 0.5), H / 2 + 0.03, D / 2 + 0.005]} s={[dw - 0.008, H - 0.1, 0.012]} c={light} r={0.5} />
              <B p={[-W / 2 + dw * (i + 0.5) + (i % 2 ? -1 : 1) * (dw / 2 - 0.05), H * 0.52, D / 2 + 0.02]} s={[0.015, 0.25, 0.02]} c={METAL} m={0.8} r={0.3} />
            </group>
          ))}
        </group>
      );
    }
    case 'bookshelf': {
      const shelves = Math.max(3, Math.round(H / 0.38));
      const t = 0.02;
      const books: ReactNode[] = [];
      const palette = ['#b5654a', '#3f5f8a', '#c9a227', '#5d7d5a', '#8c4a6b', '#e5d0c4', '#2f3640'];
      for (let sIdx = 0; sIdx < shelves; sIdx++) {
        const y = t + (sIdx * (H - t)) / shelves;
        let x = -W / 2 + t + 0.02;
        let k = sIdx * 3;
        while (x < W / 2 - 0.12 && (sIdx + k) % 7 !== 6) {
          const bw = 0.025 + ((k * 37) % 5) * 0.006;
          const bh = Math.min((H - t) / shelves - 0.05, 0.2 + ((k * 13) % 7) * 0.015);
          books.push(<B key={`${sIdx}-${k}`} p={[x + bw / 2, y + bh / 2, 0.01]} s={[bw, bh, D * 0.75]} c={palette[k % palette.length]} r={0.8} />);
          x += bw + 0.003;
          k++;
          if (x > W / 2 - 0.3 && k % 4 === 0) break;
        }
      }
      return (
        <group>
          <B p={[-W / 2 + t / 2, H / 2, 0]} s={[t, H, D]} c={c} />
          <B p={[W / 2 - t / 2, H / 2, 0]} s={[t, H, D]} c={c} />
          <B p={[0, H / 2, -D / 2 + 0.005]} s={[W, H, 0.01]} c={shade(c, -0.1)} />
          {Array.from({ length: shelves + 1 }, (_, i) => (
            <B key={i} p={[0, t / 2 + (i * (H - t)) / shelves, 0]} s={[W - 2 * t, t, D]} c={c} />
          ))}
          {books}
        </group>
      );
    }
    case 'coffee-table':
      return (
        <group>
          <B p={[0, H - 0.02, 0]} s={[W, 0.04, D]} c={c} r={0.5} />
          <B p={[0, 0.12, 0]} s={[W - 0.1, 0.02, D - 0.1]} c={dark} r={0.6} />
          {legs(W, D, H - 0.04, 0.04, dark, 0.02)}
        </group>
      );
    case 'dining-table':
    case 'desk':
      return (
        <group>
          <B p={[0, H - 0.02, 0]} s={[W, 0.04, D]} c={c} r={0.45} />
          {legs(W, D, H - 0.04, 0.05, f.type === 'desk' ? METAL : dark, 0.025)}
          {f.type === 'desk' && (
            <>
              <B p={[0, H + 0.2, -D / 2 + 0.12]} s={[0.55, 0.32, 0.02]} c="#111" r={0.2} />
              <B p={[0, H + 0.04, -D / 2 + 0.15]} s={[0.06, 0.08, 0.06]} c={DARK_METAL} />
              <B p={[0, H + 0.01, 0.05]} s={[0.42, 0.015, 0.14]} c="#2b2b2b" />
            </>
          )}
        </group>
      );
    case 'round-table':
      return (
        <group>
          <C p={[0, H - 0.02, 0]} rt={W / 2} h={0.04} c={c} r={0.45} seg={40} />
          <C p={[0, (H - 0.04) / 2, 0]} rt={0.05} h={H - 0.04} c={dark} />
          <C p={[0, 0.02, 0]} rt={W * 0.22} h={0.04} c={dark} />
        </group>
      );
    case 'chair': {
      const seatH = 0.46;
      return (
        <group>
          <B p={[0, seatH, 0.02]} s={[W, 0.04, D - 0.04]} c={c} r={0.6} />
          {legs(W, D - 0.04, seatH - 0.02, 0.03, dark, 0.015)}
          <B p={[0, (seatH + H) / 2, -D / 2 + 0.03]} s={[W, H - seatH, 0.03]} c={c} r={0.6} />
        </group>
      );
    }
    case 'bar-stool':
      return (
        <group>
          <C p={[0, H - 0.03, 0]} rt={W / 2} h={0.06} c={c} r={0.7} />
          <C p={[0, (H - 0.06) / 2, 0]} rt={0.025} h={H - 0.06} c={METAL} m={0.8} r={0.3} />
          <C p={[0, 0.01, 0]} rt={W * 0.4} h={0.02} c={METAL} m={0.8} r={0.3} />
          <mesh position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[W * 0.32, 0.01, 8, 24]} />
            <Mat c={METAL} m={0.8} r={0.3} />
          </mesh>
        </group>
      );
    case 'office-chair':
      return (
        <group>
          <C p={[0, 0.48, 0]} rt={W * 0.4} h={0.08} c={c} r={0.9} />
          <B p={[0, 0.85, -D / 2 + 0.08]} s={[W * 0.75, 0.55, 0.06]} c={c} r={0.9} rot={[0.12, 0, 0]} />
          <C p={[0, 0.27, 0]} rt={0.025} h={0.38} c={METAL} m={0.8} r={0.3} />
          {Array.from({ length: 5 }, (_, i) => {
            const a = (i / 5) * Math.PI * 2;
            return <B key={i} p={[Math.cos(a) * 0.15, 0.05, Math.sin(a) * 0.15]} s={[0.3, 0.025, 0.04]} c={DARK_METAL} rot={[0, -a, 0]} />;
          })}
        </group>
      );
    case 'tv-stand': {
      const tvW = Math.min(W * 0.8, 1.45);
      const tvH = tvW * 0.56;
      return (
        <group>
          <B p={[0, H / 2 + 0.05, 0]} s={[W, H - 0.1, D]} c={c} r={0.5} />
          {legs(W, D, 0.1, 0.05, DARK_METAL, 0.015)}
          <B p={[-W / 4, H / 2 + 0.05, D / 2 + 0.003]} s={[W / 2 - 0.01, H - 0.12, 0.006]} c={light} r={0.5} />
          <B p={[0, H + 0.04, 0]} s={[0.3, 0.02, 0.2]} c={DARK_METAL} />
          <B p={[0, H + 0.1, 0]} s={[0.05, 0.12, 0.04]} c={DARK_METAL} />
          <B p={[0, H + 0.16 + tvH / 2, 0]} s={[tvW, tvH, 0.04]} c="#111111" r={0.25} />
          <mesh position={[0, H + 0.16 + tvH / 2, 0.021]}>
            <planeGeometry args={[tvW - 0.02, tvH - 0.02]} />
            <meshStandardMaterial color="#1b2a3a" roughness={0.1} metalness={0.3} emissive="#203448" emissiveIntensity={0.35} />
          </mesh>
        </group>
      );
    }
    case 'rug':
      return (
        <mesh position={[0, 0.006, 0]} receiveShadow>
          <boxGeometry args={[W, 0.012, D]} />
          <Mat c={c} r={1} />
        </mesh>
      );
    case 'sideboard':
    case 'dresser':
    case 'nightstand':
    case 'filing-cabinet': {
      const drawers = f.type === 'sideboard' ? 1 : Math.max(2, Math.round(H / 0.22));
      const cols = f.type === 'sideboard' ? Math.max(2, Math.round(W / 0.45)) : 1;
      const base = f.type === 'filing-cabinet' ? 0.04 : 0.08;
      const bodyH = H - base;
      return (
        <group>
          <B p={[0, base + bodyH / 2, 0]} s={[W, bodyH, D]} c={c} r={0.55} />
          {legs(W, D, base, 0.04, dark, 0.015)}
          {Array.from({ length: drawers }, (_, i) =>
            Array.from({ length: cols }, (_, j) => {
              const dh = bodyH / drawers;
              const dw = W / cols;
              return (
                <group key={`${i}-${j}`}>
                  <B p={[-W / 2 + dw * (j + 0.5), base + dh * (i + 0.5), D / 2 + 0.004]} s={[dw - 0.01, dh - 0.01, 0.008]} c={light} r={0.5} />
                  <B p={[-W / 2 + dw * (j + 0.5), base + dh * (i + 0.5) + (f.type === 'sideboard' ? 0 : dh * 0.2), D / 2 + 0.014]} s={[Math.min(0.12, dw * 0.4), 0.012, 0.012]} c={METAL} m={0.8} r={0.3} />
                </group>
              );
            }),
          )}
        </group>
      );
    }
    case 'kitchen-cabinet':
    case 'kitchen-sink':
    case 'stove':
    case 'kitchen-island': {
      const top = 0.04;
      const plinth = 0.1;
      const body = H - top - plinth;
      const counterColor = f.type === 'kitchen-island' ? '#e8e6e1' : '#3b3b3b';
      return (
        <group>
          <B p={[0, plinth / 2, 0.03]} s={[W - 0.02, plinth, D - 0.08]} c="#2b2b2b" />
          <B p={[0, plinth + body / 2, 0]} s={[W, body, D - 0.02]} c={c} r={0.4} />
          <B p={[0, H - top / 2, 0.01]} s={[W, top, D]} c={counterColor} r={0.35} />
          {f.type !== 'stove' && (
            <B p={[0, plinth + body - 0.06, D / 2 - 0.005]} s={[Math.min(W * 0.5, 0.3), 0.012, 0.02]} c={METAL} m={0.8} r={0.3} />
          )}
          {f.type === 'kitchen-sink' && (
            <>
              <B p={[0, H - 0.005, 0.02]} s={[W * 0.7, 0.012, D * 0.6]} c="#b8bec4" m={0.9} r={0.25} />
              <C p={[0, H + 0.12, -D / 2 + 0.1]} rt={0.015} h={0.25} c={METAL} m={0.9} r={0.2} />
              <B p={[0, H + 0.24, -D / 2 + 0.17]} s={[0.025, 0.025, 0.16]} c={METAL} m={0.9} r={0.2} />
            </>
          )}
          {f.type === 'stove' && (
            <>
              <B p={[0, H - 0.001, 0.01]} s={[W - 0.04, 0.008, D - 0.06]} c="#111" r={0.1} m={0.2} />
              {[
                [-1, -1],
                [1, -1],
                [-1, 1],
                [1, 1],
              ].map(([sx, sz], i) => (
                <mesh key={i} position={[(sx * W) / 4.4, H + 0.005, (sz * D) / 4.6]} rotation={[-Math.PI / 2, 0, 0]}>
                  <ringGeometry args={[0.05, 0.075, 32]} />
                  <meshStandardMaterial color="#666" />
                </mesh>
              ))}
              <B p={[0, plinth + body * 0.45, D / 2 - 0.005]} s={[W - 0.08, body * 0.6, 0.012]} c="#1a1a1a" r={0.1} m={0.4} />
              <B p={[0, plinth + body * 0.82, D / 2 + 0.01]} s={[W - 0.12, 0.015, 0.02]} c={METAL} m={0.9} r={0.2} />
            </>
          )}
        </group>
      );
    }
    case 'wall-cabinet':
      return (
        <group>
          <B p={[0, H / 2, 0]} s={[W, H, D]} c={c} r={0.4} />
          <B p={[0, 0.05, D / 2 + 0.006]} s={[Math.min(0.3, W * 0.5), 0.012, 0.012]} c={METAL} m={0.8} r={0.3} />
        </group>
      );
    case 'fridge':
      return (
        <group>
          <B p={[0, H / 2, 0]} s={[W, H, D]} c={c} r={0.25} m={0.3} />
          <B p={[0, H * 0.68, D / 2 + 0.002]} s={[W - 0.01, 0.006, 0.006]} c="#888" />
          <B p={[-W / 2 + 0.06, H * 0.82, D / 2 + 0.025]} s={[0.02, 0.3, 0.025]} c={METAL} m={0.9} r={0.2} />
          <B p={[-W / 2 + 0.06, H * 0.5, D / 2 + 0.025]} s={[0.02, 0.25, 0.025]} c={METAL} m={0.9} r={0.2} />
        </group>
      );
    case 'bathtub':
      return (
        <group>
          <B p={[0, H / 2, 0]} s={[W, H, D]} c={c} r={0.2} />
          <mesh position={[0, H - 0.18, 0]} scale={[1, 0.6, 1]}>
            <boxGeometry args={[W - 0.14, 0.3, D - 0.14]} />
            <meshStandardMaterial color="#e5eef2" roughness={0.15} />
          </mesh>
          <B p={[0, H - 0.04, 0]} s={[W - 0.15, 0.005, D - 0.15]} c="#bfe0ee" o={0.5} r={0.05} />
          <C p={[-W / 2 + 0.12, H + 0.08, 0]} rt={0.015} h={0.16} c={METAL} m={0.9} r={0.2} />
        </group>
      );
    case 'shower':
      return (
        <group>
          <B p={[0, 0.04, 0]} s={[W, 0.08, D]} c={c} r={0.2} />
          <B p={[0, H / 2, D / 2 - 0.005]} s={[W, H - 0.1, 0.01]} c="#cfe8f2" o={0.28} r={0.05} />
          <B p={[W / 2 - 0.005, H / 2, 0]} s={[0.01, H - 0.1, D]} c="#cfe8f2" o={0.28} r={0.05} />
          <C p={[-W / 2 + 0.06, H * 0.55, -D / 2 + 0.05]} rt={0.012} h={H * 0.9} c={METAL} m={0.9} r={0.2} />
          <C p={[-W / 2 + 0.14, H - 0.05, -D / 2 + 0.14]} rt={0.1} h={0.02} c={METAL} m={0.9} r={0.2} />
        </group>
      );
    case 'toilet':
      return (
        <group>
          <B p={[0, H - 0.2, -D / 2 + 0.09]} s={[W, 0.4, 0.18]} c={c} r={0.15} />
          <mesh position={[0, 0.2, 0.05]} scale={[W / 2, 0.2, (D - 0.18) / 2]} castShadow>
            <cylinderGeometry args={[1, 0.75, 2, 28]} />
            <meshStandardMaterial color={c} roughness={0.15} />
          </mesh>
          <mesh position={[0, 0.41, 0.05]} scale={[W / 2, 1, (D - 0.18) / 2]}>
            <cylinderGeometry args={[1, 1, 0.025, 28]} />
            <meshStandardMaterial color={c} roughness={0.2} />
          </mesh>
        </group>
      );
    case 'washbasin':
      return (
        <group>
          <B p={[0, (H - 0.15) / 2 + 0.1, -0.01]} s={[W, H - 0.25, D - 0.02]} c={c} r={0.5} />
          <B p={[0, H - 0.07, 0]} s={[W, 0.14, D]} c={WHITE} r={0.15} />
          <mesh position={[0, H - 0.005, 0.02]} scale={[W * 0.3, 1, D * 0.3]}>
            <cylinderGeometry args={[1, 1, 0.01, 28]} />
            <meshStandardMaterial color="#dde7ec" roughness={0.1} />
          </mesh>
          <C p={[0, H + 0.08, -D / 2 + 0.06]} rt={0.012} h={0.16} c={METAL} m={0.9} r={0.2} />
          <B p={[0, H + 0.6, -D / 2 + 0.01]} s={[W * 0.8, 0.7, 0.02]} c="#cfe3ee" r={0.02} m={0.9} />
        </group>
      );
    case 'washing-machine':
      return (
        <group>
          <B p={[0, H / 2, 0]} s={[W, H, D]} c={c} r={0.3} />
          <mesh position={[0, H * 0.45, D / 2 + 0.005]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[W * 0.3, W * 0.3, 0.02, 32]} />
            <meshStandardMaterial color="#8fa3ad" roughness={0.1} metalness={0.4} />
          </mesh>
          <B p={[0, H - 0.07, D / 2 + 0.003]} s={[W - 0.04, 0.08, 0.006]} c="#dde1e4" />
        </group>
      );
    case 'plant':
      return (
        <group>
          <C p={[0, 0.17, 0]} rt={W * 0.32} rb={W * 0.25} h={0.34} c="#c9b8a6" r={0.8} />
          <C p={[0, 0.34, 0]} rt={W * 0.3} h={0.01} c="#4a3527" />
          <C p={[0, 0.34 + (H - 0.34) * 0.3, 0]} rt={0.015} h={(H - 0.34) * 0.6} c="#4a3527" seg={8} />
          <S p={[0, 0.34 + (H - 0.34) * 0.62, 0]} rad={W * 0.45} c={c} r={0.9} sc={[1, (H - 0.34) / W, 1]} />
          <S p={[W * 0.15, 0.34 + (H - 0.34) * 0.4, W * 0.1]} rad={W * 0.28} c={shade(c, 0.12)} r={0.9} />
        </group>
      );
    case 'floor-lamp':
      return (
        <group>
          <C p={[0, 0.015, 0]} rt={W * 0.4} h={0.03} c={c} m={0.6} r={0.4} />
          <C p={[0, H / 2, 0]} rt={0.012} h={H} c={c} m={0.6} r={0.4} />
          <mesh position={[0, H - 0.12, 0]}>
            <cylinderGeometry args={[W * 0.3, W * 0.5, 0.28, 28, 1, true]} />
            <meshStandardMaterial color="#f3ead6" side={2} emissive="#ffd89a" emissiveIntensity={lampsOn ? 0.9 : 0.05} roughness={0.9} />
          </mesh>
          {lampsOn && <pointLight position={[0, H - 0.2, 0]} intensity={2.2} distance={5} decay={1.6} color="#ffd8a0" />}
        </group>
      );
    case 'pendant-lamp':
      return (
        <group>
          <C p={[0, H + 0.5, 0]} rt={0.004} h={1} c="#222" seg={6} />
          <mesh position={[0, H / 2, 0]}>
            <cylinderGeometry args={[0.04, W / 2, H, 32, 1, true]} />
            <meshStandardMaterial color={c} side={2} metalness={0.5} roughness={0.35} emissive="#ffd89a" emissiveIntensity={lampsOn ? 0.25 : 0} />
          </mesh>
          <S p={[0, 0.06, 0]} rad={0.05} c="#fff7e0" />
          {lampsOn && <pointLight position={[0, -0.05, 0]} intensity={2.8} distance={6} decay={1.5} color="#ffdcaa" />}
        </group>
      );
    case 'mirror':
      return (
        <group>
          <B p={[0, H / 2, 0]} s={[W, H, D]} c={c} r={0.6} />
          <B p={[0, H / 2, D / 2 + 0.002]} s={[W - 0.06, H - 0.06, 0.004]} c="#dfeaf0" m={1} r={0.02} />
        </group>
      );
    default:
      return <B p={[0, H / 2, 0]} s={[W, H, D]} c={c} />;
  }
}
