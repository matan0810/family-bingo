import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { CARD, CARD_SIZE, readBrand } from './scripts/brandFacts.ts';
import { earlyScreen } from './scripts/early.ts';
import { project } from './scripts/project.ts';
import { serverOrigin } from './shared/origin.ts';
import { POLICY } from './src/serviceWorker.ts';

const { name, version, api } = project();

/** The game's server: package.json's `api`, or API_URL (the browser test's own). */
const API_ORIGIN = serverOrigin(process.env.API_URL ?? api);
if (!API_ORIGIN) throw new Error('package.json: api must be an https address');

/** The outside hosts the page may talk to: where the game is kept, and nothing else. */
const HOSTS = [API_ORIGIN, API_ORIGIN.replace(/^http/, 'ws')];

/**
 * What the built page may load and run. GitHub Pages cannot send headers, so the policy is
 * a <meta> tag (which cannot carry frame-ancestors). Everything comes from the site itself;
 * no inline script, no plugin, no form. React sets styles through the CSSOM, which
 * `style-src 'self'` allows. Trusted Types make any write of HTML from script fail; the one
 * policy lets the service worker's address through.
 * Only in the build: the dev server injects inline scripts of its own.
 * A new outside host needs a reason here and a line in SECURITY.md.
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "worker-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  ["connect-src 'self'", ...HOSTS].join(' '),
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "object-src 'none'",
  "require-trusted-types-for 'script'",
  `trusted-types ${POLICY}`,
].join('; ');

function securityMeta(): Plugin {
  return {
    name: 'security-meta',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY },
        injectTo: 'head-prepend',
      },
      {
        tag: 'meta',
        attrs: { name: 'referrer', content: 'no-referrer' },
        injectTo: 'head-prepend',
      },
    ],
  };
}

/**
 * Sets the theme before the first paint. The script reads the site's own saved name from the
 * tag (src/saved.ts), so it never has to be written twice.
 */
function themeInit(): Plugin {
  return {
    name: 'theme-init',
    transformIndexHtml: () => [
      {
        tag: 'script',
        attrs: { src: `${BASE}theme-init.js`, 'data-saved': `${name}:theme` },
        injectTo: 'head',
      },
    ],
  };
}

/**
 * The page's name, description, icons and link card: what a browser tab, a home screen and
 * a chat (WhatsApp, Telegram and the like) show for the site's address. All from the brand's
 * facts (scripts/brandFacts.ts); the card itself is drawn by scripts/brand.ts. The card's
 * address must be absolute, so it comes from package.json's homepage.
 */
function brandMeta(): Plugin {
  const brand = readBrand();
  const meta = (attrs: Record<string, string>) => ({
    tag: 'meta',
    attrs,
    injectTo: 'head' as const,
  });
  const link = (attrs: Record<string, string>) => ({
    tag: 'link',
    attrs,
    injectTo: 'head' as const,
  });
  return {
    name: 'brand-meta',
    transformIndexHtml: (html) => ({
      html: html.replace(/<title>[^<]*<\/title>/, ''),
      tags: [
        { tag: 'title', children: brand.name, injectTo: 'head' },
        meta({ name: 'description', content: brand.tagline }),
        meta({ name: 'theme-color', content: brand.theme }),
        meta({ name: 'mobile-web-app-capable', content: 'yes' }),
        meta({ name: 'apple-mobile-web-app-capable', content: 'yes' }),
        meta({ name: 'apple-mobile-web-app-title', content: brand.shortName }),
        link({ rel: 'icon', type: 'image/png', href: `${BASE}icons/icon-192.png` }),
        link({ rel: 'apple-touch-icon', href: `${BASE}icons/apple-touch-icon.png` }),
        link({ rel: 'manifest', href: `${BASE}manifest.webmanifest` }),
        meta({ property: 'og:type', content: 'website' }),
        meta({ property: 'og:site_name', content: brand.name }),
        meta({ property: 'og:title', content: brand.name }),
        meta({ property: 'og:description', content: brand.tagline }),
        meta({ property: 'og:url', content: `${brand.homepage}/` }),
        meta({ property: 'og:locale', content: brand.locale }),
        meta({ property: 'og:image', content: `${brand.homepage}/${CARD}` }),
        meta({ property: 'og:image:width', content: String(CARD_SIZE.width) }),
        meta({ property: 'og:image:height', content: String(CARD_SIZE.height) }),
        meta({ property: 'og:image:alt', content: `${brand.name}: ${brand.tagline}` }),
        meta({ name: 'twitter:card', content: 'summary_large_image' }),
      ],
    }),
  };
}

/**
 * Names the files that come after the first screen (the windows, the other language), for the
 * service worker to keep with the rest (public/sw.js), so that they open with no reception.
 * Browsers know no such `rel` and fetch nothing by it. The admin's page is not for everyone.
 */
function lateFiles(): Plugin {
  return {
    name: 'late-files',
    transformIndexHtml: {
      order: 'post',
      handler: (_, { bundle }) => {
        const late = Object.values(bundle ?? {}).flatMap((file) =>
          file.type === 'chunk' && !file.isEntry && file.name !== 'AdminPage'
            ? [file.fileName, ...(file.viteMetadata?.importedCss ?? [])]
            : [],
        );
        return late.map((file) => ({
          tag: 'link',
          attrs: { rel: 'late', href: `${BASE}${file}` },
          injectTo: 'head' as const,
        }));
      },
    },
  };
}

// GitHub Pages serves a project site at /<repository>/; package.json's name is the repository.
const BASE = `/${name}/`;

const DEFINE = {
  __APP_VERSION__: JSON.stringify(version),
  __API_ORIGIN__: JSON.stringify(API_ORIGIN),
  __SITE_NAME__: JSON.stringify(name),
};

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    themeInit(),
    securityMeta(),
    brandMeta(),
    lateFiles(),
    earlyScreen({ base: BASE, define: DEFINE }),
  ],
  define: DEFINE,
  base: BASE,
  build: {
    outDir: mode === 'api' ? 'dist-api' : 'dist',
    // Fonts and pictures stay files: the page's policy allows no data: fonts.
    assetsInlineLimit: 0,
    // The first screen's code is one file, though later ones share parts of it: it packs better, and is
    // one request. What is not of it comes after (src/load/).
    rolldownOptions: {
      output: { codeSplitting: { groups: [{ name: 'first', tags: ['$initial'] }] } },
    },
    chunkSizeWarningLimit: 800,
  },
  test: { environment: 'node' },
}));
