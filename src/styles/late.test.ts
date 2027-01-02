import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const SRC = new URL('../', import.meta.url);
const sheets = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter((file) =>
  file.endsWith('.css'),
);
const read = (file: string) =>
  readFileSync(new URL(file, SRC), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const isFirst = (file: string) => file.startsWith('styles');
const classesIn = (text: string) => [...text.matchAll(/\.([a-z][\w-]*)/gi)].map(([, one]) => one);
const selectorsOf = (css: string) =>
  [...css.matchAll(/([^{};]+)\{/g)]
    .map(([, head = '']) => head.trim())
    .filter((head) => !head.startsWith('@'))
    .flatMap((head) => head.split(/,(?![^(]*\))/));
const namesOf = (css: string) => [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map(([, one]) => one);

const first = sheets.filter(isFirst).map(read).join('\n');
const late = sheets.filter((file) => !isFirst(file));

it.each(late)('%s, which comes later, changes nothing that is on the screen already', (file) => {
  const css = read(file);
  const ofFirst = new Set(selectorsOf(first).flatMap(classesIn));
  // One that is under an id of its own reaches nothing else.
  const outermost = selectorsOf(css)
    .filter((one) => !one.startsWith('#'))
    .flatMap((one) => classesIn(one).slice(0, 1));
  expect(outermost.filter((one) => ofFirst.has(one))).toEqual([]);
  expect(namesOf(css).filter((one) => namesOf(first).includes(one))).toEqual([]);
});
