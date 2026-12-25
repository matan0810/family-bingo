import type { ReactNode } from 'react';
import { GoLine } from '../components/Line';
import { useI18n } from '../i18n/context';
import type { Page } from '../router/route';
import { useView } from '../server/group';
import { activeItems, ceremonyOf } from '../store/select';
import { useGame } from '../store/store';
import { NextStep } from './NextStep';

const LOOK: Readonly<Record<Page, readonly [icon: string, color: string]>> = {
  people: ['👥', '#4c9be8'],
  name: ['✏️', '#ffb703'],
  pool: ['📊', '#22c55e'],
  cards: ['🎲', '#a78bfa'],
  'new-card': ['🎲', '#a78bfa'],
  reveal: ['🥁', '#ff4d6d'],
  log: ['📜', '#8b80f9'],
  download: ['📥', '#22c55e'],
  danger: ['⚠️', '#e5484d'],
};

/** Everything that may be set, a line each: what is not theirs to set is not there. */
export function SettingsMenu({ pages, runs }: { pages: readonly Page[]; runs: boolean }) {
  const s = useGame();
  const { t } = useI18n();
  const symbols = useView()?.symbols.join(' ');
  const now: Partial<Record<Page, string | number | undefined>> = {
    people: s.config.players.length,
    name: symbols,
    pool: activeItems(s).length,
    reveal: t.ceremony.names[ceremonyOf(s)],
  };
  const line = (page: Page): ReactNode => {
    const [icon, color] = LOOK[page];
    return (
      <GoLine
        key={page}
        to={`settings/${page}`}
        icon={icon}
        color={color}
        label={t.pages[page]}
        value={now[page]}
      />
    );
  };
  // The cards are the next step's own page; what deletes stands apart.
  const common = pages.filter((page) => page !== 'cards' && page !== 'danger');
  return (
    <div id="menu">
      {runs && <NextStep />}
      <div className="lines">{common.map(line)}</div>
      {pages.includes('danger') && <div className="lines">{line('danger')}</div>}
    </div>
  );
}
