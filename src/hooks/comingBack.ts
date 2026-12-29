/** Runs `then` on coming back to the site, or into reception; returns how to stop. */
export function onComingBack(then: () => void) {
  const back = () => {
    if (!document.hidden) then();
  };
  document.addEventListener('visibilitychange', back);
  window.addEventListener('online', back);
  return () => {
    document.removeEventListener('visibilitychange', back);
    window.removeEventListener('online', back);
  };
}
