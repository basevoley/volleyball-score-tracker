import { describe, test, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PreMatch from '../PreMatch';
import { initialMatchDetails } from '../../../domain/match/defaults';
import type { FvcmCompetition, FvcmCompetitionData } from '../../../services/fvcm/types';

// Unlike PreMatch.fvcm.test.tsx (which stubs the selector), nothing here is stubbed except the
// network client and the match context: the real FvcmMatchSelector must open from the real
// PreMatch menu and hand a match back to the real form. That covers what the stubbed test
// cannot: the two halves agreeing on props and on the payload shape, and the real selector
// mounting without crashing inside the real page.

vi.mock('../../../contexts/MatchContext', () => ({
  useMatchContext: () => ({ matchDetails: initialMatchDetails, setMatchDetails: vi.fn() }),
}));
vi.mock('../../../shared/utils/badgeUtils', () => ({ getBestBadge: vi.fn(() => null) }));
vi.mock('../../../services/fvcm/fvcmClient', () => ({
  fetchCompetitions: vi.fn(),
  fetchCompetitionData: vi.fn(),
}));

import { fetchCompetitions, fetchCompetitionData } from '../../../services/fvcm/fvcmClient';

const LEAGUE: FvcmCompetition = { id: 158, name: 'Liga Regional Júnior Femenina', tipoCom: 1 };
const OTHER: FvcmCompetition = { id: 196, name: 'Segunda División Femenina - Grupo A', tipoCom: 1 };

const DATA: FvcmCompetitionData = {
  competition: LEAGUE,
  currentRound: 'Jornada 4',
  standings: {},
  matches: [
    { round: 'Jornada 3', number: 1, homeTeam: 'Otro FC', awayTeam: 'Rival', date: '12-12-2026', time: '18:00', venue: 'Pabellón Dos', finished: false, homeSets: 0, awaySets: 0 },
    { round: 'Jornada 4', number: 1, homeTeam: 'CV Iniesta', awayTeam: 'ADV Miguelturra', date: '19-12-2026', time: '19:00', venue: 'Polideportivo Municipal', finished: false, homeSets: 0, awaySets: 0 },
  ],
};

async function openFvcmFromMenu() {
  await userEvent.click(screen.getAllByRole('button').find(b => b.getAttribute('aria-haspopup') === 'true')!);
  await userEvent.click(await screen.findByRole('menuitem', { name: /FVCM/ }));
}

describe('PreMatch + FvcmMatchSelector (real selector, mocked network)', () => {
  test('the dialog actually opens when FVCM is chosen from the import menu', async () => {
    vi.mocked(fetchCompetitions).mockResolvedValue([LEAGUE, OTHER]);
    render(<PreMatch />);

    await openFvcmFromMenu();

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('FVCM', { selector: 'h2' })).toBeInTheDocument();
    expect(fetchCompetitions).toHaveBeenCalled();
  });

  test('imports a match from the opened dialog into the pre-match form', async () => {
    vi.mocked(fetchCompetitions).mockResolvedValue([LEAGUE, OTHER]);
    vi.mocked(fetchCompetitionData).mockResolvedValue(DATA);
    render(<PreMatch />);
    await openFvcmFromMenu();

    await userEvent.click(await screen.findByRole('combobox', { name: /^Competición/ }));
    await userEvent.click(await screen.findByRole('option', { name: LEAGUE.name }));
    await userEvent.click(await screen.findByText('CV Iniesta vs ADV Miguelturra'));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Cabecera de presentación del partido')).toHaveValue('Liga Regional Júnior Femenina');
    expect(screen.getByLabelText('Información secundaria')).toHaveValue('Jornada 4');
    expect(screen.getByLabelText('Pabellón de juego')).toHaveValue('Polideportivo Municipal');
    expect(screen.getByLabelText('Logo de la Competicion')).toHaveValue('https://fvcm.es/wp-content/uploads/logo-fvcm-png-1.png');
    expect(screen.getByLabelText('Nombre del Equipo A')).toHaveValue('CV Iniesta');
    expect(screen.getByLabelText('Nombre del Equipo B')).toHaveValue('ADV Miguelturra');
  });
});
