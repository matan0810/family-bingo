/** The results as a picture for sharing, drawn by hand in the site's own colours and typefaces. */
import { winnersOf } from '../../shared/game/places';
import type { Result } from '../store/select';
import { alpha, mix } from './colors';

export interface Picture {
  results: readonly Result[];
  headline: string;
  title: string;
  brand: string;
  shout: string;
  dir: string;
}

const W = 1080;
const H = 1350;
const DISPLAY = "'Secular One', Rubik, sans-serif";
/** A board's side, by how many share the first place. */
const BOARDS = [540, 430, 310];
/** Beyond these, only counted. */
const MOST_FACES = 14;

type Pen = CanvasRenderingContext2D;
type Colors = ReturnType<typeof colors>;

function colors() {
  const style = getComputedStyle(document.documentElement);
  const token = (name: string) => style.getPropertyValue(`--${name}`).trim();
  return {
    bg: token('bg'),
    card: token('card'),
    ink: token('ink'),
    muted: token('muted'),
    line: token('line'),
    hot: token('hot'),
    orange: token('orange'),
    sun: token('sun'),
    sky: token('sky'),
    onHot: token('on-hot'),
    onSun: token('on-sun'),
  };
}

function box(pen: Pen, x: number, y: number, w: number, h: number, r: number, fill: string) {
  pen.beginPath();
  pen.roundRect(x, y, w, h, r);
  pen.fillStyle = fill;
  pen.fill();
}
function edge(pen: Pen, width: number, color: string) {
  pen.lineWidth = width;
  pen.strokeStyle = color;
  pen.stroke();
}
function circle(pen: Pen, x: number, y: number, r: number, fill: string) {
  pen.beginPath();
  pen.arc(x, y, r, 0, Math.PI * 2);
  pen.fillStyle = fill;
  pen.fill();
}
/** Centred on a point, and made smaller until it fits. */
function write(
  pen: Pen,
  text: string,
  x: number,
  y: number,
  size: number,
  { font = DISPLAY, most = W }: { font?: string; most?: number } = {},
) {
  pen.font = `400 ${size}px ${font}`;
  const wide = pen.measureText(text).width;
  if (wide > most) pen.font = `400 ${(size * most) / wide}px ${font}`;
  pen.fillText(text, x, y);
}
const face = (pen: Pen, r: Result, x: number, y: number, size: number, c: Colors) => {
  circle(pen, x, y, size / 2, mix(r.color, c.card, 0.24));
  pen.beginPath();
  pen.arc(x, y, size * 0.4725, 0, Math.PI * 2);
  edge(pen, size * 0.055, r.color);
  pen.fillStyle = c.ink;
  write(pen, r.emoji, x, y + size * 0.03, size * 0.56);
};

function background(pen: Pen, c: Colors) {
  pen.fillStyle = c.bg;
  pen.fillRect(0, 0, W, H);
  for (const [x, y, r, color, a] of [
    [0.08 * W, 0.04 * H, 620, c.sun, 0.4],
    [W, 0.35 * H, 680, c.hot, 0.28],
    [0, H, 720, c.sky, 0.32],
  ] as const) {
    const wash = pen.createRadialGradient(x, y, 0, x, y, r);
    wash.addColorStop(0, alpha(color, a));
    wash.addColorStop(1, alpha(color, 0));
    pen.fillStyle = wash;
    pen.fillRect(0, 0, W, H);
  }
}

/** The winning card, tilted as on the site, with its player on top. */
function winner(pen: Pen, r: Result, x: number, y: number, side: number, shout: string, c: Colors) {
  const n = Math.sqrt(r.cells.length);
  const u = side / (n * 8 + 1.6);
  const from = -side / 2;
  pen.save();
  pen.translate(x, y);
  pen.rotate((-5 * Math.PI) / 180);
  box(pen, from, from + u * 0.8, side, side, u * 3, mix(r.color, c.line, 0.55));
  box(pen, from, from, side, side, u * 3, mix(r.color, c.card, 0.18));
  edge(pen, u * 0.26, mix(r.color, c.line, 0.45));
  for (const [k, { emoji, on, inLine }] of r.cells.entries()) {
    const cx = from + u * (1.3 + 8 * (pen.direction === 'rtl' ? n - 1 - (k % n) : k % n));
    const cy = from + u * (1.3 + 8 * Math.floor(k / n));
    const size = u * 7;
    const strong = inLine ? c.sun : r.color;
    if (on) box(pen, cx, cy + u * 0.4, size, size, u * 1.9, mix(r.color, '#000', 0.6));
    box(pen, cx, cy, size, size, u * 1.9, on ? mix(strong, c.card, inLine ? 0.34 : 0.22) : c.card);
    edge(pen, u * 0.24, on ? strong : c.line);
    pen.globalAlpha = on ? 1 : 0.3;
    pen.fillStyle = c.ink;
    if (emoji) write(pen, emoji, cx + size / 2, cy + size / 2 + u * 0.2, u * 3.7);
    pen.globalAlpha = 1;
  }
  // Over every cell, not under the next one.
  for (const [k, { on }] of r.cells.entries()) {
    if (!on) continue;
    const rtl = pen.direction === 'rtl';
    const left = from + u * (1.3 + 8 * (rtl ? n - 1 - (k % n) : k % n));
    const at = [
      left + u * (rtl ? 0.45 : 6.55),
      from + u * (1.3 + 8 * Math.floor(k / n) + 6.55),
    ] as const;
    circle(pen, ...at, u * 1.25, c.card);
    circle(pen, ...at, u * 1.02, mix(r.color, '#000', 0.85));
    pen.beginPath();
    pen.moveTo(at[0] - u * 0.45, at[1]);
    pen.lineTo(at[0] - u * 0.1, at[1] + u * 0.38);
    pen.lineTo(at[0] + u * 0.48, at[1] - u * 0.36);
    pen.lineCap = 'round';
    pen.lineJoin = 'round';
    edge(pen, u * 0.3, c.onHot);
  }
  if (r.bingo) {
    pen.save();
    pen.translate(from + side * 0.1, from + side * 0.15);
    pen.rotate((-13 * Math.PI) / 180);
    const size = side * 0.118;
    pen.font = `400 ${size}px ${DISPLAY}`;
    const w = pen.measureText(shout).width + size * 1.4;
    box(pen, -w / 2, -size * 0.7, w, size * 1.7, size * 0.55, mix(c.hot, '#000', 0.48));
    box(pen, -w / 2, -size * 0.86, w, size * 1.7, size * 0.55, mix(c.hot, '#000', 0.74));
    pen.fillStyle = c.onHot;
    write(pen, shout, 0, 0, size);
    pen.restore();
  }
  pen.restore();
  face(pen, r, x - side * 0.045, y - side * 0.56, side * 0.35, c);
}

/** The others, by place, in one row or two. */
function others(pen: Pen, all: readonly Result[], c: Colors) {
  const shown = all.slice(0, all.length > MOST_FACES ? MOST_FACES - 1 : MOST_FACES);
  const spots = shown.length + (shown.length < all.length ? 1 : 0);
  const perRow = spots > 6 ? Math.ceil(spots / 2) : spots;
  const size = spots > 6 ? 74 : 104;
  const step = Math.min(size * 1.45, (W - 100) / Math.max(1, perRow));
  const spot = (k: number) => {
    const row = Math.floor(k / perRow);
    const inRow = Math.min(perRow, spots - row * perRow);
    const across = (k % perRow) - (inRow - 1) / 2;
    return [
      W / 2 + across * step * (pen.direction === 'rtl' ? -1 : 1),
      (spots > 6 ? 1040 : 1066) + row * (size + 44),
    ] as const;
  };
  for (const [k, r] of shown.entries()) {
    const [x, y] = spot(k);
    face(pen, r, x, y, size, c);
    const badge = [x + size * 0.36, y - size * 0.36] as const;
    circle(pen, ...badge, size * 0.2, c.card);
    circle(pen, ...badge, size * 0.165, r.place <= 3 ? c.sun : c.ink);
    pen.fillStyle = r.place <= 3 ? c.onSun : c.card;
    write(pen, String(r.place), badge[0], badge[1] + size * 0.01, size * 0.2);
    pen.fillStyle = c.ink;
    write(pen, r.player, x, y + size * 0.5 + 24, size * 0.3, { most: step - 8 });
  }
  if (spots > shown.length) {
    const [x, y] = spot(shown.length);
    pen.fillStyle = c.muted;
    write(pen, `+${all.length - shown.length}`, x, y, size * 0.5);
  }
}

const icon = async () => {
  const image = new Image();
  image.src = `${import.meta.env.BASE_URL}icons/icon-192.png`;
  await image.decode();
  return image;
};

export async function drawPicture({ results, headline, title, brand, shout, dir }: Picture) {
  const words = [headline, title, brand, shout, ...results.map((r) => r.player), '0123'].join('');
  const [mark] = await Promise.all([
    icon(),
    document.fonts.load(`400 40px 'Secular One'`, words),
    document.fonts.load('400 40px Rubik', words),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const pen = canvas.getContext('2d');
  if (!pen) throw new Error('No canvas');
  const c = colors();
  pen.direction = dir === 'rtl' ? 'rtl' : 'ltr';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  background(pen, c);

  const winners = winnersOf(results);
  // More than three at the top: no card is the winning one.
  const side = BOARDS[winners.length - 1];
  if (side)
    for (const [k, r] of winners.entries()) {
      const across = (k - (winners.length - 1) / 2) * (side + 50);
      winner(pen, r, W / 2 + across, 470, side, shout, c);
    }
  const sweep = pen.createLinearGradient(140, 0, W - 140, 0);
  for (const [k, color] of [c.hot, c.orange, c.sun].entries()) sweep.addColorStop(k / 2, color);
  pen.fillStyle = sweep;
  write(pen, headline, W / 2, side ? 868 : 460, 98, { most: 960 });
  pen.fillStyle = c.muted;
  write(pen, title, W / 2, side ? 950 : 560, 40, { font: 'Rubik, sans-serif', most: 960 });
  others(pen, side ? results.filter((r) => !winners.includes(r)) : results, c);

  pen.fillStyle = c.ink;
  write(pen, brand, W / 2, H - 66, 38);
  const wide = pen.measureText(brand).width;
  const x = W / 2 + (pen.direction === 'rtl' ? 1 : -1) * (wide / 2 + 52) - 33;
  pen.beginPath();
  pen.roundRect(x, H - 101, 66, 66, 16);
  pen.clip();
  pen.drawImage(mark, x, H - 101, 66, 66);

  return new Promise<Blob>((done, fail) =>
    canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error('No picture'))), 'image/png'),
  );
}
