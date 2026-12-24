import { describe, expect, it } from 'vitest';
import { cleanMessage, ERROR_MESSAGE_MAX, parseErrorReport } from './errorReport';

const good = {
  message: 'TypeError: x is not a function',
  file: 'main-Ab_1-c.js',
  at: '12:3456',
  screen: 'settings',
  version: '1.21.0',
  browser: 'Chrome 140 · Android',
  crash: false,
};

describe('cleanMessage', () => {
  it.each([
    [
      "TypeError: Cannot read properties of undefined (reading 'topic')",
      "TypeError: Cannot read properties of undefined (reading 'topic')",
    ],
    ["ReferenceError: Can't find variable: foo", "ReferenceError: Can't find variable: foo"],
    [
      `SyntaxError: Unexpected token 'ש', "שלום לך" is not JSON`,
      'SyntaxError: Unexpected token …, … is not JSON',
    ],
    ['Error: no question משהו שכתבתי here', 'Error: no question … here'],
    ['Error: at https://x.test/#/signed-in/abc?d=1 failed', 'Error: at … failed'],
    ['Error: someone@example.com, 0521234567', 'Error: … #'],
    [`Error: ${'aB3-'.repeat(12)}`, 'Error: …'],
    ['Error: two\n  lines\u202e', 'Error: two lines'],
  ])('%s', (raw, clean) => {
    expect(cleanMessage(raw)).toBe(clean);
    expect(cleanMessage(clean), 'cleaned again, the same').toBe(clean);
  });

  it('is capped', () => {
    expect(cleanMessage('a b '.repeat(500))).toHaveLength(ERROR_MESSAGE_MAX);
  });
});

describe('parseErrorReport', () => {
  it('takes a report, cleaning the message again', () => {
    expect(parseErrorReport(good)).toEqual(good);
    expect(parseErrorReport({ ...good, message: 'Error: "words"' })?.message).toBe('Error: …');
  });

  it.each([
    { ...good, extra: 1 },
    { ...good, message: '' },
    { ...good, message: 'x'.repeat(ERROR_MESSAGE_MAX + 1) },
    { ...good, file: '../a.js' },
    { ...good, at: '1' },
    { ...good, screen: 'signed-in/code' },
    { ...good, screen: 'course/x/practice?q=1' },
    { ...good, version: 'x' },
    { ...good, browser: 'Mozilla/5.0 (Linux; Android 14; SM-S911B)' },
    { ...good, crash: 'yes' },
    'x',
  ])('refuses %j', (bad) => {
    expect(parseErrorReport(bad)).toBeUndefined();
  });
});
