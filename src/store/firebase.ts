/**
 * The only module that knows Firebase's packages; the browser test builds the site with
 * tests/ui/mock.js in their place (vite.config.ts).
 */
import { initializeApp } from 'firebase/app';
import { browserLocalPersistence, indexedDBLocalPersistence, initializeAuth } from 'firebase/auth';
import {
  collection,
  doc,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import { FIREBASE } from '../config';

export { onAuthStateChanged, signInAnonymously, signOut } from 'firebase/auth';
export {
  addDoc,
  deleteDoc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
export type { WriteBatch } from 'firebase/firestore';

const app = initializeApp(FIREBASE);

/**
 * With a copy on the device: the game opens without reception, and marks made offline are kept,
 * even when the app is closed, and sent when reception returns.
 */
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

/**
 * Kept where getAuth() keeps it, so devices stay signed in. Not getAuth() itself: on phones it
 * also loads Google's sign-in window from other hosts, which an anonymous sign-in never opens.
 */
export const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
});

export type Collection =
  | 'config'
  | 'events'
  | 'game'
  | 'history'
  | 'items'
  | 'looks'
  | 'marks'
  | 'members'
  | 'players'
  | 'ratings'
  | 'suggestions'
  | 'texts';

export const all = (name: Collection) => collection(db, name);
export const ref = (name: Collection, id: string) => doc(db, name, id);
/** A new document, with an id of its own. */
export const newRef = (name: Collection) => doc(all(name));
