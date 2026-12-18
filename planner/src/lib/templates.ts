import type { Furniture, Opening, Project, ProjectSettings, Room, Wall } from '../types';
import { getCatalogItem } from './catalog';
import { uid } from './geometry';

export const DEFAULT_SETTINGS: ProjectSettings = {
  wallHeight: 270,
  wallThickness: 12,
  gridSize: 10,
  snapToGrid: true,
  showDimensions: true,
  showGrid: true,
  wallColor: '#f5f3ef',
};

export function emptyProject(name = 'Nowy projekt'): Project {
  return { version: 1, name, walls: [], openings: [], rooms: [], furniture: [], settings: { ...DEFAULT_SETTINGS } };
}

const wall = (id: string, ax: number, ay: number, bx: number, by: number, thickness: number): Wall => ({
  id,
  a: { x: ax, y: ay },
  b: { x: bx, y: by },
  thickness,
  height: DEFAULT_SETTINGS.wallHeight,
  color: DEFAULT_SETTINGS.wallColor,
});

const door = (wallId: string, offset: number, width = 90, flipX = false, flipY = false): Opening => ({
  id: uid('op'),
  wallId,
  kind: 'door',
  offset,
  width,
  height: 210,
  sill: 0,
  flipX,
  flipY,
});

const win = (wallId: string, offset: number, width = 140): Opening => ({
  id: uid('op'),
  wallId,
  kind: 'window',
  offset,
  width,
  height: 145,
  sill: 85,
  flipX: false,
  flipY: false,
});

const room = (name: string, floor: string, x0: number, y0: number, x1: number, y1: number): Room => ({
  id: uid('room'),
  name,
  floor,
  points: [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ],
});

export function furnitureFromCatalog(type: string, x: number, y: number, rotation = 0, overrides: Partial<Furniture> = {}): Furniture {
  const c = getCatalogItem(type);
  if (!c) throw new Error(`Nieznany typ mebla: ${type}`);
  return {
    id: uid('f'),
    type,
    name: c.name,
    x,
    y,
    rotation,
    width: c.width,
    depth: c.depth,
    height: c.height,
    elevation: c.elevation ?? 0,
    color: c.color,
    ...overrides,
  };
}

/** Przykładowe mieszkanie (~65 m²): salon z aneksem, sypialnia, łazienka, przedpokój, garderoba. */
export function sampleProject(): Project {
  const T = 25; // ściany zewnętrzne
  const t = 12; // ściany działowe
  const walls: Wall[] = [
    wall('w_top', 0, 0, 1000, 0, T),
    wall('w_right', 1000, 0, 1000, 650, T),
    wall('w_bottom', 1000, 650, 0, 650, T),
    wall('w_left', 0, 650, 0, 0, T),
    wall('w_mid_v', 600, 0, 600, 650, t),
    wall('w_mid_h', 0, 400, 1000, 400, t),
    wall('w_bath', 350, 400, 350, 650, t),
  ];

  const openings: Opening[] = [
    door('w_bottom', 825, 100, false, true),
    win('w_top', 200, 150),
    win('w_top', 450, 150),
    win('w_top', 800, 160),
    win('w_right', 200, 120),
    door('w_mid_h', 200, 90, false, true),
    door('w_bath', 130, 80, true, false),
    door('w_mid_v', 320, 90, false, false),
    door('w_mid_h', 880, 80, true, true),
  ];

  const rooms: Room[] = [
    room('Salon z aneksem', 'oak', 0, 0, 600, 400),
    room('Sypialnia', 'parquet', 600, 0, 1000, 400),
    room('Przedpokój', 'tiles-grey', 0, 400, 350, 650),
    room('Łazienka', 'marble', 350, 400, 600, 650),
    room('Garderoba', 'carpet', 600, 400, 1000, 650),
  ];

  const f = furnitureFromCatalog;
  const furniture: Furniture[] = [
    // kuchnia
    f('fridge', 45, 50, 270),
    f('kitchen-cabinet', 42.5, 110, 270),
    f('stove', 42.5, 170, 270),
    f('kitchen-cabinet', 42.5, 230, 270),
    f('kitchen-sink', 42.5, 300, 270),
    f('wall-cabinet', 30, 110, 270),
    f('wall-cabinet', 30, 230, 270),
    // jadalnia
    f('dining-table', 225, 205, 0),
    f('chair', 185, 135, 0),
    f('chair', 265, 135, 0),
    f('chair', 185, 275, 180),
    f('chair', 265, 275, 180),
    f('pendant-lamp', 225, 205, 0),
    // salon
    f('rug', 480, 190, 90, { width: 220, depth: 160 }),
    f('tv-stand', 573, 190, 90),
    f('sofa', 405, 190, 270),
    f('coffee-table', 490, 190, 90),
    f('plant', 560, 45, 0),
    f('floor-lamp', 380, 60, 0),
    // sypialnia
    f('bed-double', 880, 200, 90),
    f('nightstand', 967.5, 90, 90),
    f('nightstand', 967.5, 310, 90),
    f('wardrobe', 636, 140, 270),
    f('rug', 760, 200, 90, { width: 180, depth: 120, color: '#d9d2c5' }),
    f('plant', 650, 360, 0),
    // przedpokój
    f('sideboard', 35, 525, 270, { name: 'Szafka na buty', depth: 35, height: 90, color: '#f4f1ea' }),
    f('mirror', 15, 525, 270),
    // łazienka
    f('bathtub', 509, 600, 180),
    f('toilet', 563, 445, 90),
    f('washbasin', 440, 430, 0),
    // garderoba
    f('wardrobe', 720, 607.5, 180),
    f('dresser', 900, 613.5, 180),
  ];

  return { version: 1, name: 'Przykładowe mieszkanie', walls, openings, rooms, furniture, settings: { ...DEFAULT_SETTINGS } };
}
