const GRAVITY = 0.4;
const DRAG = 0.985;
const EXTRA_COLORS = ['#ffc23c', '#ff4f6d'];

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  size: number;
  color: string;
}

let canvas: HTMLCanvasElement | null = null;
let bits: Bit[] = [];

/** The canvas it falls on (components/Confetti.tsx). */
export const setConfettiCanvas = (element: HTMLCanvasElement | null) => {
  canvas = element;
};

/** Throws `n` bits from the bottom corners, in the players' colours. Nothing in calm mode. */
export function confetti(n: number, playerColors: readonly string[]) {
  const pen = canvas?.getContext('2d');
  if (!canvas || !pen || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const colors = [...playerColors, ...EXTRA_COLORS];
  canvas.width = window.innerWidth * window.devicePixelRatio;
  canvas.height = window.innerHeight * window.devicePixelRatio;
  pen.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
  const idle = !bits.length;
  for (let k = 0; k < n; k++) {
    const left = k % 2 === 1;
    bits.push({
      x: window.innerWidth * (left ? 0.15 : 0.85),
      y: window.innerHeight * 0.9,
      vx: (Math.random() - 0.5) * 10 + (left ? 4 : -4),
      vy: -Math.random() * 16 - 10,
      angle: Math.random() * 6,
      spin: (Math.random() - 0.5) * 0.4,
      size: 7 + Math.random() * 7,
      color: colors[k % colors.length] ?? '',
    });
  }
  if (idle) requestAnimationFrame(() => fall(pen));
}

function fall(pen: CanvasRenderingContext2D) {
  pen.clearRect(0, 0, window.innerWidth, window.innerHeight);
  for (const b of bits) {
    b.vy += GRAVITY;
    b.vx *= DRAG;
    b.x += b.vx;
    b.y += b.vy;
    b.angle += b.spin;
    pen.save();
    pen.translate(b.x, b.y);
    pen.rotate(b.angle);
    pen.fillStyle = b.color;
    pen.fillRect(-b.size / 2, -b.size / 4, b.size, b.size / 2);
    pen.restore();
  }
  bits = bits.filter((b) => b.y <= window.innerHeight + 30);
  if (bits.length) requestAnimationFrame(() => fall(pen));
}
