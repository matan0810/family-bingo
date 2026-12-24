import type { ReactNode } from 'react';
import type { Item } from '../../shared/game/types';
import { useI18n } from '../i18n/context';
import { shownText, whoColor, whoName } from '../store/select';
import { useGame } from '../store/store';
import { AboutAvatars } from './AboutAvatars';

interface Props {
  item: Item;
  /** Under the text. */
  children?: ReactNode;
  /** At the end of the row. */
  after?: ReactNode;
}

/** A prediction: who it is about, and its text. */
export function PredictionRow({ item, children, after }: Props) {
  const s = useGame();
  const { t } = useI18n();
  return (
    <li className="pred" style={{ '--c': whoColor(s, item) }}>
      <AboutAvatars item={item} />
      <span className="t">
        <span className="who">{whoName(item, t)}</span> · <bdi>{shownText(s, item, t)}</bdi>
        {children}
      </span>
      {after}
    </li>
  );
}
