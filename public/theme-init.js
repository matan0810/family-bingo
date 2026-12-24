// Applies the dark theme before the first paint: the saved choice, or else the device's own,
// so a dark page never flashes white. A file of its own, not an inline script: the Content
// Security Policy allows no inline code. The tag says the name the choice is saved under.
try {
  const saved = localStorage.getItem(document.currentScript.dataset.saved);
  const dark =
    saved === 'dark' ||
    (saved !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  if (dark) document.documentElement.setAttribute('data-dark', '');
} catch {
  // Storage blocked: the light theme, until the site itself starts and follows the device.
}
