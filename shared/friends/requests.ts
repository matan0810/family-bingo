import { shape } from '../check.ts';
import { readFace, readId, readNickname } from '../requests.ts';
import type { Card } from './view.ts';

/** What the site sends about friends. */
export const readCard = shape<Card>({ name: readNickname, emoji: readFace }, {});
/** Someone I was shown, by the id they were shown with. */
export const readPerson = shape<{ person: string }>({ person: readId }, {});
