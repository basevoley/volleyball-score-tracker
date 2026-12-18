import type { CelebrationTextEntry, EffectPreferences } from '../../types';
import { SEASONAL_TEXT_EFFECTS } from './constants';

// Christmas texts offered in season only. They are not part of the stored list: the operator cannot
// edit or delete them, and they vanish by themselves when the season ends (no July "¡¡BOLAZO!!").
export const SEASONAL_TEXT_ENTRIES: readonly CelebrationTextEntry[] = [
    { id: 'season-christmas-ho-ho-ho', text: '🎅🏻 HO HO HO!! VAYA PUNTAZO!!', effect: 'sleigh' },
    { id: 'season-christmas-regalo', text: '🎁 ¡¡REGALO DIRECTO!!', effect: 'gift' },
    { id: 'season-christmas-bolazo', text: '⛄ ¡¡BOLAZO!! ❄️', effect: 'snowball' },
    { id: 'season-christmas-arbol', text: '🎄 ¡¡SE QUEDÓ EN EL ÁRBOL!! 🎄', effect: 'ornament' },
];

/**
 * The preferences with the season's texts added after (and the season's effects added to the random pool) the operator's own. An empty list stays empty
 * (the operator turned texts off by deleting them) and the first text, which `every-point` uses, is
 * never displaced.
 */
export const withSeasonalTexts = (prefs: EffectPreferences, seasonActive: boolean): EffectPreferences =>
    seasonActive && prefs.texts.length > 0
        ? {
          ...prefs,
          texts: [...prefs.texts, ...SEASONAL_TEXT_ENTRIES.map(entry => ({ ...entry }))],
          extraEffects: SEASONAL_TEXT_EFFECTS.map(e => e.id),
      }
        : prefs;
