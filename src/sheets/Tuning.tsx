import { useMemo } from 'react';
import { Choice } from '../components/Choice';
import type { Level, TuneKey } from '../../shared/game/config';
import { useI18n } from '../i18n/context';
import { tunePreview } from '../store/phases';
import { nextSize } from '../store/select';
import { getState, update, useGame } from '../store/store';

const KEYS: readonly TuneKey[] = ['shared', 'stars', 'mix'];
const LEVELS: readonly Level[] = [0, 1, 2];

/** Three levels for each part of how cards are drawn, and what they give, in numbers. */
export function Tuning() {
  const { pick, items, ratings, config, game } = useGame();
  const { t } = useI18n();
  // A few dry runs: only when something they depend on has changed.
  const preview = useMemo(
    () => tunePreview({ ...getState(), pick, items, ratings, config, game }),
    [pick, items, ratings, config, game],
  );
  const N = nextSize({ ...getState(), pick, game }) ** 2;
  return (
    <>
      {KEYS.map((key) => (
        <Choice
          key={key}
          name={key}
          label={t.tune[key].label}
          value={pick.tune[key]}
          onChoose={(level) => update({ pick: { ...pick, tune: { ...pick.tune, [key]: level } } })}
          options={LEVELS.map((level) => ({ value: level, label: t.tune[key].levels[level] }))}
        />
      ))}
      <p className="muted" id="tuneStats">
        {preview && t.tunePreview(preview.shared.toFixed(1), N, preview.top.toFixed(1))}
      </p>
    </>
  );
}
