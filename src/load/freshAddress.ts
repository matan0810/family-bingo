/**
 * The address to ask for after a file of the site's code did not load, from the browser's own
 * error message. Many browsers remember that a script failed and never fetch that address again,
 * so the same file is asked for with something added. Null when the message names none of ours.
 */
export function freshAddress(error: unknown, origin: string, attempt: number): string | null {
  const found =
    error instanceof Error ? /https?:\/\/\S+?\.js(?=\?|\s|$)/.exec(error.message) : null;
  if (!found || new URL(found[0]).origin !== origin) return null;
  return `${found[0]}?again=${attempt}`;
}
