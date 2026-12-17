import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SeasonSection } from '../SeasonSection';
import type { OverlaySetup } from '../../../types';
import { initialOverlaySetup } from '../../../domain/match/defaults';

let setup: OverlaySetup;
const setSpy = vi.fn();

vi.mock('../../../contexts/ConfigContext', () => ({
    useConfig: () => ({ overlaySetup: setup, setOverlaySetup: setSpy }),
}));

/** Runs the updater the component passed to setOverlaySetup against the current setup. */
const applied = (): OverlaySetup => setSpy.mock.calls[0][0](setup);

describe('SeasonSection', () => {
    beforeEach(() => {
        setup = { ...initialOverlaySetup };
        setSpy.mockReset();
    });

    it('shows Auto as selected when the setup has no season', () => {
        const { season: _omit, ...withoutSeason } = initialOverlaySetup;
        setup = withoutSeason;
        render(<SeasonSection />);
        expect(screen.getByRole('button', { name: 'Auto' })).toHaveAttribute('aria-pressed', 'true');
    });

    it('shows the saved mode as selected', () => {
        setup = { ...initialOverlaySetup, season: { mode: 'off' } };
        render(<SeasonSection />);
        expect(screen.getByRole('button', { name: 'Desactivado' })).toHaveAttribute('aria-pressed', 'true');
    });

    it.each([
        ['Activado', 'on'],
        ['Desactivado', 'off'],
    ])('picking "%s" saves mode "%s" and keeps the rest of the setup', (label, mode) => {
        render(<SeasonSection />);
        fireEvent.click(screen.getByRole('button', { name: label }));
        const next = applied();
        expect(next.season).toEqual({ mode });
        expect(next.sponsors).toEqual(setup.sponsors);
    });

    it('does nothing when the selected option is clicked again', () => {
        render(<SeasonSection />);
        fireEvent.click(screen.getByRole('button', { name: 'Auto' }));
        expect(setSpy).not.toHaveBeenCalled();
    });
});
