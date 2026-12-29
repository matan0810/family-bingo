import { useSyncExternalStore } from 'react';

const query = window.matchMedia('(min-width: 900px) and (min-height: 480px)');
const follow = (tell: () => void) => {
  query.addEventListener('change', tell);
  return () => query.removeEventListener('change', tell);
};
/** Whether two pages have room side by side. */
export const useWide = () => useSyncExternalStore(follow, () => query.matches);
