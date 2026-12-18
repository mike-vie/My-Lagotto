import { useMemo, useState } from 'react';
import { ChevronRight, Search, X } from 'lucide-react';
import { CATALOG, CATEGORIES, type CatalogItem } from '../lib/catalog';
import { useStore } from '../store/useStore';
import { FurnitureSymbol } from '../editor2d/symbols';
import { furnitureFromCatalog } from '../lib/templates';
import { Budget } from './Budget';

export function LeftPanel() {
  const [tab, setTab] = useState<'catalog' | 'budget'>('catalog');
  return (
    <aside className="panel left-panel">
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'catalog'} className={tab === 'catalog' ? 'active' : ''} onClick={() => setTab('catalog')}>
          Katalog mebli
        </button>
        <button type="button" role="tab" aria-selected={tab === 'budget'} className={tab === 'budget' ? 'active' : ''} onClick={() => setTab('budget')}>
          Kosztorys
        </button>
      </div>
      {tab === 'catalog' ? <Catalog /> : <Budget />}
    </aside>
  );
}

function Catalog() {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<Record<string, boolean>>({ living: true });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CATALOG;
    return CATALOG.filter((c) => `${c.name} ${c.tags ?? ''}`.toLowerCase().includes(q));
  }, [query]);

  return (
    <div className="catalog">
      <div className="search">
        <Search size={16} />
        <input placeholder="Szukaj mebli…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Szukaj w katalogu" />
        {query && (
          <button type="button" onClick={() => setQuery('')} aria-label="Wyczyść">
            <X size={14} />
          </button>
        )}
      </div>
      <p className="muted small catalog-hint">Przeciągnij element na rzut lub kliknij, aby dodać go na środku widoku.</p>
      <div className="catalog-scroll">
        {CATEGORIES.map((cat) => {
          const items = filtered.filter((i) => i.category === cat.id);
          if (!items.length) return null;
          const isOpen = query ? true : !!open[cat.id];
          return (
            <section key={cat.id} className="cat">
              <button type="button" className="cat-head" onClick={() => setOpen((o) => ({ ...o, [cat.id]: !isOpen }))} aria-expanded={isOpen}>
                <ChevronRight size={15} className={`chev ${isOpen ? 'open' : ''}`} />
                {cat.name}
                <span className="count">{items.length}</span>
              </button>
              {isOpen && (
                <div className="cat-grid">
                  {items.map((item) => (
                    <CatalogCard key={item.type} item={item} />
                  ))}
                </div>
              )}
            </section>
          );
        })}
        {!filtered.length && <p className="muted empty">Brak wyników dla „{query}”.</p>}
      </div>
    </div>
  );
}

function CatalogCard({ item }: { item: CatalogItem }) {
  const f = useMemo(() => furnitureFromCatalog(item.type, 0, 0), [item.type]);
  const pad = 8;
  const size = Math.max(f.width, f.depth) + pad * 2;
  const px = size / 64;

  const addAtCenter = () => {
    // środek widocznej części planu – przybliżenie: środek ciężkości projektu
    const p = useStore.getState().project;
    const pts = p.rooms.flatMap((r) => r.points);
    const c = pts.length ? { x: pts.reduce((s, q) => s + q.x, 0) / pts.length, y: pts.reduce((s, q) => s + q.y, 0) / pts.length } : { x: 300, y: 300 };
    useStore.getState().addFurniture(item.type, { x: Math.round(c.x / 5) * 5, y: Math.round(c.y / 5) * 5 });
  };

  return (
    <button
      type="button"
      className="cat-card"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('application/x-furniture', item.type);
        e.dataTransfer.effectAllowed = 'copy';
      }}
      onClick={addAtCenter}
      title={`${item.name} – ${item.width}×${item.depth}×${item.height} cm`}
    >
      <svg viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`} className="cat-thumb" aria-hidden>
        <FurnitureSymbol f={f} px={px} />
      </svg>
      <span className="cat-name">{item.name}</span>
      <span className="cat-dims">
        {item.width}×{item.depth} cm
      </span>
    </button>
  );
}
