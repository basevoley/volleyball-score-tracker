import { describe, it, expect } from 'vitest';
import { isChristmasActive, isInChristmasWindow } from '../season';

const day = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);

describe('isInChristmasWindow', () => {
    it.each([
        [day(2026, 11, 30), false],
        [day(2026, 12, 1), true],
        [day(2026, 12, 25), true],
        [day(2027, 1, 6), true],
        [day(2027, 1, 7), false],
        [day(2026, 7, 15), false],
    ])('%s -> %s', (date, expected) => {
        expect(isInChristmasWindow(date)).toBe(expected);
    });
});

describe('isChristmasActive', () => {
    it('follows the calendar in auto, when missing and when unknown', () => {
        expect(isChristmasActive('auto', day(2026, 12, 10))).toBe(true);
        expect(isChristmasActive(undefined, day(2026, 7, 10))).toBe(false);
        expect(isChristmasActive('weird' as never, day(2026, 12, 10))).toBe(true);
    });

    it('forces the season with on and off', () => {
        expect(isChristmasActive('on', day(2026, 7, 10))).toBe(true);
        expect(isChristmasActive('off', day(2026, 12, 10))).toBe(false);
    });
});
