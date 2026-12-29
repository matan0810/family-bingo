import { expect, it } from 'vitest';
import { utcDay } from './time';

it('names a day, by UTC', () => expect(utcDay(Date.UTC(2026, 11, 23, 23, 59))).toBe('2026-12-23'));
