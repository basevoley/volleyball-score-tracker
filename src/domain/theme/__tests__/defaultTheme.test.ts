import { describe, it, expect } from 'vitest';
import { DEFAULT_COLORS, DEFAULT_FONT, stripDefaultTheme } from '../defaultTheme';

describe('stripDefaultTheme', () => {
    it('returns {} when nothing differs from the defaults', () => {
        expect(stripDefaultTheme({ colors: { ...DEFAULT_COLORS }, font: DEFAULT_FONT })).toEqual({});
    });

    it('returns {} for a missing theme', () => {
        expect(stripDefaultTheme(undefined)).toEqual({});
        expect(stripDefaultTheme({})).toEqual({});
    });

    it('keeps only the colours that were customised', () => {
        const out = stripDefaultTheme({ colors: { ...DEFAULT_COLORS, primary: '#ff0000' } });
        expect(out).toEqual({ colors: { primary: '#ff0000' } });
    });

    it('compares colours ignoring case and spaces', () => {
        expect(stripDefaultTheme({ colors: { background: ' #34495E ' } })).toEqual({});
    });

    it('keeps a non-default font and drops the default one', () => {
        expect(stripDefaultTheme({ font: 'Georgia, serif' })).toEqual({ font: 'Georgia, serif' });
        expect(stripDefaultTheme({ font: DEFAULT_FONT })).toEqual({});
    });

    it('passes other tokens through untouched', () => {
        expect(stripDefaultTheme({ radius: '12px', animation: '1s', colors: { ...DEFAULT_COLORS } }))
            .toEqual({ radius: '12px', animation: '1s' });
    });

    // Drift alarm: the overlay's theme.css is the source of truth for the defaults.
    it('has the same defaults as the overlay theme.css when the overlay is checked out next to it', async () => {
        const fs = await import('node:fs');
        const path = await import('node:path');
        const file = path.resolve(process.cwd(), '../scoreboard-overlay/src/theme/theme.css');
        if (!fs.existsSync(file)) return; // overlay not available (e.g. CI): nothing to compare
        const css = fs.readFileSync(file, 'utf8');
        const varOf = (name: string) => new RegExp(`--ov-${name}:\\s*([^;]+);`).exec(css)?.[1].trim().toLowerCase();
        expect(varOf('bg')).toBe(DEFAULT_COLORS.background);
        expect(varOf('text')).toBe(DEFAULT_COLORS.text);
        expect(varOf('text-muted')).toBe(DEFAULT_COLORS.secondary);
        expect(varOf('primary')).toBe(DEFAULT_COLORS.primary);
        expect(varOf('accent')).toBe(DEFAULT_COLORS.accent);
        expect(varOf('serving')).toBe(DEFAULT_COLORS.serving);
        expect(varOf('font')?.toLowerCase()).toBe(DEFAULT_FONT.toLowerCase());
    });
});
