import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { CARD, CARD_SIZE, readBrand } from './scripts/brandFacts.ts';
import { serverOrigin } from './shared/origin.ts';
import { POLICY } from './src/serviceWorker.ts';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const { name, version } = pkg;

/**
 * The game's own server: package.json's `api`, empty until the switch to it (CLAUDE.md, section
 * 13), or API_URL for a build against another one (the browser test's local Worker). With it the
 * game is kept there (src/server/); without it, on Firebase (src/firebase/).
 */
const API_ORIGIN = serverOrigin(process.env.API_URL ?? pkg.api) ?? '';
if (pkg.api && !API_ORIGIN) throw new Error('package.json: api must be an https address or empty');
const BACKEND = fileURLToPath(
  new URL(`./src/${API_ORIGIN ? 'server' : 'firebase'}/index.ts`, import.meta.url),
);

/** The outside hosts the page may talk to: where the game is kept, and nothing else. */
const HOSTS = API_ORIGIN
  ? [API_ORIGIN, API_ORIGIN.replace(/^http/, 'ws')]
  : [
      'https://firestore.googleapis.com',
      'https://identitytoolkit.googleapis.com',
      'https://securetoken.googleapis.com',
    ];

/**
 * What the built page may load and run. GitHub Pages cannot send headers, so the policy is
 * a <meta> tag (which cannot carry frame-ancestors). Everything comes from the site itself;
 * no inline script, no plugin, no form. React sets styles through the CSSOM, which
 * `style-src 'self'` allows. Trusted Types make any write of HTML from script fail; the one
 * policy lets the service worker's address through.
 * Only in the build: the dev server injects inline scripts of its own.
 * A new outside host needs a reason here and a line in SECURITY.md.
 */
export const CONTENT_SECURITY_POLICY = [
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

// GitHub Pages serves a project site at /<repository>/; package.json's name is the repository.
const BASE = `/${name}/`;

/** `vite build --mode mock`: the same site on invented data, for the browser test. */
const MOCK = fileURLToPath(new URL('./tests/ui/mock.js', import.meta.url));
const mocked = Object.fromEntries(
  ['app', 'auth', 'firestore'].map((part) => [`firebase/${part}`, MOCK]),
);

export default defineConfig(({ mode }) => ({
  plugins: [react(), themeInit(), securityMeta(), brandMeta()],
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __API_ORIGIN__: JSON.stringify(API_ORIGIN),
    __SITE_NAME__: JSON.stringify(name),
  },
  base: BASE,
  resolve: { alias: { '@backend': BACKEND, ...(mode === 'mock' ? mocked : {}) } },
  build: {
    outDir: ['mock', 'api'].includes(mode) ? `dist-${mode}` : 'dist',
    // Fonts and pictures stay files: the page's policy allows no data: fonts.
    assetsInlineLimit: 0,
    // One file, on purpose: the first screen needs React and Firebase both (scripts/size.ts).
    chunkSizeWarningLimit: 800,
  },
  test: { environment: 'node' },
}));
