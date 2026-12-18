import { describe, it, expect } from 'vitest';
import { SEASONAL_TEXT_ENTRIES, withSeasonalTexts } from '../seasonalTexts';
import { defaultEffectPreferences, parseEffectPreferences } from '../preferences';
import { planPointEffects } from '../plan';
import { SEASONAL_TEXT_EFFECTS } from '../constants';

describe('withSeasonalTexts', () => {
    it('adds the Christmas texts after the operator texts, each tied to a Christmas effect', () => {
        const prefs = defaultEffectPreferences();
        const out = withSeasonalTexts(prefs, true);
        expect(out.texts).toHaveLength(prefs.texts.length + SEASONAL_TEXT_ENTRIES.length);
        expect(out.texts.slice(0, prefs.texts.length)).toEqual(prefs.texts);
        expect(out.texts.slice(prefs.texts.length)).toEqual(SEASONAL_TEXT_ENTRIES);
        const seasonal = SEASONAL_TEXT_EFFECTS.map(e => e.id);
        expect(SEASONAL_TEXT_ENTRIES.every(t => seasonal.includes(t.effect as never))).toBe(true);
    });

    it('leaves the preferences alone out of season', () => {
        const prefs = defaultEffectPreferences();
        expect(withSeasonalTexts(prefs, false)).toBe(prefs);
    });

    it('does not resurrect texts when the operator emptied the list', () => {
        const prefs = { ...defaultEffectPreferences(), texts: [] };
        expect(withSeasonalTexts(prefs, true).texts).toEqual([]);
    });

    it('does not change the text an every-point celebration uses', () => {
        const prefs = { ...defaultEffectPreferences(), target: 'both' as const, text: { mode: 'every-point' as const }, crowd: { mode: 'every-point' as const } };
        const plan = planPointEffects(withSeasonalTexts(prefs, true), 'teamA', 'Alfa', () => 0);
        expect(plan.immediate?.text?.content).toBe('PUNTAZO!!!');
    });

    it('offers the seasonal texts in the point dialog', () => {
        const prefs = { ...defaultEffectPreferences(), target: 'both' as const };
        const options = planPointEffects(withSeasonalTexts(prefs, true), 'teamA', 'Alfa').dialog?.options ?? [];
        expect(options.map(o => o.label)).toContain(SEASONAL_TEXT_ENTRIES[0].text);
    });
});

describe('seasonal effects', () => {
    const auto = () => ({ ...defaultEffectPreferences(), target: 'both' as const, text: { mode: 'every-point' as const }, crowd: { mode: 'every-point' as const } });
    const textEntry = { id: 'x', text: 'X', effect: 'random' as const };

    it('lets "random" draw the season effects in season and never out of season', () => {
        const prefs = { ...auto(), texts: [textEntry] };
        // rng at the very end of the range picks the last effect of the pool
        const inSeason = planPointEffects(withSeasonalTexts(prefs, true), 'teamA', 'Alfa', () => 0.999);
        const outOfSeason = planPointEffects(withSeasonalTexts(prefs, false), 'teamA', 'Alfa', () => 0.999);
        const seasonal = SEASONAL_TEXT_EFFECTS.map(e => e.id);
        expect(seasonal).toEqual(['sleigh', 'ornament', 'snowball', 'gift']);
        expect(seasonal).toContain(inSeason.immediate?.text?.effect);
        expect(seasonal).not.toContain(outOfSeason.immediate?.text?.effect);
    });

    it('keeps a stored sleigh choice when preferences are loaded', () => {
        const parsed = parseEffectPreferences({ texts: [{ id: 'a', text: 'A', effect: 'sleigh' }] });
        expect(parsed.texts[0].effect).toBe('sleigh');
    });
});
