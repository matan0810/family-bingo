/** Which game's results each group's player has uncovered on this device. */
import { isRecord } from '../../shared/check';
import { readSaved, readStored, writeStored } from '../hooks/storage';
import { SAVED } from '../saved';

const read = () =>
  readStored<Record<string, number>>(readSaved(SAVED.uncovered), {}, (value) =>
    isRecord(value)
      ? Object.fromEntries(
          Object.entries(value).filter(
            (one): one is [string, number] => typeof one[1] === 'number',
          ),
        )
      : undefined,
  );

/** A game is told by when it began: a group may play another. */
export const isUncovered = (group: string, startedAt: number) => read()[group] === startedAt;
export const saveUncovered = (group: string, startedAt: number) =>
  writeStored(SAVED.uncovered, { ...read(), [group]: startedAt });
