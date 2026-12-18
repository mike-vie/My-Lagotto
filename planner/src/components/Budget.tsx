import { useMemo } from 'react';
import { useStore } from '../store/useStore';
import { getCatalogItem } from '../lib/catalog';
import { getFloorMaterial } from '../lib/materials';
import { formatArea, polygonArea, wallLength } from '../lib/geometry';

const pln = new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'PLN', maximumFractionDigits: 0 });

/** Orientacyjny kosztorys: podłogi, malowanie ścian i wyposażenie. */
export function Budget() {
  const project = useStore((s) => s.project);
  const select = useStore((s) => s.select);

  const data = useMemo(() => {
    const floors = project.rooms.map((r) => {
      const m2 = polygonArea(r.points) / 10000;
      const mat = getFloorMaterial(r.floor);
      return { id: r.id, name: r.name, material: mat.name, m2, cost: m2 * mat.pricePerM2 };
    });
    // powierzchnia ścian do malowania (obie strony), minus otwory
    const wallArea =
      project.walls.reduce((s, w) => s + (wallLength(w) * w.height * 2) / 10000, 0) -
      project.openings.reduce((s, o) => s + (o.width * o.height * 2) / 10000, 0);
    const paint = Math.max(0, wallArea) * 25;
    const groups = new Map<string, { name: string; qty: number; unit: number }>();
    for (const f of project.furniture) {
      const unit = getCatalogItem(f.type)?.price ?? 0;
      const key = `${f.type}|${f.name}`;
      const g = groups.get(key) ?? { name: f.name, qty: 0, unit };
      g.qty++;
      groups.set(key, g);
    }
    const furniture = [...groups.values()].sort((a, b) => b.unit * b.qty - a.unit * a.qty);
    const floorTotal = floors.reduce((s, f) => s + f.cost, 0);
    const furnitureTotal = furniture.reduce((s, f) => s + f.unit * f.qty, 0);
    const doors = project.openings.filter((o) => o.kind === 'door').length;
    const windows = project.openings.filter((o) => o.kind === 'window').length;
    const openingsTotal = doors * 1200 + windows * 1800;
    return { floors, floorTotal, wallArea, paint, furniture, furnitureTotal, doors, windows, openingsTotal, total: floorTotal + paint + furnitureTotal + openingsTotal };
  }, [project]);

  const totalArea = project.rooms.reduce((s, r) => s + polygonArea(r.points), 0);

  return (
    <div className="budget">
      <div className="budget-total">
        <span className="muted small">Szacunkowy koszt całkowity</span>
        <strong>{pln.format(data.total)}</strong>
        <span className="muted small">
          {formatArea(totalArea)} · {project.rooms.length} pom. · {project.furniture.length} elem.
        </span>
      </div>

      <BudgetBar
        parts={[
          { label: 'Podłogi', value: data.floorTotal, color: 'var(--c1)' },
          { label: 'Malowanie', value: data.paint, color: 'var(--c2)' },
          { label: 'Stolarka', value: data.openingsTotal, color: 'var(--c3)' },
          { label: 'Wyposażenie', value: data.furnitureTotal, color: 'var(--c4)' },
        ]}
        total={data.total}
      />

      <h4>Podłogi</h4>
      <table className="budget-table">
        <tbody>
          {data.floors.map((f) => (
            <tr key={f.id} onClick={() => select({ kind: 'room', id: f.id })} className="clickable">
              <td>
                {f.name}
                <small>
                  {f.material} · {f.m2.toFixed(1)} m²
                </small>
              </td>
              <td className="num">{pln.format(f.cost)}</td>
            </tr>
          ))}
          {!data.floors.length && (
            <tr>
              <td className="muted">Brak pomieszczeń</td>
            </tr>
          )}
        </tbody>
      </table>

      <h4>Ściany i stolarka</h4>
      <table className="budget-table">
        <tbody>
          <tr>
            <td>
              Malowanie<small>{data.wallArea.toFixed(1)} m² × 25 zł</small>
            </td>
            <td className="num">{pln.format(data.paint)}</td>
          </tr>
          <tr>
            <td>
              Drzwi i okna<small>
                {data.doors} drzwi · {data.windows} okien
              </small>
            </td>
            <td className="num">{pln.format(data.openingsTotal)}</td>
          </tr>
        </tbody>
      </table>

      <h4>Wyposażenie</h4>
      <table className="budget-table">
        <tbody>
          {data.furniture.map((f) => (
            <tr key={f.name}>
              <td>
                {f.name}
                <small>
                  {f.qty} × {pln.format(f.unit)}
                </small>
              </td>
              <td className="num">{pln.format(f.unit * f.qty)}</td>
            </tr>
          ))}
          {!data.furniture.length && (
            <tr>
              <td className="muted">Brak mebli</td>
            </tr>
          )}
        </tbody>
      </table>
      <p className="muted small">Ceny orientacyjne – służą jedynie do porównania wariantów aranżacji.</p>
    </div>
  );
}

function BudgetBar({ parts, total }: { parts: { label: string; value: number; color: string }[]; total: number }) {
  return (
    <div className="budget-bar-wrap">
      <div className="budget-bar">
        {parts.map((p) => (
          <span key={p.label} style={{ width: total ? `${(p.value / total) * 100}%` : 0, background: p.color }} title={`${p.label}: ${pln.format(p.value)}`} />
        ))}
      </div>
      <div className="budget-legend">
        {parts.map((p) => (
          <span key={p.label}>
            <i style={{ background: p.color }} />
            {p.label}
          </span>
        ))}
      </div>
    </div>
  );
}
