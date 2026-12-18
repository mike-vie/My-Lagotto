export type CategoryId = 'living' | 'bedroom' | 'kitchen' | 'bathroom' | 'office' | 'decor';

export interface CatalogCategory {
  id: CategoryId;
  name: string;
}

export interface CatalogItem {
  type: string;
  name: string;
  category: CategoryId;
  width: number;
  depth: number;
  height: number;
  elevation?: number;
  color: string;
  /** Szacunkowa cena (PLN) do kosztorysu. */
  price: number;
  /** Słowa kluczowe dla wyszukiwarki. */
  tags?: string;
}

export const CATEGORIES: CatalogCategory[] = [
  { id: 'living', name: 'Salon' },
  { id: 'bedroom', name: 'Sypialnia' },
  { id: 'kitchen', name: 'Kuchnia i jadalnia' },
  { id: 'bathroom', name: 'Łazienka' },
  { id: 'office', name: 'Biuro' },
  { id: 'decor', name: 'Dekoracje i oświetlenie' },
];

export const CATALOG: CatalogItem[] = [
  // Salon
  { type: 'sofa', name: 'Sofa 3-osobowa', category: 'living', width: 220, depth: 92, height: 85, color: '#6b7b8c', price: 3200, tags: 'kanapa' },
  { type: 'sofa-corner', name: 'Narożnik', category: 'living', width: 270, depth: 180, height: 85, color: '#d9d2c5', price: 4900, tags: 'kanapa narożna' },
  { type: 'armchair', name: 'Fotel', category: 'living', width: 85, depth: 85, height: 90, color: '#b5654a', price: 1400 },
  { type: 'coffee-table', name: 'Stolik kawowy', category: 'living', width: 110, depth: 60, height: 42, color: '#a68a6d', price: 650, tags: 'ława' },
  { type: 'tv-stand', name: 'Szafka RTV z TV', category: 'living', width: 180, depth: 42, height: 50, color: '#3d3d3d', price: 3400, tags: 'telewizor' },
  { type: 'bookshelf', name: 'Regał na książki', category: 'living', width: 100, depth: 35, height: 200, color: '#f4f1ea', price: 900, tags: 'półki' },
  { type: 'rug', name: 'Dywan', category: 'living', width: 200, depth: 140, height: 1, color: '#c9a227', price: 700 },
  { type: 'sideboard', name: 'Komoda niska', category: 'living', width: 160, depth: 45, height: 80, color: '#7a5236', price: 1500 },

  // Sypialnia
  { type: 'bed-double', name: 'Łóżko podwójne 160', category: 'bedroom', width: 170, depth: 215, height: 100, color: '#d9d2c5', price: 2800 },
  { type: 'bed-single', name: 'Łóżko pojedyncze 90', category: 'bedroom', width: 100, depth: 210, height: 90, color: '#3f5f8a', price: 1300 },
  { type: 'nightstand', name: 'Szafka nocna', category: 'bedroom', width: 50, depth: 40, height: 55, color: '#f4f1ea', price: 350 },
  { type: 'wardrobe', name: 'Szafa', category: 'bedroom', width: 200, depth: 60, height: 220, color: '#f4f1ea', price: 2600 },
  { type: 'dresser', name: 'Komoda', category: 'bedroom', width: 120, depth: 48, height: 85, color: '#a68a6d', price: 1100 },

  // Kuchnia
  { type: 'kitchen-cabinet', name: 'Szafka kuchenna', category: 'kitchen', width: 60, depth: 60, height: 90, color: '#f4f1ea', price: 700, tags: 'blat' },
  { type: 'kitchen-sink', name: 'Zlewozmywak w szafce', category: 'kitchen', width: 80, depth: 60, height: 90, color: '#f4f1ea', price: 1200 },
  { type: 'stove', name: 'Kuchenka z piekarnikiem', category: 'kitchen', width: 60, depth: 60, height: 90, color: '#3d3d3d', price: 2400, tags: 'płyta' },
  { type: 'fridge', name: 'Lodówka', category: 'kitchen', width: 60, depth: 65, height: 190, color: '#d8dade', price: 3100, tags: 'chłodziarka' },
  { type: 'wall-cabinet', name: 'Szafka wisząca', category: 'kitchen', width: 60, depth: 35, height: 70, elevation: 145, color: '#f4f1ea', price: 450 },
  { type: 'kitchen-island', name: 'Wyspa kuchenna', category: 'kitchen', width: 180, depth: 90, height: 92, color: '#3d3d3d', price: 4200 },
  { type: 'dining-table', name: 'Stół jadalniany', category: 'kitchen', width: 160, depth: 90, height: 76, color: '#a68a6d', price: 1900 },
  { type: 'round-table', name: 'Stół okrągły', category: 'kitchen', width: 110, depth: 110, height: 76, color: '#f4f1ea', price: 1500 },
  { type: 'chair', name: 'Krzesło', category: 'kitchen', width: 45, depth: 50, height: 90, color: '#3d3d3d', price: 350 },
  { type: 'bar-stool', name: 'Hoker', category: 'kitchen', width: 40, depth: 40, height: 75, color: '#c9a227', price: 400 },

  // Łazienka
  { type: 'bathtub', name: 'Wanna', category: 'bathroom', width: 170, depth: 75, height: 58, color: '#ffffff', price: 2200 },
  { type: 'shower', name: 'Kabina prysznicowa', category: 'bathroom', width: 90, depth: 90, height: 200, color: '#ffffff', price: 2600 },
  { type: 'toilet', name: 'WC', category: 'bathroom', width: 38, depth: 62, height: 78, color: '#ffffff', price: 1100, tags: 'toaleta sedes' },
  { type: 'washbasin', name: 'Umywalka z szafką', category: 'bathroom', width: 80, depth: 48, height: 85, color: '#f4f1ea', price: 1500 },
  { type: 'washing-machine', name: 'Pralka', category: 'bathroom', width: 60, depth: 58, height: 85, color: '#ffffff', price: 1800 },

  // Biuro
  { type: 'desk', name: 'Biurko', category: 'office', width: 140, depth: 70, height: 75, color: '#f4f1ea', price: 900 },
  { type: 'office-chair', name: 'Fotel biurowy', category: 'office', width: 62, depth: 62, height: 115, color: '#1f2430', price: 1100 },
  { type: 'filing-cabinet', name: 'Kontener z szufladami', category: 'office', width: 42, depth: 55, height: 60, color: '#6b7b8c', price: 450 },

  // Dekoracje
  { type: 'plant', name: 'Roślina w donicy', category: 'decor', width: 50, depth: 50, height: 120, color: '#5d7d5a', price: 220, tags: 'kwiat' },
  { type: 'floor-lamp', name: 'Lampa stojąca', category: 'decor', width: 40, depth: 40, height: 165, color: '#1f2430', price: 480, tags: 'oświetlenie' },
  { type: 'pendant-lamp', name: 'Lampa wisząca', category: 'decor', width: 45, depth: 45, height: 40, elevation: 210, color: '#c9a227', price: 390, tags: 'oświetlenie żyrandol' },
  { type: 'mirror', name: 'Lustro', category: 'decor', width: 70, depth: 4, height: 110, elevation: 80, color: '#a68a6d', price: 300 },
];

export const getCatalogItem = (type: string): CatalogItem | undefined => CATALOG.find((c) => c.type === type);
