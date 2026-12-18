import { useEffect } from 'react';
import { X } from 'lucide-react';
import { useStore } from '../store/useStore';

export function Toasts() {
  const toasts = useStore((s) => s.toasts);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="toast">
          {t.text}
        </div>
      ))}
    </div>
  );
}

const SHORTCUTS: [string, string][] = [
  ['V', 'Zaznaczanie i przesuwanie'],
  ['H / Spacja + przeciągnij', 'Przesuwanie widoku'],
  ['R', 'Pomieszczenie prostokątne'],
  ['P', 'Pomieszczenie wielokątne'],
  ['W', 'Rysowanie ścian'],
  ['D / O', 'Wstawianie drzwi / okien'],
  ['M', 'Miarka'],
  ['Q / E', 'Obrót mebla o 15° (z Shift o 90°)'],
  ['Strzałki', 'Przesuń zaznaczenie o 1 cm (Shift – 10 cm)'],
  ['Ctrl + D', 'Duplikuj'],
  ['Delete', 'Usuń zaznaczenie'],
  ['Ctrl + Z / Ctrl + Y', 'Cofnij / ponów'],
  ['Ctrl + S', 'Zapisz projekt do pliku'],
  ['F', 'Dopasuj widok 2D'],
  ['1 / 2 / 3', 'Widok 2D / 2D+3D / 3D'],
  ['Alt (podczas przeciągania)', 'Wyłącz przyciąganie'],
  ['Esc', 'Przerwij / odznacz'],
];

export function HelpModal() {
  const show = useStore((s) => s.showHelp);
  const setShow = useStore((s) => s.setShowHelp);

  useEffect(() => {
    if (!show) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setShow(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [show, setShow]);

  if (!show) return null;
  return (
    <div className="modal-backdrop" onClick={() => setShow(false)}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="help-title" onClick={(e) => e.stopPropagation()}>
        <header>
          <h2 id="help-title">Jak korzystać z Planera</h2>
          <button type="button" className="icon-btn" onClick={() => setShow(false)} aria-label="Zamknij">
            <X size={18} />
          </button>
        </header>
        <div className="modal-body">
          <ol className="steps">
            <li>
              <strong>Narysuj układ.</strong> Narzędziem <em>Pomieszczenie</em> przeciągnij prostokąt – ściany powstaną automatycznie. Nietypowe kształty
              utworzysz narzędziem wielokątnym lub rysując ściany.
            </li>
            <li>
              <strong>Dodaj drzwi i okna</strong> klikając na ścianę. Przeciągnij je, aby przesunąć; kierunek otwierania zmienisz w panelu po prawej.
            </li>
            <li>
              <strong>Urządź wnętrze.</strong> Przeciągnij meble z katalogu na rzut. Meble „przyklejają się” do ścian; obracaj je uchwytem lub klawiszami Q/E.
            </li>
            <li>
              <strong>Oglądaj w 3D.</strong> Obracaj kamerę myszą, zmieniaj porę dnia albo wybierz tryb <em>Spacer</em>, by przejść się po mieszkaniu.
            </li>
          </ol>
          <h3>Skróty klawiszowe</h3>
          <dl className="shortcuts">
            {SHORTCUTS.map(([k, v]) => (
              <div key={k}>
                <dt>
                  <kbd>{k}</kbd>
                </dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  );
}
