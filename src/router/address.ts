/** Where the visitor is: the hash address split into its path and its query. */
export interface Route {
  /** The path's parts: `#/a/b?c=1` is ['a', 'b'], and the first screen is []. */
  parts: string[];
  params: URLSearchParams;
}

export function readRoute(hash: string): Route {
  const [path = '', query = ''] = hash.replace(/^#/, '').split(/\?(.*)/s);
  return { parts: path.split('/').filter(Boolean), params: new URLSearchParams(query) };
}

/** What opens over the game, besides its dialogs. */
const OVER_GAME = ['how', 'settings'];
/** Whether an address is the game's, or of something over it. The rest is the home screen's. */
export const isGame = ([screen = '']: readonly string[]) =>
  screen === 'game' || OVER_GAME.includes(screen);
/** What an address closes back to. */
export const under = ([screen = '', over]: readonly string[]) => {
  if (screen === 'account' && over !== undefined) return 'account';
  return OVER_GAME.includes(screen) ? 'game' : '';
};
