import { useEffect, useState } from 'react';
import { MAX_LENGTH } from '../../../shared/game/config';
import { useAccount } from '../session';
import { fetchFriends, getFriends, useFriends } from './known';

/** My nickname in a game I am entering: that of my card, or of my account, until I type another. */
export function useNickname() {
  const account = useAccount()?.name ?? '';
  const card = useFriends()?.card;
  const [typed, setTyped] = useState<string | null>(null);
  useEffect(() => {
    // Here by the address: nobody asked yet.
    if (!getFriends()) void fetchFriends();
  }, []);
  return [typed ?? (card?.name ?? account).slice(0, MAX_LENGTH.name), setTyped] as const;
}
