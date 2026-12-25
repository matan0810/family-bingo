import type { ComponentType } from 'react';
import type { Ceremony as Kind } from '../../../shared/game/config';
import { useI18n } from '../../i18n/context';
import { ceremonyOf, type Result } from '../../store/select';
import { useGame } from '../../store/store';
import { Cards } from './Cards';
import { Places } from './Places';
import { Race } from './Race';

export interface CeremonyProps {
  /** By place, the first one first. */
  results: readonly Result[];
  /** Everything is uncovered. */
  onDone: () => void;
}
const KINDS: Record<Kind, ComponentType<CeremonyProps>> = {
  places: Places,
  race: Race,
  cards: Cards,
};

/** Uncovers the results, in the way the admins chose. */
export function Ceremony({ results, onDone }: CeremonyProps) {
  const { t } = useI18n();
  const kind = ceremonyOf(useGame());
  const Kind = KINDS[kind];
  return (
    <section className="ceremony" id="ceremony" data-kind={kind}>
      <Kind results={results} onDone={onDone} />
      <button type="button" className="ghost" data-act="skip" onClick={onDone}>
        {t.ceremony.skip}
      </button>
    </section>
  );
}
