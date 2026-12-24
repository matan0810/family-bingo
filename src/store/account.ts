/**
 * The name this device plays as: held by one device at a time (players/{name}.uid) and recorded
 * in members/{uid}.name, by which the rules know the player.
 */
import { strings } from '../i18n/current';
import { toast } from '../ui/toast';
import { auth, db, ref, setDoc, signOut, writeBatch } from './firebase';
import { getState, setMe, update } from './store';
import { remove, removeQuietly, set } from './write';

let claiming = false;

/** Takes a name: one batch, because the rules check the claim and the record together. */
export async function claim(name: string) {
  const { uid } = getState();
  if (claiming || !uid) return;
  claiming = true;
  try {
    const b = writeBatch(db);
    b.set(ref('players', name), { uid });
    b.set(ref('members', uid), { name }, { merge: true });
    await b.commit();
    claiming = false;
    update({ claims: { ...getState().claims, [name]: uid }, memberName: name });
    setMe(name);
  } catch {
    claiming = false;
    toast(strings().nameTaken);
    setMe(null);
  }
}

/** Takes a name, asking first when another device holds it. */
export function choose(name: string) {
  const { claims, uid } = getState();
  const taken = claims[name] !== undefined && claims[name] !== uid;
  if (!taken || window.confirm(strings().takeOverAsk(name))) void claim(name);
}

/** A saved name must be held by this device: taken if it is free, else forgotten. */
export function checkName() {
  const { me, claims, uid, config } = getState();
  if (!me || claims[me] === uid || claiming) return;
  if (claims[me] !== undefined || !config.players.includes(me)) setMe(null);
  else void claim(me);
}

/** Once a visit, so that a failure (older rules) is not tried again on every change. */
let recorded = false;
/** Devices from before the upgrade hold a name that they have not recorded yet. */
export function recordName() {
  const { me, uid, claims, memberName } = getState();
  if (recorded || !me || !uid || claims[me] !== uid || memberName === me) return;
  recorded = true;
  setDoc(ref('members', uid), { name: me }, { merge: true }).then(
    () => {
      recorded = false;
      update({ memberName: me });
    },
    (e: unknown) => console.warn('record name', e),
  );
}

/** Lets go of the name here. Returns it when this device held it, to be freed for others. */
function forget() {
  const { me, claims, uid } = getState();
  // First, or checkName() would see the name free and take it straight back.
  setMe(null);
  return me && claims[me] === uid ? me : null;
}

export function switchPlayer() {
  if (!window.confirm(strings().switchAsk)) return;
  const held = forget();
  if (held) void remove('players', held);
}

/** How long logging out waits for the name to be freed: with no reception it never answers. */
const RELEASE_MS = 3000;
/** Also drops the device's sign-in: coming back takes the family code. */
export async function logout() {
  if (!window.confirm(strings().logoutAsk)) return;
  const held = forget();
  if (held)
    await Promise.race([
      removeQuietly('players', held),
      new Promise((done) => setTimeout(done, RELEASE_MS)),
    ]);
  await signOut(auth).catch(() => undefined);
  window.location.reload();
}

export function setLook(emoji: string) {
  const { me } = getState();
  if (me) void set('looks', me, { e: emoji });
}
