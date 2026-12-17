import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { AppearanceSection } from '../AppearanceSection';
import type { OverlaySetup } from '../../../types';
import { initialOverlaySetup } from '../../../domain/match/defaults';
import { DEFAULT_COLORS, DEFAULT_FONT } from '../../../domain/theme/defaultTheme';

let setup: OverlaySetup;
const setSpy = vi.fn();

vi.mock('../../../contexts/ConfigContext', () => ({
    useConfig: () => ({ overlaySetup: setup, setOverlaySetup: setSpy }),
}));

const savedTheme = () => setSpy.mock.calls[0][0](setup).theme;

describe('AppearanceSection save', () => {
    beforeEach(() => {
        setup = { ...initialOverlaySetup, theme: {} };
        setSpy.mockReset();
    });

    it('saves only the colour that was changed', () => {
        render(<AppearanceSection />);
        const hexInputs = screen.getAllByRole('textbox');
        fireEvent.change(hexInputs[3], { target: { value: '#ff0000' } }); // primary
        fireEvent.click(screen.getByRole('button', { name: /Guardar/ }));
        expect(savedTheme()).toEqual({ colors: { primary: '#ff0000' } });
    });

    it('saves an empty theme after resetting to the defaults', () => {
        setup = { ...initialOverlaySetup, theme: { colors: { ...DEFAULT_COLORS, primary: '#ff0000' }, font: 'Georgia, serif' } };
        render(<AppearanceSection />);
        fireEvent.click(screen.getByRole('button', { name: /Restablecer/ }));
        fireEvent.click(screen.getByRole('button', { name: /Guardar/ }));
        expect(savedTheme()).toEqual({});
        expect(DEFAULT_FONT).toBe('Arial, sans-serif');
    });
});
