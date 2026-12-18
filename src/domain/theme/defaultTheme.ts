import type { ThemeColors, ThemeTokens } from '../../types';

// These MUST equal the overlay's own defaults (scoreboard-overlay/src/theme/theme.css). A token that
// equals its default is not "customised": the tracker leaves it out of overlaySetup, which lets the
// overlay's seasonal look (e.g. Christmas) colour it. Change them only together with theme.css.
export const DEFAULT_COLORS: Required<ThemeColors> = {
    background: '#34495e',
    text:       '#ecf0f1',
    secondary:  '#bdc3c7',
    primary:    '#3498db',
    accent:     '#f1c40f',
    serving:    '#2ecc71',
};

export const DEFAULT_FONT = 'Arial, sans-serif';

const sameColor = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Keeps only what the operator actually customised: colours that differ from the defaults and a
 * non-default font. Nothing customised gives `{}`. Other tokens (radius, animation) pass through.
 */
export function stripDefaultTheme(theme: ThemeTokens | undefined): ThemeTokens {
    const { colors, font, ...rest } = theme ?? {};
    const result: ThemeTokens = { ...rest };

    const kept = Object.entries(colors ?? {}).filter(([key, value]) =>
        value !== undefined && !sameColor(value, DEFAULT_COLORS[key as keyof ThemeColors] ?? ''));
    if (kept.length > 0) result.colors = Object.fromEntries(kept) as ThemeColors;

    if (font !== undefined && font !== DEFAULT_FONT) result.font = font;
    return result;
}
