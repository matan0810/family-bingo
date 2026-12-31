import { DataError, isRecord, type Read } from './check.ts';

/** Numbers from 0 to 1 that are always the same for the same start. */
export const chain = (start: number) => () => {
  start = (Math.imul(start ^ (start >>> 15), 2246822519) + 0x9e3779b9) | 0;
  return ((start ^ (start >>> 13)) >>> 0) / 4294967296;
};
const numberOf = (text: string) =>
  Array.from(text).reduce(
    (sum, letter) => (Math.imul(sum, 31) + (letter.codePointAt(0) ?? 0)) | 0,
    7,
  );

type Lists = Record<string, readonly string[]>;
type Choice<L extends Lists> = { [K in keyof L]: L[K][number] };

/**
 * A look put together from a few closed lists, one of each: what a person chooses, or chance does.
 * It is stored as its words in the lists' order.
 */
export function designs<const L extends Lists>(lists: L) {
  const parts = Object.keys(lists);
  // Each part is picked out of its own list, so what is made is a choice.
  const make = (pick: (list: readonly string[], part: string) => string | undefined) =>
    Object.fromEntries(parts.map((part) => [part, pick(lists[part] ?? [], part)])) as Choice<L>;
  const random = (next: () => number = Math.random) =>
    make((list) => list[Math.floor(next() * list.length)]);

  const read: Read<Choice<L>> = (value, path) => {
    if (!isRecord(value) || Object.keys(value).length !== parts.length)
      throw new DataError(path, 'not a design');
    return make((list, part) => {
      const found = list.find((one) => one === value[part]);
      if (found === undefined) throw new DataError(`${path}.${part}`, 'not one of the list');
      return found;
    });
  };
  return {
    lists,
    random,
    /** Exactly one of each list, or refused. */
    read,
    /** As it is stored. */
    write: (design: Choice<L>) => Object.values(design).join(' '),
    /** Out of storage or an answer; what is none of these gets one by `seed`, always the same. */
    of(value: unknown, seed: string): Choice<L> {
      const words = typeof value === 'string' ? value.split(' ') : [];
      try {
        return read(
          typeof value === 'string'
            ? Object.fromEntries(words.map((word, k) => [parts[k] ?? '', word]))
            : value,
          '',
        );
      } catch {
        return random(chain(numberOf(seed)));
      }
    },
  };
}
