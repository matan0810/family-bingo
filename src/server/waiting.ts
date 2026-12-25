import type { GroupSummary } from '../../shared/view';
import { isUncovered } from '../store/uncovered';

/** Over, and who won was not uncovered on this device yet. */
export const isWaiting = ({ id, status, first = [], startedAt }: GroupSummary) =>
  status === 'ended' && first.length > 0 && startedAt !== undefined && !isUncovered(id, startedAt);
