/** Whether this account is the site's admin; what the admin does is in admin/. */
import { useEffect, useState } from 'react';
import { call } from './api';
import { readMe, type Me } from './read';

/** What the server says of this account, asked for while `wanted`; null until it answers. */
export function useMe(wanted: boolean): Me | null {
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => {
    if (!wanted) return;
    let here = true;
    void call('GET', '/me').then((answer) => {
      if (here) setMe((answer.ok && readMe(answer.body)) || null);
    });
    return () => {
      here = false;
    };
  }, [wanted]);
  return me;
}
