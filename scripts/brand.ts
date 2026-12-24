/**
 * Draws the brand files from the mark (public/icons/icon-512.png) and the brand's facts
 * (scripts/brandFacts.ts): the web manifest, and the link card a chat shows for the site's
 * address (1200 × 630, JPEG to stay small). The icons themselves are drawn by hand. Drawn once and
 * committed; run again after any change to the mark, the name, the tagline or the colours:
 *
 *   node scripts/brand.ts
 *
 * The card's typefaces are the site's, embedded as data: URLs.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { CARD, CARD_SIZE, ICONS, readBrand } from './brandFacts.ts';

const root = new URL('../', import.meta.url);
const file = (path: string) => new URL(path, root);
const brand = readBrand();
const mark = await readFile(file('public/icons/icon-512.png'));
const markUrl = `data:image/png;base64,${mark.toString('base64')}`;
const font = async (family: string, path: string) =>
  `@font-face{font-family:'${family}';font-weight:300 900;src:url('data:font/woff2;base64,${(
    await readFile(file(`node_modules/${path}`))
  ).toString('base64')}')}`;
const fonts = [
  await font('Title', '@fontsource/secular-one/files/secular-one-hebrew-400-normal.woff2'),
  await font('Text', '@fontsource-variable/rubik/files/rubik-hebrew-wght-normal.woff2'),
  await font('TextLatin', '@fontsource-variable/rubik/files/rubik-latin-wght-normal.woff2'),
].join('');
const escape = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);
const rtl = /^(he|ar|fa)_/.test(brand.locale);

const page = (body: string) => `<!doctype html><meta charset="utf-8"><style>${fonts}
  *{box-sizing:border-box}body{margin:0;overflow:hidden;font-family:Text,TextLatin,sans-serif}
  </style><body>${body}</body>`;
// Dark ink on the page's own background, so the words read at the size of a chat's preview.
const card =
  page(`<div dir="${rtl ? 'rtl' : 'ltr'}" style="width:${CARD_SIZE.width}px;height:${CARD_SIZE.height}px;
  background:radial-gradient(circle at 100% 0,${brand.theme}40,transparent 45%),radial-gradient(circle at 0 100%,#ffc23c66,transparent 50%),${brand.background};
  display:flex;align-items:center;gap:64px;padding:0 88px;color:#26213d">
  <img src="${markUrl}" style="width:300px;height:300px;flex:none;border-radius:68px;box-shadow:0 18px 40px #26213d33">
  <div style="display:flex;flex-direction:column;gap:28px">
    <div dir="auto" style="font-family:Title;font-size:100px;line-height:1">${escape(brand.name)}</div>
    <div dir="auto" style="font-size:44px;font-weight:500;line-height:1.35">${escape(brand.tagline)}</div>
  </div></div>`);

await mkdir(file('public/brand'), { recursive: true });
const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: CARD_SIZE });
await tab.setContent(card);
await tab.evaluate(() => document.fonts.ready);
await tab.locator('img').evaluate((img: HTMLImageElement) => img.decode());
await tab.screenshot({ path: file(`public/${CARD}`).pathname, type: 'jpeg', quality: 88 });
await browser.close();

const manifest = {
  // The installed app is known by this: a change would make it a new one.
  id: './',
  name: brand.name,
  short_name: brand.shortName,
  description: brand.tagline,
  lang: brand.locale.slice(0, 2),
  dir: rtl ? 'rtl' : 'ltr',
  start_url: './',
  scope: './',
  display: 'standalone',
  orientation: 'portrait',
  background_color: brand.background,
  theme_color: brand.theme,
  icons: ICONS.map(({ path, size, purpose }) => ({
    src: path,
    sizes: `${size}x${size}`,
    type: 'image/png',
    purpose,
  })),
};
await writeFile(file('public/manifest.webmanifest'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log('Brand files written.');
