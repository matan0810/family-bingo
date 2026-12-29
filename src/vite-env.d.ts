/// <reference types="vite/client" />
import 'react';

declare global {
  /** The version in package.json, injected at build time. */
  const __APP_VERSION__: string;
  /** The repository's name (package.json), which every saved name starts with. */
  const __SITE_NAME__: string;
  /** The server's origin (vite.config.ts). */
  const __API_ORIGIN__: string;
}

// The custom properties the styles read from an element (src/styles/).
declare module 'react' {
  interface CSSProperties {
    /** The colour of the player, or of the kind of event, a thing belongs to. */
    '--c'?: string;
    /** Per cent of the card marked, for the ring. */
    '--p'?: number;
    /** Where a cell is held (hooks/hold.ts). */
    '--x'?: string | undefined;
    '--y'?: string | undefined;
    /** A passport's leather, and how far along its book a page is. */
    '--leather'?: string;
    '--along'?: number;
    /** How far a card is dragged, and how far and how long a player drives. */
    '--pull'?: number;
    '--to'?: number;
    '--s'?: string;
    /** Place in a row, for staggered animations. */
    '--k'?: number;
    /** How many cells a side of a small card has. */
    '--n'?: number;
    '--d'?: number;
    /** How far from straight a stamp is. */
    '--tilt'?: string;
  }
}
