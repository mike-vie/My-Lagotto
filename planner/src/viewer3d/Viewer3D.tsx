import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { OrbitControls, PointerLockControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { Camera, Footprints, Moon, Rotate3d, Sun, Video, Layers } from 'lucide-react';
import { useStore } from '../store/useStore';
import type { Furniture, Project } from '../types';
import { boundsOf, clamp, pointInPolygon, polygonArea, polygonCentroid, projectOnSegment, snapValue, wallLength } from '../lib/geometry';
import { magnetizeFurniture } from '../editor2d/snapping';
import { Ceiling, Floor, Wall3D } from './Building';
import { FurnitureModel } from './models';

export const CANVAS_3D_ID = 'viewer-3d-canvas';

interface Bounds {
  center: THREE.Vector3;
  size: number;
}

function projectBounds(p: Project): Bounds {
  const pts = [...p.walls.flatMap((w) => [w.a, w.b]), ...p.rooms.flatMap((r) => r.points), ...p.furniture.map((f) => ({ x: f.x, y: f.y }))];
  const b = boundsOf(pts);
  if (!b) return { center: new THREE.Vector3(4, 0, 3), size: 8 };
  return {
    center: new THREE.Vector3((b.minX + b.maxX) / 200, 0, (b.minY + b.maxY) / 200),
    size: Math.max(4, (b.maxX - b.minX) / 100, (b.maxY - b.minY) / 100),
  };
}

/** Parametry oświetlenia dla danej godziny. */
function lighting(hour: number) {
  const t = (hour - 6) / 14; // 6:00 → 0, 20:00 → 1
  const k = t > 0 && t < 1 ? Math.sin(Math.PI * t) : 0;
  const az = Math.PI * clamp(t, 0, 1);
  const el = Math.max(0.08, k) * (Math.PI / 2.6);
  const dir = new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), -0.45 * Math.cos(el) - 0.3).normalize();
  const night = new THREE.Color('#0d1526');
  const dusk = new THREE.Color('#f0a868');
  const day = new THREE.Color('#cfe2f2');
  const sky = k < 0.3 ? night.clone().lerp(dusk, k / 0.3) : dusk.clone().lerp(day, Math.min(1, (k - 0.3) / 0.4));
  const sunColor = new THREE.Color('#ff9f5a').lerp(new THREE.Color('#fffaf0'), Math.min(1, k * 1.6));
  return { k, dir, sky, sunColor, lampsOn: k < 0.35 };
}

export function Viewer3D() {
  const cameraMode = useStore((s) => s.cameraMode);
  const setCameraMode = useStore((s) => s.setCameraMode);
  const sunHour = useStore((s) => s.sunHour);
  const setSunHour = useStore((s) => s.setSunHour);
  const lowWalls = useStore((s) => s.lowWalls);
  const setLowWalls = useStore((s) => s.setLowWalls);
  const [locked, setLocked] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  // nowy / wczytany projekt → reset kamery
  const fitRequest = useStore((s) => s.fitRequest);
  useEffect(() => setResetKey((k) => k + 1), [fitRequest]);

  const screenshot = () => {
    const canvas = document.querySelector<HTMLCanvasElement>(`#${CANVAS_3D_ID} canvas`);
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `${useStore.getState().project.name || 'projekt'}-3d.png`;
    a.click();
    useStore.getState().toast('Zapisano zrzut widoku 3D');
  };

  const hourLabel = `${Math.floor(sunHour).toString().padStart(2, '0')}:${Math.round((sunHour % 1) * 60)
    .toString()
    .padStart(2, '0')}`;

  return (
    <div className="viewer3d" id={CANVAS_3D_ID}>
      <Canvas
        shadows
        dpr={[1, 2]}
        gl={{ preserveDrawingBuffer: true, antialias: true }}
        camera={{ fov: 50, near: 0.05, far: 500, position: [10, 10, 12] }}
        onPointerMissed={(e) => {
          if (e.type === 'click') useStore.getState().select(null);
        }}
      >
        <Suspense fallback={null}>
          <Scene lowWalls={lowWalls} sunHour={sunHour} cameraMode={cameraMode} resetKey={resetKey} onLockChange={setLocked} />
        </Suspense>
      </Canvas>

      <div className="viewer-toolbar">
        <div className="segmented" role="group" aria-label="Tryb kamery">
          <button type="button" className={cameraMode === 'orbit' ? 'active' : ''} onClick={() => setCameraMode('orbit')} title="Widok z lotu ptaka">
            <Rotate3d size={16} /> Orbita
          </button>
          <button type="button" className={cameraMode === 'walk' ? 'active' : ''} onClick={() => setCameraMode('walk')} title="Spacer po mieszkaniu">
            <Footprints size={16} /> Spacer
          </button>
        </div>
        <button type="button" className={`chip ${lowWalls ? 'active' : ''}`} onClick={() => setLowWalls(!lowWalls)} title="Obniż ściany, by lepiej widzieć wnętrze">
          <Layers size={16} /> Niskie ściany
        </button>
        <button type="button" className="chip" onClick={() => setResetKey((k) => k + 1)} title="Resetuj kamerę">
          <Video size={16} />
        </button>
        <button type="button" className="chip" onClick={screenshot} title="Zapisz zrzut ekranu (PNG)">
          <Camera size={16} />
        </button>
      </div>

      <div className="sun-control" title="Pora dnia – położenie słońca">
        {sunHour >= 19 || sunHour < 7 ? <Moon size={16} /> : <Sun size={16} />}
        <input type="range" min={5} max={22} step={0.25} value={sunHour} onChange={(e) => setSunHour(Number(e.target.value))} aria-label="Pora dnia" />
        <span className="sun-hour">{hourLabel}</span>
      </div>

      {cameraMode === 'walk' && (
        <button type="button" id="walk-start" className={`walk-overlay ${locked ? 'hidden' : ''}`}>
          <Footprints size={28} />
          <strong>Kliknij, aby rozpocząć spacer</strong>
          <span>W A S D / strzałki – ruch · mysz – rozglądanie · Shift – bieg · Esc – wyjście</span>
        </button>
      )}
    </div>
  );
}

function Scene({
  lowWalls,
  sunHour,
  cameraMode,
  resetKey,
  onLockChange,
}: {
  lowWalls: boolean;
  sunHour: number;
  cameraMode: 'orbit' | 'walk';
  resetKey: number;
  onLockChange: (v: boolean) => void;
}) {
  const project = useStore((s) => s.project);
  const selection = useStore((s) => s.selection);
  const select = useStore((s) => s.select);
  const { scene } = useThree();

  const bounds = useMemo(() => projectBounds(project), [project]);
  const light = useMemo(() => lighting(sunHour), [sunHour]);

  useEffect(() => {
    scene.background = light.sky;
    scene.fog = new THREE.Fog(light.sky, bounds.size * 3, bounds.size * 9);
  }, [scene, light.sky, bounds.size]);

  const openingsByWall = useMemo(() => {
    const m = new Map<string, typeof project.openings>();
    for (const o of project.openings) m.set(o.wallId, [...(m.get(o.wallId) ?? []), o]);
    return m;
  }, [project.openings]);

  const sunPos = light.dir.clone().multiplyScalar(bounds.size * 2.2).add(bounds.center);
  const shadowExtent = bounds.size * 0.85 + 2;

  return (
    <>
      <hemisphereLight args={['#eef4ff', '#7a6a58', 0.35 + 0.55 * light.k]} />
      <ambientLight intensity={0.12 + 0.18 * light.k} />
      <directionalLight
        position={sunPos}
        intensity={0.25 + 2.6 * light.k}
        color={light.sunColor}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-shadowExtent}
        shadow-camera-right={shadowExtent}
        shadow-camera-top={shadowExtent}
        shadow-camera-bottom={-shadowExtent}
        shadow-camera-near={0.5}
        shadow-camera-far={bounds.size * 6}
      >
        <object3D attach="target" position={bounds.center} />
      </directionalLight>

      {/* teren wokół budynku */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[bounds.center.x, -0.01, bounds.center.z]} receiveShadow>
        <circleGeometry args={[bounds.size * 4, 64]} />
        <meshStandardMaterial color={light.k > 0.2 ? '#d7dccf' : '#59606b'} roughness={1} />
      </mesh>

      {project.rooms.map((r) => (
        <Floor key={r.id} room={r} selected={selection?.kind === 'room' && selection.id === r.id} onSelect={() => select({ kind: 'room', id: r.id })} />
      ))}

      {cameraMode === 'walk' && project.rooms.map((r) => <Ceiling key={r.id} room={r} height={project.settings.wallHeight} />)}

      {project.walls.map((w) => (
        <Wall3D
          key={w.id}
          wall={w}
          openings={openingsByWall.get(w.id) ?? []}
          low={lowWalls && cameraMode === 'orbit'}
          selected={selection?.kind === 'wall' && selection.id === w.id}
          onSelect={() => select({ kind: 'wall', id: w.id })}
        />
      ))}

      {project.furniture.map((f) => (
        <FurnitureItem key={f.id} f={f} selected={selection?.kind === 'furniture' && selection.id === f.id} lampsOn={light.lampsOn} draggable={cameraMode === 'orbit'} />
      ))}

      {cameraMode === 'orbit' ? (
        <OrbitRig bounds={bounds} resetKey={resetKey} />
      ) : (
        <WalkRig project={project} bounds={bounds} onLockChange={onLockChange} resetKey={resetKey} />
      )}
    </>
  );
}

// ——————————————————————————————————————————— meble z przeciąganiem po podłodze

const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

function FurnitureItem({ f, selected, lampsOn, draggable }: { f: Furniture; selected: boolean; lampsOn: boolean; draggable: boolean }) {
  const { camera, gl, controls } = useThree();
  const [hovered, setHovered] = useState(false);

  const edges = useMemo(
    () => new THREE.EdgesGeometry(new THREE.BoxGeometry(f.width / 100 + 0.04, f.height / 100 + 0.04, f.depth / 100 + 0.04)),
    [f.width, f.height, f.depth],
  );

  useEffect(() => {
    if (!hovered) return;
    document.body.style.cursor = draggable && !f.locked ? 'grab' : 'pointer';
    return () => {
      document.body.style.cursor = '';
    };
  }, [hovered, draggable, f.locked]);

  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    const store = useStore.getState();
    store.select({ kind: 'furniture', id: f.id });
    if (!draggable || f.locked) return;

    const hit = new THREE.Vector3();
    if (!e.ray.intersectPlane(floorPlane, hit)) return;
    const grab = { x: hit.x * 100 - f.x, y: hit.z * 100 - f.y };
    const orbit = controls as unknown as OrbitControlsImpl | null;
    if (orbit) orbit.enabled = false;
    let moved = false;
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();

    const onMove = (ev: PointerEvent) => {
      const rect = gl.domElement.getBoundingClientRect();
      ndc.set(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const p = new THREE.Vector3();
      if (!raycaster.ray.intersectPlane(floorPlane, p)) return;
      const s = useStore.getState();
      if (!moved) {
        s.beginGesture();
        moved = true;
        document.body.style.cursor = 'grabbing';
      }
      const current = s.project.furniture.find((x) => x.id === f.id);
      if (!current) return;
      let pos = { x: p.x * 100 - grab.x, y: p.z * 100 - grab.y };
      if (!ev.altKey) {
        pos = { x: snapValue(pos.x, 5), y: snapValue(pos.y, 5) };
        pos = magnetizeFurniture(current, pos, s.project.walls);
      }
      s.patch((d) => {
        const ff = d.furniture.find((x) => x.id === f.id);
        if (ff) {
          ff.x = Math.round(pos.x * 10) / 10;
          ff.y = Math.round(pos.y * 10) / 10;
        }
      });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (orbit) orbit.enabled = true;
      document.body.style.cursor = '';
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <group
      position={[f.x / 100, f.elevation / 100, f.y / 100]}
      rotation={[0, (-f.rotation * Math.PI) / 180, 0]}
      onPointerDown={onPointerDown}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
    >
      <FurnitureModel f={f} lampsOn={lampsOn} />
      {(selected || hovered) && (
        <lineSegments geometry={edges} position={[0, f.height / 200, 0]}>
          <lineBasicMaterial color={selected ? '#4f46e5' : '#818cf8'} transparent opacity={selected ? 1 : 0.6} />
        </lineSegments>
      )}
    </group>
  );
}

// ——————————————————————————————————————————— kamery

function OrbitRig({ bounds, resetKey }: { bounds: Bounds; resetKey: number }) {
  const ref = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const pending = useRef(true);
  const boundsRef = useRef(bounds);
  boundsRef.current = bounds;

  // reset kamery przy montażu i na żądanie – nie przy każdej edycji projektu
  useEffect(() => {
    pending.current = true;
  }, [resetKey]);

  useFrame(() => {
    if (!pending.current || !ref.current) return;
    pending.current = false;
    const { center: c, size: d } = boundsRef.current;
    camera.position.set(c.x + d * 0.45, d * 0.85, c.z + d * 0.95);
    ref.current.target.copy(c);
    ref.current.update();
  });

  return (
    <OrbitControls
      ref={ref}
      makeDefault
      enableDamping
      dampingFactor={0.12}
      maxPolarAngle={Math.PI / 2 - 0.04}
      minDistance={1}
      maxDistance={bounds.size * 5}
    />
  );
}

const EYE = 1.62;
const RADIUS = 0.22;

function WalkRig({ project, bounds, onLockChange, resetKey }: { project: Project; bounds: Bounds; onLockChange: (v: boolean) => void; resetKey: number }) {
  const { camera } = useThree();
  const keys = useRef(new Set<string>());

  // pozycja startowa: środek największego pomieszczenia
  useEffect(() => {
    const rooms = [...project.rooms].sort((a, b) => polygonArea(b.points) - polygonArea(a.points));
    const c = rooms[0] ? polygonCentroid(rooms[0].points) : { x: bounds.center.x * 100, y: bounds.center.z * 100 };
    camera.position.set(c.x / 100, EYE, c.y / 100);
    camera.lookAt(c.x / 100 - 1, EYE, c.y / 100);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => keys.current.add(e.code);
    const up = (e: KeyboardEvent) => keys.current.delete(e.code);
    const clear = () => keys.current.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clear);
    };
  }, []);

  const forward = useMemo(() => new THREE.Vector3(), []);
  const right = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, dt) => {
    const k = keys.current;
    const fwd = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    const side = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    if (!fwd && !side) return;
    camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();
    right.crossVectors(forward, camera.up).normalize();
    const speed = (k.has('ShiftLeft') || k.has('ShiftRight') ? 3.6 : 1.8) * Math.min(dt, 0.05);
    const move = forward.multiplyScalar(fwd * speed).add(right.multiplyScalar(side * speed));
    // ruch osobno w X i Z – pozwala „ślizgać się” wzdłuż ścian
    const p = camera.position;
    // jeśli start wypadł w kolizji (np. w meblu), pozwalamy z niej wyjść
    const stuck = collides(project, p.x, p.z);
    if (stuck || !collides(project, p.x + move.x, p.z)) p.x += move.x;
    if (stuck || !collides(project, p.x, p.z + move.z)) p.z += move.z;
    p.y = EYE;
  });

  return <PointerLockControls selector="#walk-start" onLock={() => onLockChange(true)} onUnlock={() => onLockChange(false)} />;
}

/** Kolizja z ścianami (w metrach) – przejścia przez drzwi są dozwolone. */
function collides(project: Project, x: number, z: number): boolean {
  const p = { x: x * 100, y: z * 100 };
  for (const w of project.walls) {
    const pr = projectOnSegment(p, w.a, w.b);
    if (pr.distance > w.thickness / 2 + RADIUS * 100) continue;
    const u = pr.t * wallLength(w);
    const inDoor = project.openings.some(
      (o) => o.wallId === w.id && o.kind === 'door' && u > o.offset - o.width / 2 + RADIUS * 60 && u < o.offset + o.width / 2 - RADIUS * 60,
    );
    if (!inDoor) return true;
  }
  // wysokie meble (sofy, szafy, stoły) blokują przejście; dywany i lampy wiszące nie
  for (const f of project.furniture) {
    if (f.height < 35 || f.elevation > 120 || f.type === 'rug') continue;
    const r = (-f.rotation * Math.PI) / 180;
    const dx = p.x - f.x;
    const dy = p.y - f.y;
    const lx = dx * Math.cos(r) - dy * Math.sin(r);
    const ly = dx * Math.sin(r) + dy * Math.cos(r);
    const m = RADIUS * 60;
    if (Math.abs(lx) < f.width / 2 + m && Math.abs(ly) < f.depth / 2 + m) return true;
  }
  // nie wychodzimy daleko poza mieszkanie
  if (project.rooms.length && !project.rooms.some((r) => pointInPolygon(p, r.points))) {
    const inAnyBounds = project.rooms.some((r) => {
      const b = boundsOf(r.points)!;
      return p.x > b.minX - 150 && p.x < b.maxX + 150 && p.y > b.minY - 150 && p.y < b.maxY + 150;
    });
    if (!inAnyBounds) return true;
  }
  return false;
}
