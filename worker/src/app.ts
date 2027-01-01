import type { Env } from './env';
import { corsHeaders, guard, HttpError } from './http';
import { createError } from './errors';
import { createReport } from './reports';
import { countUses } from './uses';
import { finishSignIn, startSignIn } from './auth';
import { signOut, startSession } from './session';
import { deleteAccount, readMe, setPassport } from './me';
import { clearMessage, finishError, finishReport, readAdmin, setMessage, setStop } from './admin';
import { recordFailure } from './failures';
import { readSite } from './message';
import { deletePerson, findPeople } from './people';
import {
  acceptFriend,
  askFriend,
  block,
  readFriends,
  refuseFriend,
  removeFriend,
  setCard,
  unblock,
} from './friends/friends';
import { health } from './health';
import { mark, movePhase, giveNewCard, setCeremony, wipeHistory, wipeTrip } from './game';
import {
  createGroup,
  deleteGroup,
  readAudit,
  readGroup,
  setTitle,
  setSymbols,
  setStamp,
} from './groups';
import { accept, decline, invite, readCompanions, readInvitable, readMine } from './invitations';
import { readInvite, readLink, rotateInvite } from './invites';
import { connectLive, openLive } from './live';
import { readGroups } from './myGames';
import { addName, join, leave, releaseName, removeMember, setEmoji, setRole } from './members';
import {
  acceptSuggestion,
  addPrediction,
  declineSuggestion,
  deletePrediction,
  rate,
  setText,
  suggest,
} from './predictions';

type Handler = (request: Request, env: Env, ...ids: string[]) => Promise<Response>;

/**
 * Every address the API answers; anything else is a 404: deny by default. A part `:id` takes
 * whatever is there and hands it to the handler, which checks it.
 */
export const ROUTES: [method: string, path: string, run: Handler][] = [
  ['GET', '/health', health],
  ['POST', '/errors', createError],
  ['POST', '/uses', countUses],
  ['POST', '/reports', createReport],
  ['GET', '/site', readSite],
  ['GET', '/auth/google', startSignIn],
  ['GET', '/auth/google/callback', finishSignIn],
  ['POST', '/auth/session', startSession],
  ['DELETE', '/auth/session', signOut],
  ['GET', '/me', readMe],
  ['DELETE', '/me', deleteAccount],
  ['POST', '/me/passport', setPassport],
  ['GET', '/admin', readAdmin],
  ['POST', '/admin/message', setMessage],
  ['DELETE', '/admin/message', clearMessage],
  ['POST', '/admin/stops', setStop],
  ['DELETE', '/admin/errors/:id', finishError],
  ['DELETE', '/admin/reports/:id', finishReport],
  ['POST', '/admin/people', findPeople],
  ['DELETE', '/admin/people/:id', deletePerson],

  ['GET', '/friends', readFriends],
  ['POST', '/friends/card', setCard],
  ['POST', '/friends/requests', askFriend],
  ['POST', '/friends/requests/:id', acceptFriend],
  ['DELETE', '/friends/requests/:id', refuseFriend],
  ['POST', '/friends/blocks', block],
  ['DELETE', '/friends/blocks/:id', unblock],
  ['DELETE', '/friends/:id', removeFriend],

  ['GET', '/companions', readCompanions],
  ['GET', '/invitations', readMine],
  ['POST', '/invitations/:id', accept],
  ['DELETE', '/invitations/:id', decline],

  ['GET', '/groups', readGroups],
  ['POST', '/groups', createGroup],
  ['GET', '/groups/:id', readGroup],
  ['DELETE', '/groups/:id', deleteGroup],
  ['POST', '/groups/:id/title', setTitle],
  ['POST', '/groups/:id/symbols', setSymbols],
  ['POST', '/groups/:id/stamp', setStamp],
  ['GET', '/groups/:id/audit', readAudit],
  ['POST', '/groups/:id/live', openLive],
  ['GET', '/groups/:id/live', connectLive],

  ['GET', '/groups/:id/invite', readInvite],
  ['POST', '/groups/:id/invite', rotateInvite],
  ['GET', '/groups/:id/link', readLink],
  ['POST', '/groups/:id/members', join],
  ['DELETE', '/groups/:id/members/me', leave],
  ['POST', '/groups/:id/names', addName],
  ['GET', '/groups/:id/companions', readInvitable],
  ['POST', '/groups/:id/invitations', invite],
  ['DELETE', '/groups/:id/members/:id', removeMember],
  ['POST', '/groups/:id/members/:id/role', setRole],
  ['POST', '/groups/:id/members/:id/release', releaseName],
  ['POST', '/groups/:id/members/:id/card', giveNewCard],
  ['POST', '/groups/:id/emoji', setEmoji],

  ['POST', '/groups/:id/phase', movePhase],
  ['POST', '/groups/:id/ceremony', setCeremony],
  ['POST', '/groups/:id/predictions', addPrediction],
  ['DELETE', '/groups/:id/predictions', wipeTrip],
  ['DELETE', '/groups/:id/predictions/:id', deletePrediction],
  ['POST', '/groups/:id/predictions/:id/text', setText],
  ['POST', '/groups/:id/predictions/:id/stars', rate],
  ['POST', '/groups/:id/predictions/:id/suggestion', suggest],
  ['POST', '/groups/:id/predictions/:id/mark', mark],
  ['POST', '/groups/:id/suggestions/:id', acceptSuggestion],
  ['DELETE', '/groups/:id/suggestions/:id', declineSuggestion],
  ['DELETE', '/groups/:id/history', wipeHistory],
];

/** The ids in a path that fits a route's, or undefined when it does not fit. */
function match(pathname: string, path: string): string[] | undefined {
  const [asked, wanted] = [pathname.split('/'), path.split('/')];
  if (asked.length !== wanted.length) return undefined;
  const ids: string[] = [];
  for (const [k, part] of wanted.entries()) {
    const here = asked[k] ?? '';
    if (part === ':id' && here) ids.push(here);
    else if (part !== here) return undefined;
  }
  return ids;
}

async function route(request: Request, env: Env, pathname: string): Promise<Response> {
  const here = ROUTES.flatMap(([method, path, run]) => {
    const ids = match(pathname, path);
    return ids ? [{ method, run, ids }] : [];
  });
  const hit = here.find(({ method }) => method === request.method);
  if (hit) return hit.run(request, env, ...hit.ids);
  throw here.length ? new HttpError(405, 'Method not allowed') : new HttpError(404, 'Not found');
}

/**
 * Every request: preflight, the router inside `guard`, CORS for the site's own origin, and
 * one log line (method, path and status: no address, no header, no body).
 */
export async function handle(request: Request, env: Env): Promise<Response> {
  const { pathname } = new URL(request.url);
  const cors = corsHeaders(request, env);
  const known = ROUTES.find(([, path]) => match(pathname, path))?.[1] ?? '(other)';
  const answer =
    request.method === 'OPTIONS'
      ? new Response(null, { status: 204, headers: cors })
      : await guard(
          () => route(request, env, pathname),
          (kind) => recordFailure(env.DB, `${request.method} ${known}`, kind),
        );
  // An open socket's answer is the platform's own, and CORS says nothing of sockets.
  if (answer.status !== 101)
    for (const [name, value] of Object.entries(cors)) answer.headers.set(name, value);
  console.log(request.method, known, answer.status);
  return answer;
}
