import type { ReactNode } from 'react';
import type { SceneName } from './scenery';
import { PageArt } from './PageArt';

interface Props {
  scene: SceneName;
  dark: boolean;
  /** Which side of the page is bound. */
  bound: 'start' | 'end';
  /** Under stamps the scene is only land. */
  bare?: boolean;
  /** How far along the book it is, from 0 to 1: the car drives by it. */
  along?: number;
  children?: ReactNode;
}
/** One page of paper, with a landscape on it. */
export function Page({ scene, dark, bound, bare = false, along, children }: Props) {
  return (
    <div className="pg" data-bound={bound}>
      <PageArt scene={scene} dark={dark} bare={bare} />
      {children}
      {along !== undefined && (
        <span className="drive" style={{ '--along': along }} aria-hidden="true">
          <i>🚗</i>
        </span>
      )}
    </div>
  );
}
