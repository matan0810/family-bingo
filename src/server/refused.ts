/** What is said when the server refuses, or does not answer. */
import { strings } from '../i18n/current';
import { toast } from '../ui/toast';
import type { Answer, Why } from './api';

export const refusalText = (why: Why) => strings().group.refused[why];

/** Whether it was done; if not, says why: in `words` of its own, or in those of every refusal. */
export function accepted<T>(
  answer: Answer<T>,
  words: Partial<Record<Why, string>> = {},
): answer is { ok: true; body: T } {
  if (!answer.ok) toast(words[answer.why] ?? refusalText(answer.why));
  return answer.ok;
}
