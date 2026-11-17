import type { PhotoAngle, WearGrade } from '../types/domain';

/**
 * Ilustrações SVG geradas em tempo de execução para os produtos de demonstração.
 * Substituídas por fotos reais quando o administrador cadastra produtos.
 */
export interface ShoePalette {
  upper: string;
  accent: string;
  sole: string;
  bg: string;
}

const WEAR_LEVEL: Record<WearGrade, number> = { DS: 0, VNDS: 1, '9': 2, '8': 3, '7': 4, '6': 6 };

function creases(level: number, color: string): string {
  if (!level) return '';
  const lines: string[] = [];
  for (let i = 0; i < level; i++) {
    const x = 300 + i * 22;
    lines.push(`<path d="M${x} ${232 + (i % 2) * 6} q 10 -14 22 -2" stroke="${color}" stroke-opacity=".35" stroke-width="3" fill="none" stroke-linecap="round"/>`);
  }
  return lines.join('');
}

function dirt(level: number): string {
  if (level < 3) return '';
  const dots: string[] = [];
  for (let i = 0; i < level * 3; i++) {
    const x = 160 + ((i * 53) % 420);
    const y = 318 + ((i * 17) % 18);
    dots.push(`<circle cx="${x}" cy="${y}" r="${2 + (i % 3)}" fill="#57534e" fill-opacity=".35"/>`);
  }
  return dots.join('');
}

function sideView(p: ShoePalette, wear: number, flip: boolean): string {
  const t = flip ? 'transform="translate(800 0) scale(-1 1)"' : '';
  return `<g ${t}>
    <ellipse cx="400" cy="372" rx="300" ry="16" fill="#000" fill-opacity=".12"/>
    <path d="M110 330 C 110 300 130 286 160 282 L 600 282 C 660 282 700 300 702 330 L 702 344 C 702 356 690 362 676 362 L 128 362 C 116 362 110 352 110 344 Z" fill="${p.sole}"/>
    <path d="M110 334 L 702 334" stroke="#000" stroke-opacity=".12" stroke-width="3"/>
    <path d="M128 296 C 120 220 150 170 200 156 L 300 132 C 330 124 352 140 372 166 L 440 230 C 470 252 520 258 580 262 C 640 266 690 280 698 300 L 698 312 L 128 312 Z" fill="${p.upper}"/>
    <path d="M300 132 C 330 124 352 140 372 166 L 440 230 C 400 236 350 226 316 196 C 296 176 290 150 300 132 Z" fill="${p.accent}" fill-opacity=".9"/>
    <path d="M190 270 C 260 230 380 236 470 262 C 520 276 560 286 640 290" stroke="${p.accent}" stroke-width="22" fill="none" stroke-linecap="round"/>
    <path d="M150 170 C 170 150 200 146 222 152" stroke="#000" stroke-opacity=".2" stroke-width="6" fill="none"/>
    ${[0, 1, 2, 3, 4].map((i) => `<circle cx="${352 + i * 20}" cy="${178 + i * 14}" r="5" fill="#fff" fill-opacity=".85"/>`).join('')}
    ${creases(wear, '#000')}
    ${dirt(wear)}
  </g>`;
}

function soleView(p: ShoePalette, wear: number): string {
  const tread = Array.from({ length: 14 }, (_, i) => {
    const y = 150 + i * 36;
    return `<path d="M${330 - (i > 9 ? (i - 9) * 8 : 0)} ${y} L ${470 + (i > 9 ? -(i - 9) * 8 : 0)} ${y}" stroke="#000" stroke-opacity="${0.25 - Math.min(wear, 6) * 0.03}" stroke-width="10" stroke-linecap="round"/>`;
  }).join('');
  return `<g>
    <path d="M400 110 C 500 110 520 200 512 300 C 504 380 470 420 470 520 C 470 610 440 660 400 660 C 360 660 330 610 330 520 C 330 420 296 380 288 300 C 280 200 300 110 400 110 Z" fill="${p.sole}" stroke="#000" stroke-opacity=".15" stroke-width="4"/>
    ${tread}
    <circle cx="400" cy="230" r="34" fill="none" stroke="${p.accent}" stroke-width="8"/>
    ${wear >= 3 ? `<ellipse cx="380" cy="600" rx="40" ry="26" fill="#57534e" fill-opacity="${0.08 * wear}"/>` : ''}
  </g>`;
}

function insoleView(p: ShoePalette, wear: number): string {
  return `<g>
    <path d="M400 120 C 490 120 510 200 504 290 C 498 370 470 410 470 510 C 470 600 440 650 400 650 C 360 650 330 600 330 510 C 330 410 302 370 296 290 C 290 200 310 120 400 120 Z" fill="${p.upper}" stroke="#000" stroke-opacity=".2" stroke-width="5"/>
    <path d="M400 150 C 470 150 486 214 480 288 C 474 360 450 400 450 500 C 450 580 430 620 400 620 C 370 620 350 580 350 500 C 350 400 326 360 320 288 C 314 214 330 150 400 150 Z" fill="#f5f5f4"/>
    <text x="400" y="300" font-family="Arial Black, Arial" font-size="34" text-anchor="middle" fill="${p.accent}" fill-opacity="${1 - wear * 0.12}">PR</text>
    ${wear >= 2 ? `<ellipse cx="410" cy="240" rx="50" ry="70" fill="#78716c" fill-opacity="${0.05 * wear}"/><ellipse cx="400" cy="560" rx="34" ry="44" fill="#78716c" fill-opacity="${0.06 * wear}"/>` : ''}
  </g>`;
}

function topView(p: ShoePalette): string {
  return `<g>
    <path d="M400 120 C 480 120 500 210 494 300 C 488 380 470 420 470 520 C 470 610 440 650 400 650 C 360 650 330 610 330 520 C 330 420 312 380 306 300 C 300 210 320 120 400 120 Z" fill="${p.sole}"/>
    <path d="M400 140 C 466 140 482 214 476 300 C 470 370 452 410 452 510 C 452 590 430 626 400 626 C 370 626 348 590 348 510 C 348 410 330 370 324 300 C 318 214 334 140 400 140 Z" fill="${p.upper}"/>
    <path d="M370 250 L 430 250 L 436 470 L 364 470 Z" fill="${p.accent}"/>
    ${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M372 ${270 + i * 32} L 428 ${282 + i * 32}" stroke="#fff" stroke-width="7" stroke-linecap="round"/>`).join('')}
  </g>`;
}

function boxView(p: ShoePalette): string {
  return `<g>
    <path d="M150 300 L 400 220 L 650 300 L 400 380 Z" fill="${p.accent}"/>
    <path d="M150 300 L 400 380 L 400 560 L 150 480 Z" fill="${p.upper}"/>
    <path d="M650 300 L 400 380 L 400 560 L 650 480 Z" fill="${p.sole}" stroke="#000" stroke-opacity=".1"/>
    <text x="270" y="440" font-family="Arial Black, Arial" font-size="40" fill="#fff" fill-opacity=".85" transform="skewY(18) translate(0 -88)">PASSO</text>
  </g>`;
}

const LABEL: Partial<Record<PhotoAngle, string>> = {
  lateral: 'LATERAL',
  lateral_interna: 'LATERAL INTERNA',
  frontal: 'FRONTAL',
  traseira: 'TRASEIRA',
  superior: 'SUPERIOR',
  solado: 'SOLADO',
  palmilha: 'PALMILHA',
  caixa: 'CAIXA',
  detalhe: 'DETALHE',
};

export function shoeSvg(p: ShoePalette, angle: PhotoAngle, grade: WearGrade = 'DS'): string {
  const wear = WEAR_LEVEL[grade];
  let body: string;
  switch (angle) {
    case 'solado':
      body = soleView(p, wear);
      break;
    case 'palmilha':
      body = insoleView(p, wear);
      break;
    case 'superior':
    case 'frontal':
      body = topView(p);
      break;
    case 'caixa':
      body = boxView(p);
      break;
    case 'lateral_interna':
    case 'traseira':
      body = sideView(p, wear, true);
      break;
    default:
      body = sideView(p, wear, false);
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800">
  <defs><radialGradient id="g" cx="50%" cy="40%" r="75%"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="${p.bg}"/></radialGradient></defs>
  <rect width="800" height="800" fill="url(#g)"/>
  ${body}
  <text x="40" y="760" font-family="Arial, sans-serif" font-size="22" letter-spacing="4" fill="#000" fill-opacity=".35">${LABEL[angle] ?? ''}</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
