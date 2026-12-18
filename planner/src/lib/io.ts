import type { Project } from '../types';

const safeName = (name: string) => (name || 'projekt').replace(/[^\p{L}\p{N}\-_ ]+/gu, '').trim().replace(/\s+/g, '-') || 'projekt';

function download(href: string, filename: string) {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function exportProjectJSON(p: Project): void {
  const blob = new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  download(url, `${safeName(p.name)}.planer.json`);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function readProjectFile(file: File): Promise<Project> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Nie udało się odczytać pliku'));
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result)) as Project;
        if (!data || data.version !== 1 || !Array.isArray(data.walls) || !Array.isArray(data.furniture)) {
          reject(new Error('To nie jest prawidłowy plik projektu'));
          return;
        }
        resolve(data);
      } catch {
        reject(new Error('Plik jest uszkodzony (niepoprawny JSON)'));
      }
    };
    reader.readAsText(file);
  });
}

/** Eksport rzutu 2D do PNG – serializuje SVG edytora i rysuje go na kanwie. */
export async function exportPlanPNG(svg: SVGSVGElement, name: string, scale = 2): Promise<void> {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const { width, height } = svg.getBoundingClientRect();
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  // zmienne CSS nie działają poza dokumentem – wstawiamy obliczone kolory
  const styles = getComputedStyle(document.documentElement);
  let markup = new XMLSerializer().serializeToString(clone);
  markup = markup.replace(/var\((--[\w-]+)\)/g, (_, v: string) => styles.getPropertyValue(v).trim() || '#000');
  const css = `text{font-family:Inter,system-ui,sans-serif}.room-label{fill:#1f2937}.room-area{fill:#4b5563}.dim-bg{fill:#ffffff;fill-opacity:.85}.dim-text{fill:#374151}.handle{display:none}`;
  markup = markup.replace(/<defs>/, `<defs><style>${css}</style>`);

  const img = new Image();
  const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml;charset=utf-8' }));
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Nie udało się wyrenderować rzutu'));
    img.src = url;
  });
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  URL.revokeObjectURL(url);
  download(canvas.toDataURL('image/png'), `${safeName(name)}-rzut.png`);
}
