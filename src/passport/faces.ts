/** The stamps' typefaces, and measuring words in them. */
import './faces.css';
import { useEffect, useState } from 'react';
import type { StampDesign } from '../../shared/game/stamps';

export interface Face {
  family: string;
  weight: number;
  /** How much larger its letters must be to look as large as the others'. */
  scale: number;
}
export const FACES: Readonly<Record<StampDesign['font'], Face>> = {
  secular: { family: 'Secular One', weight: 400, scale: 1 },
  suez: { family: 'Suez One', weight: 400, scale: 1 },
  karantina: { family: 'Karantina', weight: 700, scale: 1.45 },
  amatic: { family: 'Amatic SC', weight: 700, scale: 1.35 },
  frank: { family: 'Frank Ruhl Libre', weight: 900, scale: 1.08 },
  fredoka: { family: 'Fredoka', weight: 700, scale: 1.06 },
};
/** For what is small: a date, a place. */
export const PLAIN: Face = { family: 'Rubik', weight: 800, scale: 1 };
/** Text in this face, in an SVG. */
export const inFace = ({ family, weight }: Face) => ({
  fontFamily: `Flags, '${family}', Rubik, sans-serif`,
  fontWeight: weight,
});
/** From the middle of the letters down to the line they stand on, in their size. */
export const DROP = 0.34;

const inCss = ({ family, weight }: Face, size: number) =>
  `${weight} ${size}px '${family}', Rubik, sans-serif`;
const canvas = document.createElement('canvas').getContext('2d');
/** The width of a text at the size of 1. */
export function widthIn(face: Face, text: string): number {
  if (!canvas) return Array.from(text).length * 0.55;
  canvas.font = inCss(face, 100);
  return canvas.measureText(text).width / 100;
}

const come = new Set<string>();
/** Whether these faces are here, so that words are measured in them. One that cannot come is done without. */
export function useFaces(faces: readonly Face[], text: string): boolean {
  const names = faces.map((face) => inCss(face, 20));
  const [, setCome] = useState(0);
  const missing = names.filter((name) => !come.has(name)).join('|');
  useEffect(() => {
    if (!missing) return;
    let here = true;
    const wanted = missing.split('|');
    void Promise.allSettled(wanted.map((name) => document.fonts.load(name, `${text}א0`))).then(
      () => {
        for (const name of wanted) come.add(name);
        if (here) setCome(come.size);
      },
    );
    return () => {
      here = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each face
  }, [missing]);
  return !missing;
}
