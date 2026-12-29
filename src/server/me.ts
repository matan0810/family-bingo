import { callFor } from './api';
import { readMe } from './read';

/** What the server says of the account signed in. */
export const fetchMe = () => callFor(readMe, 'GET', '/me');
