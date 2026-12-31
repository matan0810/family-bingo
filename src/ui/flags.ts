import font from 'country-flag-emoji-polyfill/dist/TwemojiCountryFlags.woff2?url';

/**
 * Windows draws a flag as its two letters, so there the flags have a font of ours, first in the
 * font tokens (global.css). The browser fetches it only once a flag is on the screen.
 */
export function drawFlags() {
  if (!navigator.userAgent.includes('Windows')) return;
  document.fonts.add(new FontFace('Flags', `url(${font})`, { unicodeRange: 'U+1F1E6-1F1FF' }));
}
