import { describe, test, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PreMatch from '../PreMatch';
import { initialMatchDetails } from '../../../domain/match/defaults';

vi.mock('../../../contexts/MatchContext', () => ({
  useMatchContext: () => ({ matchDetails: initialMatchDetails, setMatchDetails: vi.fn() }),
}));

// The selector has its own tests; here it only has to be reachable and hand a match back.
vi.mock('../FvcmMatchSelector', () => ({
  default: ({ onSelectMatch, onClose }: { onSelectMatch: (d: Record<string, unknown>) => void; onClose: () => void }) => (
    <div data-testid="fvcm-selector">
      <button onClick={() => onSelectMatch({
        teamA: 'CV Local', teamB: 'CV Visitante', teamALogo: '', teamBLogo: '',
        matchHeader: 'Liga Regional Júnior Femenina', extendedInfo: 'Jornada 3', stadium: 'Pabellón Uno',
        competitionLogo: 'https://fvcm.es/logo.png', maxSets: 5,
        stats: { teamA: initialMatchDetails.stats.teamA, teamB: initialMatchDetails.stats.teamB },
      })}>pick</button>
      <button onClick={onClose}>close</button>
    </div>
  ),
}));

describe('PreMatch — FVCM import entry', () => {
  test('offers FVCM in the import menu', async () => {
    render(<PreMatch />);

    await userEvent.click(screen.getAllByRole('button').find(b => b.getAttribute('aria-haspopup') === 'true')!);

    expect(await screen.findByRole('menuitem', { name: /FVCM/ })).toBeInTheDocument();
  });

  test('opens the FVCM selector when chosen, and makes it the default import source', async () => {
    render(<PreMatch />);
    await userEvent.click(screen.getAllByRole('button').find(b => b.getAttribute('aria-haspopup') === 'true')!);

    await userEvent.click(await screen.findByRole('menuitem', { name: /FVCM/ }));

    expect(await screen.findByTestId('fvcm-selector')).toBeInTheDocument();
    await userEvent.click(screen.getByText('close'));
    expect(screen.queryByTestId('fvcm-selector')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Importar desde.*FVCM/ })).toBeInTheDocument();
  });

  test('fills the form with the match picked in the selector, and closes it', async () => {
    render(<PreMatch />);
    await userEvent.click(screen.getAllByRole('button').find(b => b.getAttribute('aria-haspopup') === 'true')!);
    await userEvent.click(await screen.findByRole('menuitem', { name: /FVCM/ }));

    await userEvent.click(await screen.findByText('pick'));

    expect(screen.getByLabelText('Cabecera de presentación del partido')).toHaveValue('Liga Regional Júnior Femenina');
    expect(screen.getByLabelText('Información secundaria')).toHaveValue('Jornada 3');
    expect(screen.queryByTestId('fvcm-selector')).not.toBeInTheDocument();
  });
});
