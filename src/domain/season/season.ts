import type { SeasonMode } from '../../types';

// Mirrors the overlay's src/seasonal/christmas/season.ts: the tracker must agree with the overlay on
// when the season is on. Both use the device's local date (the two devices may differ, which is what
// the forced 'on' / 'off' modes are for).
const LAST_JANUARY_DAY = 6; // Epiphany

/** True from 1 December through 6 January inclusive. */
export function isInChristmasWindow(date: Date): boolean {
    const month = date.getMonth(); // 0 = January
    return month === 11 || (month === 0 && date.getDate() <= LAST_JANUARY_DAY);
}

/** `on` / `off` override the calendar; anything else (`auto`, missing, unknown) follows it. */
export function isChristmasActive(mode: SeasonMode | undefined, now: Date = new Date()): boolean {
    if (mode === 'on') return true;
    if (mode === 'off') return false;
    return isInChristmasWindow(now);
}
