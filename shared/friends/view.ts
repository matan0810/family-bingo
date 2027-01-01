/** Friends as one person may see them (`GET /friends`). Nobody is named by their account. */
export interface FriendsView {
  /** How I am shown, once I chose. */
  card?: Card;
  /** Who asks to be my friend. */
  asking: Friend[];
  friends: Friend[];
  /** Whoever I share a group with now and is not a friend. */
  met: Met[];
  blocked: { id: string; name: string }[];
}

export interface Card {
  name: string;
  emoji: string;
}
export interface Friend extends Card {
  /** The friendship's, or the request's. */
  id: string;
}
export interface Met extends Card {
  /** Their member's, in a group we share. */
  id: string;
  /** I asked, and no yes has come. That they refused is not told. */
  asked?: true;
}
