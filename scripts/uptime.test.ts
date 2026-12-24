import { describe, expect, it } from 'vitest';
import { nextStep, pageCheck, targets } from './uptime';
describe('the uptime check', () => {
  it('takes the site for up only when it is the site', () => {
    expect(pageCheck(200, '<body><main id="app"></main></body>')).toBeUndefined();
    expect(pageCheck(200, '<h1>Site not found</h1>')).toBeDefined();
    expect(pageCheck(404, '<main id="app">')).toBe('answered 404');
  });

  it('asks for nothing before the first release', () => {
    const homepage = 'https://me.github.io/site';
    expect(targets({ version: '0.0.0', homepage })).toEqual([]);
    expect(targets({ version: '0.1.0', homepage }).map((t) => t.url)).toEqual([`${homepage}/`]);
  });

  it('opens one issue for an outage and closes it once over', () => {
    expect(nextStep(true, false)).toBe('open');
    expect(nextStep(true, true)).toBe('none');
    expect(nextStep(false, true)).toBe('close');
    expect(nextStep(false, false)).toBe('none');
  });
});
