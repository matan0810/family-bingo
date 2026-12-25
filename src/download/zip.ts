/** Files in a zip, stored as they are: small ones, for which squeezing is not worth its code. */

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
const crc32 = (bytes: Uint8Array) =>
  (bytes.reduce((c, byte) => (CRC[(c ^ byte) & 0xff] ?? 0) ^ (c >>> 8), 0xffffffff) ^
    0xffffffff) >>>
  0;

/** Numbers of two or four bytes, the low byte first. */
const bytesOf = (fields: readonly (readonly [size: 2 | 4, value: number])[]) =>
  fields.flatMap(([size, value]) =>
    Array.from({ length: size }, (_, k) => (value >>> (8 * k)) & 0xff),
  );

/** A date a zip must have: 1 January 1980, so the same files make the same bytes. */
const DATE = 0x21;
/** The names are UTF-8. */
const UTF8 = 0x800;

export function zip(files: readonly (readonly [name: string, text: string])[]) {
  const encoder = new TextEncoder();
  const body: Uint8Array[] = [];
  const directory: Uint8Array[] = [];
  let at = 0;
  for (const [name, text] of files) {
    const path = encoder.encode(name);
    const data = encoder.encode(text);
    const about = [
      [2, 20],
      [2, UTF8],
      [2, 0],
      [2, 0],
      [2, DATE],
      [4, crc32(data)],
      [4, data.length],
      [4, data.length],
      [2, path.length],
      [2, 0],
    ] as const;
    const local = Uint8Array.from(bytesOf([[4, 0x04034b50], ...about]));
    body.push(local, path, data);
    directory.push(
      Uint8Array.from(
        bytesOf([[4, 0x02014b50], [2, 20], ...about, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]]),
      ),
      path,
    );
    at += local.length + path.length + data.length;
  }
  const length = directory.reduce((sum, part) => sum + part.length, 0);
  const end = Uint8Array.from(
    bytesOf([
      [4, 0x06054b50],
      [2, 0],
      [2, 0],
      [2, files.length],
      [2, files.length],
      [4, length],
      [4, at],
      [2, 0],
    ]),
  );
  const all = new Uint8Array(at + length + end.length);
  let place = 0;
  for (const part of [...body, ...directory, end]) {
    all.set(part, place);
    place += part.length;
  }
  return all;
}
