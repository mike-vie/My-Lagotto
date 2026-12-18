import { useMemo } from 'react';
import { Copy, RotateCcw, RotateCw, Trash2, FlipHorizontal2, FlipVertical2, DoorOpen, AppWindow, Sofa, BrickWall, LayoutGrid } from 'lucide-react';
import { findEntity, useStore } from '../store/useStore';
import type { Furniture, Opening, Room, Wall } from '../types';
import { FLOOR_MATERIALS, FURNITURE_COLORS, WALL_COLORS } from '../lib/materials';
import { floorPatternUrl } from '../lib/patternCache';
import { formatArea, formatLength, polygonArea, polygonPerimeter, wallLength } from '../lib/geometry';
import { getCatalogItem } from '../lib/catalog';
import { ColorSwatches, NumberField, Section, TextField, Toggle } from './fields';

export function Inspector() {
  const project = useStore((s) => s.project);
  const selection = useStore((s) => s.selection);
  const entity = findEntity(project, selection);

  let content: JSX.Element;
  if (!selection || !entity) content = <ProjectInspector />;
  else if (selection.kind === 'furniture') content = <FurnitureInspector f={entity as Furniture} />;
  else if (selection.kind === 'wall') content = <WallInspector w={entity as Wall} />;
  else if (selection.kind === 'opening') content = <OpeningInspector o={entity as Opening} />;
  else content = <RoomInspector r={entity as Room} />;

  return <aside className="panel inspector">{content}</aside>;
}

function Actions({ duplicate = true }: { duplicate?: boolean }) {
  const { duplicateSelection, deleteSelection } = useStore.getState();
  return (
    <div className="insp-actions">
      {duplicate && (
        <button type="button" className="btn" onClick={duplicateSelection} title="Duplikuj (Ctrl+D)">
          <Copy size={15} /> Duplikuj
        </button>
      )}
      <button type="button" className="btn danger" onClick={deleteSelection} title="Usuń (Delete)">
        <Trash2 size={15} /> Usuń
      </button>
    </div>
  );
}

function Header({ icon, kind, title }: { icon: JSX.Element; kind: string; title: string }) {
  return (
    <div className="insp-header">
      <span className="insp-icon">{icon}</span>
      <div>
        <span className="insp-kind">{kind}</span>
        <h2>{title}</h2>
      </div>
    </div>
  );
}

// ——————————————————————————————————————— meble

function FurnitureInspector({ f }: { f: Furniture }) {
  const update = (p: Partial<Furniture>) => useStore.getState().updateFurniture(f.id, p);
  const { rotateSelection } = useStore.getState();
  const catalog = getCatalogItem(f.type);
  return (
    <>
      <Header icon={<Sofa size={18} />} kind={catalog?.name ?? 'Mebel'} title={f.name} />
      <Section title="Ogólne">
        <TextField label="Nazwa" value={f.name} onChange={(name) => update({ name })} />
        <Toggle label="Zablokuj pozycję" checked={!!f.locked} onChange={(locked) => update({ locked })} />
      </Section>
      <Section title="Wymiary">
        <div className="grid2">
          <NumberField label="Szerokość" value={f.width} min={5} max={1000} onChange={(width) => update({ width })} />
          <NumberField label="Głębokość" value={f.depth} min={1} max={1000} onChange={(depth) => update({ depth })} />
          <NumberField label="Wysokość" value={f.height} min={1} max={400} onChange={(height) => update({ height })} />
          <NumberField label="Nad podłogą" value={f.elevation} min={0} max={300} onChange={(elevation) => update({ elevation })} />
        </div>
      </Section>
      <Section title="Położenie">
        <div className="grid2">
          <NumberField label="X" value={f.x} onChange={(x) => update({ x })} disabled={f.locked} />
          <NumberField label="Y" value={f.y} onChange={(y) => update({ y })} disabled={f.locked} />
        </div>
        <div className="rotation-row">
          <NumberField label="Obrót" unit="°" value={f.rotation} min={0} max={359} onChange={(rotation) => update({ rotation })} />
          <div className="btn-group">
            <button type="button" className="icon-btn" onClick={() => rotateSelection(-90)} title="Obróć o -90° (Shift+Q)" aria-label="Obróć w lewo">
              <RotateCcw size={16} />
            </button>
            <button type="button" className="icon-btn" onClick={() => rotateSelection(90)} title="Obróć o 90° (Shift+E)" aria-label="Obróć w prawo">
              <RotateCw size={16} />
            </button>
          </div>
        </div>
      </Section>
      <Section title="Kolor">
        <ColorSwatches colors={FURNITURE_COLORS} value={f.color} onChange={(color) => update({ color })} />
      </Section>
      {catalog && (
        <p className="muted small price-note">
          Cena orientacyjna: <strong>{catalog.price.toLocaleString('pl-PL')} zł</strong>
        </p>
      )}
      <Actions />
    </>
  );
}

// ——————————————————————————————————————— ściany

function WallInspector({ w }: { w: Wall }) {
  const update = (p: Partial<Wall>) => useStore.getState().updateWall(w.id, p);
  const len = wallLength(w);
  const openings = useStore((s) => s.project.openings.filter((o) => o.wallId === w.id));
  const setLength = (l: number) => {
    if (len < 0.01) return;
    const k = l / len;
    update({ b: { x: Math.round((w.a.x + (w.b.x - w.a.x) * k) * 10) / 10, y: Math.round((w.a.y + (w.b.y - w.a.y) * k) * 10) / 10 } });
  };
  return (
    <>
      <Header icon={<BrickWall size={18} />} kind="Ściana" title={formatLength(len)} />
      <Section title="Wymiary">
        <div className="grid2">
          <NumberField label="Długość" value={len} min={10} max={5000} onChange={setLength} />
          <NumberField label="Grubość" value={w.thickness} min={5} max={80} onChange={(thickness) => update({ thickness })} />
          <NumberField label="Wysokość" value={w.height} min={50} max={600} onChange={(height) => update({ height })} />
        </div>
        <p className="muted small">Przeciągaj końce ściany na rzucie – połączone ściany podążają za nimi.</p>
      </Section>
      <Section title="Kolor ściany">
        <ColorSwatches colors={WALL_COLORS} value={w.color} onChange={(color) => update({ color })} />
        <button
          type="button"
          className="btn small"
          onClick={() =>
            useStore.getState().commit((d) => {
              d.walls.forEach((x) => (x.color = w.color));
              d.settings.wallColor = w.color;
            })
          }
        >
          Zastosuj do wszystkich ścian
        </button>
      </Section>
      <Section title="Otwory">
        <p className="muted small">
          {openings.length ? `${openings.filter((o) => o.kind === 'door').length} drzwi, ${openings.filter((o) => o.kind === 'window').length} okien` : 'Brak otworów – użyj narzędzi Drzwi (D) lub Okno (O).'}
        </p>
      </Section>
      <Actions />
    </>
  );
}

// ——————————————————————————————————————— drzwi i okna

function OpeningInspector({ o }: { o: Opening }) {
  const update = (p: Partial<Opening>) => useStore.getState().updateOpening(o.id, p);
  const wall = useStore((s) => s.project.walls.find((w) => w.id === o.wallId));
  const len = wall ? wallLength(wall) : 0;
  const isDoor = o.kind === 'door';
  return (
    <>
      <Header icon={isDoor ? <DoorOpen size={18} /> : <AppWindow size={18} />} kind={isDoor ? 'Drzwi' : 'Okno'} title={`${o.width} × ${o.height} cm`} />
      <Section title="Wymiary">
        <div className="grid2">
          <NumberField label="Szerokość" value={o.width} min={40} max={Math.max(40, len)} onChange={(width) => update({ width })} />
          <NumberField label="Wysokość" value={o.height} min={30} max={300} onChange={(height) => update({ height })} />
          {!isDoor && <NumberField label="Parapet" value={o.sill} min={0} max={250} onChange={(sill) => update({ sill })} />}
          <NumberField label="Od początku" value={o.offset} min={o.width / 2} max={Math.max(o.width / 2, len - o.width / 2)} onChange={(offset) => update({ offset })} />
        </div>
      </Section>
      {isDoor && (
        <Section title="Kierunek otwierania">
          <div className="btn-row">
            <button type="button" className="btn" onClick={() => update({ flipX: !o.flipX })}>
              <FlipHorizontal2 size={15} /> Zawiasy
            </button>
            <button type="button" className="btn" onClick={() => update({ flipY: !o.flipY })}>
              <FlipVertical2 size={15} /> Strona
            </button>
          </div>
          <div className="presets">
            {[70, 80, 90, 100].map((wd) => (
              <button key={wd} type="button" className={`chip ${o.width === wd ? 'active' : ''}`} onClick={() => update({ width: wd })}>
                {wd}
              </button>
            ))}
          </div>
        </Section>
      )}
      {!isDoor && (
        <Section title="Typowe rozmiary">
          <div className="presets">
            {[
              [60, 60, 150],
              [90, 145, 85],
              [120, 145, 85],
              [150, 145, 85],
              [200, 220, 10],
            ].map(([wd, h, s]) => (
              <button key={`${wd}-${h}`} type="button" className="chip" onClick={() => update({ width: wd, height: h, sill: s })}>
                {wd}×{h}
              </button>
            ))}
          </div>
        </Section>
      )}
      <Actions duplicate={false} />
    </>
  );
}

// ——————————————————————————————————————— pomieszczenia

function RoomInspector({ r }: { r: Room }) {
  const update = (p: Partial<Room>) => useStore.getState().updateRoom(r.id, p);
  const area = polygonArea(r.points);
  const names = ['Salon', 'Sypialnia', 'Kuchnia', 'Łazienka', 'Przedpokój', 'Gabinet', 'Pokój dziecięcy', 'Jadalnia', 'Garderoba', 'Balkon'];
  return (
    <>
      <Header icon={<LayoutGrid size={18} />} kind="Pomieszczenie" title={r.name} />
      <div className="stats">
        <div>
          <span>Powierzchnia</span>
          <strong>{formatArea(area)}</strong>
        </div>
        <div>
          <span>Obwód</span>
          <strong>{formatLength(polygonPerimeter(r.points))}</strong>
        </div>
      </div>
      <Section title="Nazwa">
        <TextField label="Nazwa" value={r.name} onChange={(name) => update({ name })} />
        <div className="presets">
          {names.map((n) => (
            <button key={n} type="button" className={`chip ${r.name === n ? 'active' : ''}`} onClick={() => update({ name: n })}>
              {n}
            </button>
          ))}
        </div>
      </Section>
      <Section title="Podłoga">
        <div className="materials">
          {FLOOR_MATERIALS.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`material ${r.floor === m.id ? 'active' : ''}`}
              onClick={() => update({ floor: m.id })}
              title={`${m.name} – ok. ${m.pricePerM2} zł/m²`}
            >
              <span className="material-thumb" style={{ backgroundImage: `url(${floorPatternUrl(m.id)})` }} />
              <span className="material-name">{m.name}</span>
            </button>
          ))}
        </div>
      </Section>
      <Actions />
    </>
  );
}

// ——————————————————————————————————————— projekt (nic nie zaznaczono)

function ProjectInspector() {
  const project = useStore((s) => s.project);
  const select = useStore((s) => s.select);
  const settings = project.settings;
  const setSetting = (p: Partial<typeof settings>) => useStore.getState().commit((d) => void Object.assign(d.settings, p));

  const totals = useMemo(() => {
    const area = project.rooms.reduce((s, r) => s + polygonArea(r.points), 0);
    return { area };
  }, [project.rooms]);

  return (
    <>
      <Header icon={<LayoutGrid size={18} />} kind="Projekt" title={project.name} />
      <div className="stats">
        <div>
          <span>Powierzchnia</span>
          <strong>{formatArea(totals.area)}</strong>
        </div>
        <div>
          <span>Pomieszczenia</span>
          <strong>{project.rooms.length}</strong>
        </div>
        <div>
          <span>Meble</span>
          <strong>{project.furniture.length}</strong>
        </div>
      </div>

      <Section title="Pomieszczenia">
        {project.rooms.length ? (
          <ul className="room-list">
            {project.rooms.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => select({ kind: 'room', id: r.id })}>
                  <span className="material-dot" style={{ backgroundImage: `url(${floorPatternUrl(r.floor)})` }} />
                  <span className="room-name">{r.name}</span>
                  <span className="muted">{formatArea(polygonArea(r.points))}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted small">Narysuj pierwsze pomieszczenie narzędziem Pomieszczenie (R).</p>
        )}
      </Section>

      <Section title="Ustawienia">
        <div className="grid2">
          <NumberField label="Wys. nowych ścian" value={settings.wallHeight} min={200} max={500} onChange={(wallHeight) => setSetting({ wallHeight })} />
          <NumberField label="Grub. nowych ścian" value={settings.wallThickness} min={5} max={60} onChange={(wallThickness) => setSetting({ wallThickness })} />
          <NumberField label="Siatka" value={settings.gridSize} min={1} max={100} onChange={(gridSize) => setSetting({ gridSize })} />
        </div>
        <Toggle label="Przyciąganie do siatki" checked={settings.snapToGrid} onChange={(snapToGrid) => setSetting({ snapToGrid })} />
        <Toggle label="Pokaż siatkę" checked={settings.showGrid} onChange={(showGrid) => setSetting({ showGrid })} />
        <Toggle label="Pokaż wymiary ścian" checked={settings.showDimensions} onChange={(showDimensions) => setSetting({ showDimensions })} />
        <button
          type="button"
          className="btn small"
          onClick={() =>
            useStore.getState().commit((d) => {
              d.walls.forEach((w) => (w.height = settings.wallHeight));
            })
          }
        >
          Ustaw wysokość wszystkich ścian
        </button>
      </Section>
      <p className="muted small tip">
        Wskazówka: zaznacz element, aby edytować jego właściwości. Projekt zapisuje się automatycznie w przeglądarce.
      </p>
    </>
  );
}
