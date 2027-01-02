/**
 * The first screen, within the page itself: it shows before the site's code is here. The same
 * components, drawn at the build in each language, and the small script that picks one (src/early/).
 */
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { build, runnerImport, type Plugin, type Rolldown } from 'vite';
import { templateOf } from '../src/early/names.ts';

type Define = Record<string, string>;
const at = (file: string) => fileURLToPath(new URL(`../src/early/${file}`, import.meta.url));

async function drawScreens(define: Define) {
  // What the screen's modules touch of a browser as they load.
  const browser = { location: { hash: '' }, addEventListener: () => undefined };
  Object.assign(globalThis, { window: browser });
  try {
    const { module } = await runnerImport<typeof import('../src/early/screens.tsx')>(
      at('screens.tsx'),
      { configFile: false, define },
    );
    return module.screens();
  } finally {
    Reflect.deleteProperty(globalThis, 'window');
  }
}

async function buildScript(define: Define): Promise<string> {
  const built = await build({
    configFile: false,
    logLevel: 'warn',
    publicDir: false,
    define,
    build: {
      write: false,
      modulePreload: false,
      rolldownOptions: {
        input: at('show.ts'),
        output: { format: 'iife' },
        // Of each module only what the script uses.
        treeshake: { moduleSideEffects: (id) => id === at('show.ts') },
      },
    },
  });
  const [{ output }] = [built].flat() as [Rolldown.RolldownOutput];
  return output[0].code;
}

export function earlyScreen({ base, define }: { base: string; define: Define }): Plugin {
  let file = '';
  let screens: Awaited<ReturnType<typeof drawScreens>> = [];
  return {
    name: 'early-screen',
    apply: 'build',
    async buildStart() {
      const [drawn, source] = await Promise.all([drawScreens(define), buildScript(define)]);
      screens = drawn;
      file = `assets/early-${createHash('sha256').update(source).digest('hex').slice(0, 8)}.js`;
      this.emitFile({ type: 'asset', fileName: file, source });
    },
    transformIndexHtml: () => [
      // Asked for with the styles, and not after them.
      {
        tag: 'link',
        attrs: { rel: 'preload', as: 'script', href: `${base}${file}` },
        injectTo: 'head' as const,
      },
      ...screens.map(({ name, html }) => ({
        tag: 'template',
        attrs: { id: templateOf(name) },
        children: html,
        injectTo: 'body' as const,
      })),
      { tag: 'script', attrs: { src: `${base}${file}` }, injectTo: 'body' },
    ],
  };
}
