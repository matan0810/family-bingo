import type { Item } from '../../shared/game/types';
import { Avatar } from './Avatar';
import { GeneralAvatar } from './GeneralAvatar';

/** Everyone a prediction is about, or the globe of a general event. */
export function AboutAvatars({ item }: { item: Item }) {
  if (!item.about.length) return <GeneralAvatar />;
  return item.about.map((p) => <Avatar key={p} player={p} />);
}
