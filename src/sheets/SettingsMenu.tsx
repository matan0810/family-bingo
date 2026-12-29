import type { ReactNode } from 'react';
import { winnersOf } from '../../shared/game/places';
import { ActLine, GoLine } from '../components/Line';
import { useI18n } from '../i18n/context';
import { close, type Page } from '../router/route';
import { useView } from '../server/group';
import { activeItems, ceremonyOf, resultsOf } from '../store/select';
import { update, useGame } from '../store/store';
import { isUncovered } from '../store/uncovered';
import { NextStep } from './NextStep';

const LOOK: Readonly<Record<Page, readonly [icon: string, color: string]>> = {
  people: ['👥', '#4c9be8'],
  name: ['✏️', '#ffb703'],
  stamp: ['💮', '#ff4d6d'],
  pool: ['📊', '#22c55e'],
  cards: ['🎲', '#a78bfa'],
  'new-card': ['🎲', '#a78bfa'],
  reveal: ['🥁', '#ff4d6d'],
  log: ['📜', '#8b80f9'],
  download: ['📥', '#22c55e'],
  report: ['🐞', '#f97316'],
  danger: ['⚠️', '#e5484d'],
};

/** Everything that may be set, a line each: what is not theirs to set is not there. */
export function SettingsMenu({ pages, runs }: { pages: readonly Page[]; runs: boolean }) {
  const s = useGame();
  const { t } = useI18n();
  const view = useView();
  const symbols = view?.symbols.join(' ');
  const seen =
    s.game.status === 'ended' &&
    !s.replaying &&
    view?.startedAt !== undefined &&
    isUncovered(view.id, view.startedAt) &&
    winnersOf(resultsOf(s)).length > 0;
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
  // The cards are the next step's own page, a problem is told of from the help (HowDialog), and what
  // deletes stands apart.
  const common = pages.filter((page) => !['cards', 'report', 'danger'].includes(page));
  return (
    <div id="menu">
      {runs && <NextStep />}
      <div className="lines">
        {common.map(line)}
        {seen && (
          <ActLine
            name="replay"
            icon="🎬"
            color="#ff4d6d"
            label={t.ceremony.replay}
            run={() => {
              update({ replaying: true });
              close();
            }}
          />
        )}
        <GoLine to="settings/how" icon="❓" color="#ffb703" label={t.howPlain} />
      </div>
      {pages.includes('danger') && <div className="lines">{line('danger')}</div>}
    </div>
  );
}
