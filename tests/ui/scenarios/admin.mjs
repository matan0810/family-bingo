// UI checks: admin: entry → rate
import { ITEMS, PLAYERS as P, ROLE, poolFor } from '../../fixtures.mjs';
import { SIZES } from '../../source.mjs';
import { check, done, isOpen, scenario, sheet } from '../harness.mjs';
import { checkStage, open } from '../server.mjs';

console.log('— admin: entry → rate');
await scenario(async () => {
  const p = await open('entry', { admin: true });
  const raters = await p.textContent('.next');
  check(
    'the raters are the admins, and the next step says so',
    [ROLE.owner, ROLE.admin].every((f) => raters.includes(f)),
    raters,
  );
  await sheet(p, 'pool');
  const least = Math.min(...P.map((x) => poolFor(x).length)),
    mark = (n) => (least >= Math.ceil(2.5 * n * n) ? '✅' : least >= n * n ? '👌' : '❌');
  const enough = await p.textContent('#enough');
  check(
    'how many predictions: a mark per board size',
    enough.includes(`${ITEMS.length} ניחושים`) &&
      SIZES.every((n) => enough.includes(`${n}×${n} ${mark(n)}`)),
    enough,
  );
  check(
    'no board size / generate in entry',
    (await p.locator('[data-choice],[data-act="gen"]').count()) === 0,
  );
  await sheet(p);
  await p.click('[data-act="rate"]');
  await checkStage('start rating', p, 'rate');
  check(
    'asks before changing phase, then the sheet closes',
    p.dialogs.length > 0 && !(await isOpen(p, 'setDlg')),
  );
  await done(p);
});
