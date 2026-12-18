import { useMemo } from 'react';
import * as THREE from 'three';
import type { Opening, Room, Wall } from '../types';
import { openingSpan, wallAngle, wallLength } from '../lib/geometry';
import { getFloorMaterial, patternRepeatCm } from '../lib/materials';
import { floorCanvas } from '../lib/patternCache';

const textureCache = new Map<string, THREE.CanvasTexture>();

function floorTexture(id: string): THREE.CanvasTexture {
  let t = textureCache.get(id);
  if (!t) {
    t = new THREE.CanvasTexture(floorCanvas(id, 512));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    const rep = 100 / patternRepeatCm(getFloorMaterial(id));
    t.repeat.set(rep, rep);
    textureCache.set(id, t);
  }
  return t;
}

export function Floor({ room, selected, onSelect }: { room: Room; selected: boolean; onSelect: () => void }) {
  const geometry = useMemo(() => {
    const shape = new THREE.Shape(room.points.map((p) => new THREE.Vector2(p.x / 100, -p.y / 100)));
    return new THREE.ShapeGeometry(shape);
  }, [room.points]);
  const mat = getFloorMaterial(room.floor);
  return (
    <mesh
      geometry={geometry}
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, 0.002, 0]}
      receiveShadow
      onPointerDown={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      <meshStandardMaterial
        map={floorTexture(room.floor)}
        roughness={mat.roughness}
        emissive={selected ? '#4f46e5' : '#000000'}
        emissiveIntensity={selected ? 0.12 : 0}
      />
    </mesh>
  );
}

/** Sufit – widoczny tylko od spodu, nie rzuca cienia (tryb spaceru). */
export function Ceiling({ room, height }: { room: Room; height: number }) {
  const geometry = useMemo(() => {
    const shape = new THREE.Shape(room.points.map((p) => new THREE.Vector2(p.x / 100, -p.y / 100)));
    return new THREE.ShapeGeometry(shape);
  }, [room.points]);
  return (
    <mesh geometry={geometry} rotation={[-Math.PI / 2, 0, 0]} position={[0, height / 100, 0]} receiveShadow>
      <meshStandardMaterial color="#fbfaf8" side={THREE.BackSide} roughness={1} />
    </mesh>
  );
}

interface WallProps {
  wall: Wall;
  openings: Opening[];
  low: boolean;
  selected: boolean;
  onSelect: () => void;
}

interface Box {
  u0: number;
  u1: number;
  v0: number;
  v1: number;
}

const FRAME = '#f4f4f2';
const DOOR = '#e8e2d6';
const ENTRANCE = '#5b4636';

export function Wall3D({ wall, openings, low, selected, onSelect }: WallProps) {
  const L = wallLength(wall) / 100;
  const t = wall.thickness / 100;
  const H = (low ? Math.min(wall.height, 100) : wall.height) / 100;
  const angle = wallAngle(wall);

  const spans = useMemo(
    () =>
      openings
        .map((o) => {
          const s = openingSpan(o, wall);
          return { o, start: s.start / 100, end: s.end / 100, sill: o.sill / 100, top: (o.sill + o.height) / 100 };
        })
        .filter((s) => s.end - s.start > 0.01)
        .sort((a, b) => a.start - b.start),
    [openings, wall],
  );

  const boxes = useMemo(() => {
    const out: Box[] = [];
    let cursor = -t / 2;
    for (const s of spans) {
      if (s.start > cursor) out.push({ u0: cursor, u1: s.start, v0: 0, v1: H });
      const from = Math.max(cursor, s.start);
      if (s.end > from) {
        if (s.sill > 0) out.push({ u0: from, u1: s.end, v0: 0, v1: Math.min(s.sill, H) });
        if (s.top < H) out.push({ u0: from, u1: s.end, v0: s.top, v1: H });
      }
      cursor = Math.max(cursor, s.end);
    }
    if (cursor < L + t / 2) out.push({ u0: cursor, u1: L + t / 2, v0: 0, v1: H });
    return out.filter((b) => b.u1 - b.u0 > 0.001 && b.v1 - b.v0 > 0.001);
  }, [spans, L, t, H]);

  if (L < 0.01) return null;
  const color = selected ? '#a5b4fc' : wall.color;

  return (
    <group position={[wall.a.x / 100, 0, wall.a.y / 100]} rotation={[0, -angle, 0]}>
      {boxes.map((b, i) => (
        <mesh
          key={i}
          position={[(b.u0 + b.u1) / 2, (b.v0 + b.v1) / 2, 0]}
          castShadow
          receiveShadow
          onPointerDown={(e) => {
            e.stopPropagation();
            onSelect();
          }}
        >
          <boxGeometry args={[b.u1 - b.u0, b.v1 - b.v0, t]} />
          <meshStandardMaterial color={color} roughness={0.92} />
        </mesh>
      ))}
      {spans.map((s) =>
        s.o.kind === 'window' ? (
          <Window3D key={s.o.id} start={s.start} end={s.end} sill={s.sill} top={Math.min(s.top, H)} t={t} clipped={s.top > H} />
        ) : (
          <Door3D key={s.o.id} o={s.o} start={s.start} end={s.end} top={Math.min(s.top, H)} t={t} entrance={s.o.width >= 100} />
        ),
      )}
    </group>
  );
}

function Window3D({ start, end, sill, top, t, clipped }: { start: number; end: number; sill: number; top: number; t: number; clipped: boolean }) {
  if (top <= sill) return null;
  const w = end - start;
  const h = top - sill;
  const cx = (start + end) / 2;
  const f = 0.05;
  const depth = 0.07;
  return (
    <group>
      <mesh position={[start + f / 2, sill + h / 2, 0]} castShadow>
        <boxGeometry args={[f, h, depth]} />
        <meshStandardMaterial color={FRAME} roughness={0.5} />
      </mesh>
      <mesh position={[end - f / 2, sill + h / 2, 0]} castShadow>
        <boxGeometry args={[f, h, depth]} />
        <meshStandardMaterial color={FRAME} roughness={0.5} />
      </mesh>
      <mesh position={[cx, sill + f / 2, 0]}>
        <boxGeometry args={[w, f, depth]} />
        <meshStandardMaterial color={FRAME} roughness={0.5} />
      </mesh>
      {!clipped && (
        <mesh position={[cx, top - f / 2, 0]} castShadow>
          <boxGeometry args={[w, f, depth]} />
          <meshStandardMaterial color={FRAME} roughness={0.5} />
        </mesh>
      )}
      {w > 0.9 && (
        <mesh position={[cx, sill + h / 2, 0]} castShadow>
          <boxGeometry args={[0.04, h, depth]} />
          <meshStandardMaterial color={FRAME} roughness={0.5} />
        </mesh>
      )}
      {/* parapet */}
      <mesh position={[cx, sill - 0.012, 0]} receiveShadow castShadow>
        <boxGeometry args={[w + 0.08, 0.025, t + 0.08]} />
        <meshStandardMaterial color="#ecebe8" roughness={0.4} />
      </mesh>
      {/* szyba */}
      <mesh position={[cx, sill + h / 2, 0]}>
        <boxGeometry args={[w - f * 2, h - f * 2, 0.01]} />
        <meshPhysicalMaterial color="#bcdcee" transparent opacity={0.22} roughness={0.05} metalness={0.1} depthWrite={false} />
      </mesh>
    </group>
  );
}

function Door3D({ o, start, end, top, t, entrance }: { o: Opening; start: number; end: number; top: number; t: number; entrance: boolean }) {
  const w = end - start;
  const f = 0.05;
  const leafW = w - f * 2;
  const leafH = top - 0.01;
  const hingeAtStart = !o.flipX;
  const sign = hingeAtStart ? 1 : -1;
  const dirY = o.flipY ? 1 : -1;
  const open = (70 * Math.PI) / 180;
  const hingeU = hingeAtStart ? start + f : end - f;
  const hingeZ = (dirY * t) / 2;
  const phi = -sign * dirY * open;
  const leafColor = entrance ? ENTRANCE : DOOR;
  return (
    <group>
      <mesh position={[start + f / 2, top / 2, 0]} castShadow>
        <boxGeometry args={[f, top, t + 0.02]} />
        <meshStandardMaterial color={FRAME} roughness={0.5} />
      </mesh>
      <mesh position={[end - f / 2, top / 2, 0]} castShadow>
        <boxGeometry args={[f, top, t + 0.02]} />
        <meshStandardMaterial color={FRAME} roughness={0.5} />
      </mesh>
      <mesh position={[(start + end) / 2, top - f / 2, 0]}>
        <boxGeometry args={[w, f, t + 0.02]} />
        <meshStandardMaterial color={FRAME} roughness={0.5} />
      </mesh>
      <group position={[hingeU, 0, hingeZ]} rotation={[0, phi, 0]}>
        <mesh position={[(sign * leafW) / 2, leafH / 2, (dirY * 0.04) / 2]} castShadow receiveShadow>
          <boxGeometry args={[leafW, leafH, 0.04]} />
          <meshStandardMaterial color={leafColor} roughness={0.55} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[sign * (leafW - 0.08), 1.0, (dirY * 0.04) / 2 + side * 0.035]} castShadow>
            <boxGeometry args={[0.12, 0.02, 0.02]} />
            <meshStandardMaterial color="#b9bcc0" metalness={0.85} roughness={0.25} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
