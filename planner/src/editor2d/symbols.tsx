import type { ReactElement } from 'react';
import type { Furniture } from '../types';
import { shade } from '../lib/materials';

interface Props {
  f: Furniture;
  /** Grubość linii w cm odpowiadająca 1 px na ekranie. */
  px: number;
}

/** Symbol mebla w rzucie z góry, w lokalnym układzie (środek w 0,0; tył mebla po stronie -y). */
export function FurnitureSymbol({ f, px }: Props): ReactElement {
  const w = f.width;
  const d = f.depth;
  const x0 = -w / 2;
  const y0 = -d / 2;
  const fill = f.color;
  const dark = shade(f.color, -0.35);
  const light = shade(f.color, 0.25);
  const sw = 1.2 * px;
  const common = { stroke: dark, strokeWidth: sw };
  const r = Math.min(w, d);

  switch (f.type) {
    case 'sofa':
    case 'armchair': {
      const arm = Math.min(w * 0.14, 22);
      const back = d * 0.26;
      const seats = f.type === 'sofa' ? Math.max(1, Math.round((w - 2 * arm) / 70)) : 1;
      const sw2 = (w - 2 * arm) / seats;
      return (
        <g>
          <rect x={x0} y={y0} width={w} height={d} rx={r * 0.12} fill={fill} {...common} />
          <rect x={x0} y={y0} width={w} height={back} rx={back * 0.4} fill={shade(f.color, -0.12)} {...common} />
          <rect x={x0} y={y0} width={arm} height={d} rx={arm * 0.4} fill={shade(f.color, -0.08)} {...common} />
          <rect x={-x0 - arm} y={y0} width={arm} height={d} rx={arm * 0.4} fill={shade(f.color, -0.08)} {...common} />
          {Array.from({ length: seats }, (_, i) => (
            <rect key={i} x={x0 + arm + i * sw2 + 2} y={y0 + back + 2} width={sw2 - 4} height={d - back - 6} rx={6} fill={light} {...common} />
          ))}
        </g>
      );
    }
    case 'sofa-corner': {
      const depthMain = Math.min(95, d * 0.55);
      const chaise = Math.min(100, w * 0.4);
      const back = 24;
      return (
        <g>
          <path
            d={`M${x0},${y0} H${-x0} V${-y0} H${-x0 - chaise} V${y0 + depthMain} H${x0} Z`}
            fill={fill}
            {...common}
            strokeLinejoin="round"
          />
          <rect x={x0} y={y0} width={w} height={back} rx={8} fill={shade(f.color, -0.12)} {...common} />
          <rect x={x0} y={y0} width={22} height={depthMain} rx={8} fill={shade(f.color, -0.08)} {...common} />
          <rect x={x0 + 26} y={y0 + back + 3} width={(w - chaise - 30) / 2 - 3} height={depthMain - back - 7} rx={6} fill={light} {...common} />
          <rect x={x0 + 26 + (w - chaise - 30) / 2} y={y0 + back + 3} width={(w - chaise - 30) / 2 - 3} height={depthMain - back - 7} rx={6} fill={light} {...common} />
          <rect x={-x0 - chaise + 3} y={y0 + back + 3} width={chaise - 6} height={d - back - 7} rx={6} fill={light} {...common} />
        </g>
      );
    }
    case 'bed-double':
    case 'bed-single': {
      const frame = 5;
      const pillowH = Math.min(35, d * 0.16);
      const pillows = f.type === 'bed-double' ? 2 : 1;
      const pw = (w - frame * 2 - 10 * (pillows + 1)) / pillows;
      const blanketY = y0 + frame + pillowH + 20;
      return (
        <g>
          <rect x={x0} y={y0} width={w} height={d} rx={4} fill={shade(f.color, -0.2)} {...common} />
          <rect x={x0 + frame} y={y0 + frame} width={w - frame * 2} height={d - frame * 2} rx={6} fill="#fbfaf7" {...common} />
          {Array.from({ length: pillows }, (_, i) => (
            <rect key={i} x={x0 + frame + 10 + i * (pw + 10)} y={y0 + frame + 8} width={pw} height={pillowH} rx={8} fill="#ffffff" {...common} />
          ))}
          <path d={`M${x0 + frame},${blanketY} H${-x0 - frame} V${-y0 - frame} H${x0 + frame} Z`} fill={fill} {...common} />
          <line x1={x0 + frame} y1={blanketY + 18} x2={-x0 - frame} y2={blanketY + 18} stroke={dark} strokeWidth={sw} strokeDasharray={`${4 * px} ${3 * px}`} />
        </g>
      );
    }
    case 'round-table':
      return (
        <g>
          <ellipse rx={w / 2} ry={d / 2} fill={fill} {...common} />
          <ellipse rx={w / 2 - 6} ry={d / 2 - 6} fill="none" stroke={light} strokeWidth={sw} />
        </g>
      );
    case 'bar-stool':
      return (
        <g>
          <circle r={r / 2} fill={fill} {...common} />
          <circle r={r / 2 - 6} fill={light} {...common} />
        </g>
      );
    case 'chair':
      return (
        <g>
          <rect x={x0 + 2} y={y0 + 6} width={w - 4} height={d - 8} rx={6} fill={light} {...common} />
          <rect x={x0} y={y0} width={w} height={8} rx={3} fill={fill} {...common} />
        </g>
      );
    case 'office-chair':
      return (
        <g>
          <circle r={r / 2 - 4} fill={shade(f.color, 0.15)} {...common} />
          <path d={`M${x0 + 6},${y0 + 14} Q0,${y0 - 6} ${-x0 - 6},${y0 + 14}`} fill="none" stroke={fill} strokeWidth={9} strokeLinecap="round" />
          <circle r={4} fill={dark} />
        </g>
      );
    case 'tv-stand':
      return (
        <g>
          <rect x={x0} y={y0} width={w} height={d} rx={2} fill={fill} {...common} />
          <rect x={x0 + w * 0.12} y={y0 + 4} width={w * 0.76} height={6} rx={2} fill="#111" />
          <line x1={0} y1={y0} x2={0} y2={-y0} stroke={light} strokeWidth={sw} />
        </g>
      );
    case 'bookshelf': {
      const n = Math.max(2, Math.round(w / 30));
      return (
        <g>
          <rect x={x0} y={y0} width={w} height={d} fill={fill} {...common} />
          {Array.from({ length: n - 1 }, (_, i) => (
            <line key={i} x1={x0 + ((i + 1) * w) / n} y1={y0} x2={x0 + ((i + 1) * w) / n} y2={-y0} stroke={dark} strokeWidth={sw} />
          ))}
        </g>
      );
    }
    case 'wardrobe': {
      const doors = Math.max(2, Math.round(w / 50));
      return (
        <g>
          <rect x={x0} y={y0} width={w} height={d} fill={fill} {...common} />
          <line x1={x0 + 4} y1={0} x2={-x0 - 4} y2={0} stroke={dark} strokeWidth={sw} strokeDasharray={`${6 * px} ${4 * px}`} />
          {Array.from({ length: doors - 1 }, (_, i) => (
            <line key={i} x1={x0 + ((i + 1) * w) / doors} y1={-y0 - 6} x2={x0 + ((i + 1) * w) / doors} y2={-y0} stroke={dark} strokeWidth={sw} />
          ))}
          <path d={`M${x0},${y0} L${-x0},${-y0} M${-x0},${y0} L${x0},${-y0}`} stroke={dark} strokeWidth={sw * 0.6} opacity={0.35} />
        </g>
      );
    }
    case 'rug':
      return (
        <g>
          <rect x={x0} y={y0} width={w} height={d} rx={3} fill={fill} opacity={0.85} {...common} />
          <rect x={x0 + 10} y={y0 + 10} width={w - 20} height={d - 20} rx={2} fill="none" stroke={light} strokeWidth={2 * px} strokeDasharray={`${5 * px} ${4 * px}`} />
        </g>
      );
    case 'kitchen-cabinet':
    case 'kitchen-island':
    case 'dresser':
    case 'sideboard':
    case 'nightstand':
    case 'filing-cabinet':
      return (
        <g>
          <rect x={x0} y={y0} width={w} height={d} rx={1.5} fill={fill} {...common} />
          <line x1={x0} y1={-y0 - 4} x2={-x0} y2={-y0 - 4} stroke={dark} strokeWidth={sw} />
          {f.type === 'kitchen-island' && <rect x={x0 + 4} y={y0 + 4} width={w - 8} height={d - 12} fill="none" stroke={light} strokeWidth={sw} />}
        </g>
      );
    case 'wall-cabinet':
      return (
        <rect x={x0} y={y0} width={w} height={d} fill={fill} fillOpacity={0.35} stroke={dark} strokeWidth={sw} strokeDasharray={`${5 * px} ${3 * px}`} />
      );
    case 'kitchen-sink':
      return (
        <g>
          <rect x={x0} y={y0} width={w} height={d} rx={1.5} fill={fill} {...common} />
          <rect x={x0 + 8} y={y0 + 8} width={w - 16} height={d - 18} rx={6} fill="#cfd5db" stroke="#8a949e" strokeWidth={sw} />
          <circle cx={0} cy={y0 + 4} r={2.5} fill="#8a949e" />
        </g>
      );
    case 'stove':
      return (
        <g>
          <rect x={x0} y={y0} width={w} height={d} rx={1.5} fill={fill} {...common} />
          {[
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
          ].map(([sx, sy], i) => (
            <circle key={i} cx={(sx * w) / 4.4} cy={(sy * d) / 4.6} r={Math.min(w, d) / 7} fill="none" stroke="#9aa0a6" strokeWidth={2 * px} />
          ))}
        </g>
      );
    case 'fridge':
      return (
        <g>
          <rect x={x0} y={y0} width={w} height={d} rx={3} fill={fill} {...common} />
          <line x1={x0} y1={-y0 - 6} x2={-x0} y2={-y0 - 6} stroke={dark} strokeWidth={sw} />
          <text x={0} y={2} fontSize={Math.min(w, d) / 4} textAnchor="middle" dominantBaseline="middle" fill={dark}>
            ❄
          </text>
        </g>
      );
    case 'bathtub':
      return (
        <g>
          <rect x={x0} y={y0} width={w} height={d} rx={6} fill={fill} {...common} />
          <rect x={x0 + 7} y={y0 + 7} width={w - 14} height={d - 14} rx={Math.min(d, w) * 0.35} fill="#eef4f7" {...common} />
          <circle cx={x0 + 20} cy={0} r={3} fill={dark} />
        </g>
      );
    case 'shower':
      return (
        <g>
          <rect x={x0} y={y0} width={w} height={d} fill="#eef4f7" {...common} />
          <path d={`M${x0},${y0} L${-x0},${-y0} M${-x0},${y0} L${x0},${-y0}`} stroke={dark} strokeWidth={sw * 0.7} opacity={0.5} />
          <circle r={4} fill="none" stroke={dark} strokeWidth={sw} />
        </g>
      );
    case 'toilet':
      return (
        <g>
          <rect x={x0} y={y0} width={w} height={d * 0.28} rx={3} fill={fill} {...common} />
          <ellipse cx={0} cy={y0 + d * 0.28 + (d * 0.72) / 2 - 1} rx={w / 2 - 1} ry={(d * 0.72) / 2} fill={fill} {...common} />
          <ellipse cx={0} cy={y0 + d * 0.28 + (d * 0.72) / 2} rx={w / 2 - 7} ry={(d * 0.72) / 2 - 8} fill="#eef4f7" {...common} />
        </g>
      );
    case 'washbasin':
      return (
        <g>
          <rect x={x0} y={y0} width={w} height={d} rx={3} fill={fill} {...common} />
          <ellipse cx={0} cy={2} rx={w * 0.3} ry={d * 0.3} fill="#eef4f7" {...common} />
          <circle cx={0} cy={y0 + 6} r={2.5} fill="#8a949e" />
        </g>
      );
    case 'washing-machine':
      return (
        <g>
          <rect x={x0} y={y0} width={w} height={d} rx={3} fill={fill} {...common} />
          <circle r={Math.min(w, d) * 0.3} fill="#dfe6ea" {...common} />
        </g>
      );
    case 'plant': {
      const leaves = 7;
      return (
        <g>
          <circle r={r * 0.3} fill="#8a6a4f" {...common} />
          {Array.from({ length: leaves }, (_, i) => {
            const a = (i / leaves) * Math.PI * 2;
            return (
              <ellipse
                key={i}
                cx={Math.cos(a) * r * 0.25}
                cy={Math.sin(a) * r * 0.25}
                rx={r * 0.26}
                ry={r * 0.11}
                transform={`rotate(${(a * 180) / Math.PI} ${Math.cos(a) * r * 0.25} ${Math.sin(a) * r * 0.25})`}
                fill={i % 2 ? fill : shade(f.color, 0.15)}
                {...common}
              />
            );
          })}
        </g>
      );
    }
    case 'floor-lamp':
      return (
        <g>
          <circle r={r / 2} fill="#fff6d8" {...common} />
          <circle r={r / 6} fill={fill} />
        </g>
      );
    case 'pendant-lamp':
      return (
        <g>
          <circle r={r / 2} fill={fill} fillOpacity={0.3} stroke={dark} strokeWidth={sw} strokeDasharray={`${4 * px} ${3 * px}`} />
          <circle r={3} fill={dark} />
        </g>
      );
    case 'mirror':
      return <rect x={x0} y={y0} width={w} height={d} fill="#cfe3ee" {...common} />;
    case 'desk':
    case 'dining-table':
    case 'coffee-table':
    default:
      return (
        <g>
          <rect x={x0} y={y0} width={w} height={d} rx={3} fill={fill} {...common} />
          <rect x={x0 + 4} y={y0 + 4} width={w - 8} height={d - 8} rx={2} fill="none" stroke={light} strokeWidth={sw} />
        </g>
      );
  }
}
