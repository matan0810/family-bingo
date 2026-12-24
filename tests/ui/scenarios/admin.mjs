// UI checks: admin: entry → rate
import { ITEMS, PLAYERS as P, ROLE, poolFor } from '../../fixtures.mjs';
import { SIZES } from '../../source.mjs';
import { check, done, isOpen, scenario } from '../harness.mjs';
import { checkStage, open } from '../server.mjs';

console.log('— admin: entry → rate');
await scenario(async () => {
  const p = await open('entry', { admin: true });
  check(
    'phase bar',
    JSON.stringify(await p.locator('.stepper span').allTextContents()) ===
      JSON.stringify(['ניחושים', 'דירוג', 'משחק', 'סיום']),
  );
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
  const adm = await p.textContent('#adm');
  check(
    'no rater picker: the raters are the admins',
    adm.includes('המדרגים') && [ROLE.owner, ROLE.admin].every((f) => adm.includes(f)),
    adm,
  );
  check('one next step stands out', (await p.locator('#adm .next button').count()) === 1);
  await p.click('[data-act="rate"]');
  await checkStage('start rating', p, 'rate');
  check(
    'asks before changing phase, then the sheet closes',
    p.dialogs.length > 0 && !(await isOpen(p, 'setDlg')),
  );
  await done(p);
});
