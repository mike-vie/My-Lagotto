/** Wszystkie wymiary w modelu przechowywane są w centymetrach. */
export interface Vec2 {
  x: number;
  y: number;
}

export interface Wall {
  id: string;
  a: Vec2;
  b: Vec2;
  thickness: number;
  height: number;
  color: string;
}

export type OpeningKind = 'door' | 'window';

export interface Opening {
  id: string;
  wallId: string;
  kind: OpeningKind;
  /** Odległość środka otworu od punktu `a` ściany (cm). */
  offset: number;
  width: number;
  height: number;
  /** Wysokość dolnej krawędzi otworu nad podłogą (cm). */
  sill: number;
  /** Strona otwierania drzwi (zawias przy a/b). */
  flipX: boolean;
  /** Kierunek otwierania drzwi (do której strony ściany). */
  flipY: boolean;
}

export interface Room {
  id: string;
  name: string;
  points: Vec2[];
  floor: string;
}

export interface Furniture {
  id: string;
  type: string;
  name: string;
  x: number;
  y: number;
  /** Obrót w stopniach (zgodnie z ruchem wskazówek zegara w widoku 2D). */
  rotation: number;
  width: number;
  depth: number;
  height: number;
  elevation: number;
  color: string;
  locked?: boolean;
}

export interface ProjectSettings {
  wallHeight: number;
  wallThickness: number;
  gridSize: number;
  snapToGrid: boolean;
  showDimensions: boolean;
  showGrid: boolean;
  wallColor: string;
}

export interface Project {
  version: 1;
  name: string;
  walls: Wall[];
  openings: Opening[];
  rooms: Room[];
  furniture: Furniture[];
  settings: ProjectSettings;
}

export type EntityKind = 'wall' | 'opening' | 'room' | 'furniture';

export interface Selection {
  kind: EntityKind;
  id: string;
}

export type Tool = 'select' | 'pan' | 'wall' | 'room' | 'polygon' | 'door' | 'window' | 'measure';

export type ViewMode = '2d' | '3d' | 'split';

export type CameraMode = 'orbit' | 'walk';
