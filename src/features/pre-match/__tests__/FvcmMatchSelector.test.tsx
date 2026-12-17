import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import FvcmMatchSelector from '../FvcmMatchSelector';
import type { FvcmCompetition, FvcmCompetitionData, FvcmMatch } from '../../../services/fvcm/types';
import type { TeamCompetitionStats } from '../../../types';

vi.mock('../../../services/fvcm/fvcmClient', () => ({
  fetchCompetitions: vi.fn(),
  fetchCompetitionData: vi.fn(),
}));
// Deterministic badges: the real matcher fuzzy-searches 96 team logos.
vi.mock('../../../shared/utils/badgeUtils', () => ({
  getBestBadge: vi.fn((name: string) => (name === 'Actual FC' ? 'badge://actual' : null)),
}));

import { fetchCompetitions, fetchCompetitionData } from '../../../services/fvcm/fvcmClient';

const FVCM_LOGO = 'https://fvcm.es/wp-content/uploads/logo-fvcm-png-1.png';

const LEAGUE: FvcmCompetition = { id: 158, name: 'Liga Regional Júnior Femenina', tipoCom: 1 };
const OTHER_LEAGUE: FvcmCompetition = { id: 196, name: 'Segunda División Femenina - Grupo A', tipoCom: 1 };
const FINAL: FvcmCompetition = { id: 207, name: 'Fase Final Juvenil Femenina', tipoCom: 2 };

const STATS: TeamCompetitionStats = {
  ranking: 2, competitionPoints: 9, matchesPlayed: 4, totalMatchesWon: 3, won3Points: 2, won2Points: 1,
  totalMatchesLost: 1, lost1Point: 1, lost0Points: 0, totalPointsScored: 408, totalPointsReceived: 361,
};
const EMPTY_STATS: TeamCompetitionStats = {
  ranking: 0, competitionPoints: 0, matchesPlayed: 0, totalMatchesWon: 0, won3Points: 0, won2Points: 0,
  totalMatchesLost: 0, lost1Point: 0, lost0Points: 0, totalPointsScored: 0, totalPointsReceived: 0,
};

function match(round: string, number: number, homeTeam: string, over: Partial<FvcmMatch> = {}): FvcmMatch {
  return {
    round, number, homeTeam, awayTeam: 'Rival', date: '21-11-2026', time: '16:30', venue: 'Pabellón Uno',
    finished: false, homeSets: 0, awaySets: 0, ...over,
  };
}

function data(competition: FvcmCompetition, over: Partial<FvcmCompetitionData> = {}): FvcmCompetitionData {
  return {
    competition,
    currentRound: 'Jornada 3',
    standings: { 'actual fc': { team: 'Actual FC', stats: STATS } },
    matches: [
      match('Jornada 1', 1, 'Aplazado FC'),
      match('Jornada 2', 1, 'Segundo FC', { finished: true, homeSets: 3, awaySets: 1 }),
      match('Jornada 3', 1, 'Actual FC'),
      match('Jornada 3', 2, 'Jugado FC', { finished: true, homeSets: 0, awaySets: 3 }),
    ],
    ...over,
  };
}

async function pickCompetition(name: string) {
  await userEvent.click(await screen.findByRole('combobox', { name: /^Competición/ }));
  await userEvent.click(await screen.findByRole('option', { name }));
}

async function openRoundSelect() {
  await userEvent.click(screen.getByRole('combobox', { name: /^Jornada/ }));
}

function renderSelector(props: Partial<{ onSelectMatch: () => void; onClose: () => void }> = {}) {
  const onSelectMatch = props.onSelectMatch ?? vi.fn();
  const onClose = props.onClose ?? vi.fn();
  render(<FvcmMatchSelector onSelectMatch={onSelectMatch} onClose={onClose} />);
  return { onSelectMatch, onClose };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(fetchCompetitions).mockResolvedValue([LEAGUE, OTHER_LEAGUE]);
  vi.mocked(fetchCompetitionData).mockImplementation(async competition => data(competition));
});

describe('FvcmMatchSelector — competition list', () => {
  test('is titled FVCM and lists the competitions the client returns', async () => {
    renderSelector();

    expect(screen.getByText('FVCM')).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('combobox', { name: /^Competición/ }));
    expect(await screen.findByRole('option', { name: 'Liga Regional Júnior Femenina' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Segunda División Femenina - Grupo A' })).toBeInTheDocument();
  });

  test('groups competitions under "Fases de grupos" and "Fases finales" when both exist', async () => {
    vi.mocked(fetchCompetitions).mockResolvedValue([LEAGUE, FINAL]);
    renderSelector();

    await userEvent.click(await screen.findByRole('combobox', { name: /^Competición/ }));

    expect(await screen.findByText('Fases de grupos')).toBeInTheDocument();
    expect(screen.getByText('Fases finales')).toBeInTheDocument();
  });

  test('shows no group headings when there are only group-phase competitions', async () => {
    renderSelector();

    await userEvent.click(await screen.findByRole('combobox', { name: /^Competición/ }));
    await screen.findByRole('option', { name: LEAGUE.name });

    expect(screen.queryByText('Fases de grupos')).not.toBeInTheDocument();
  });

  test('loads a lone competition straight away, like the other selectors skip single-option levels', async () => {
    vi.mocked(fetchCompetitions).mockResolvedValue([LEAGUE]);
    renderSelector();

    expect(await screen.findByText('Actual FC vs Rival')).toBeInTheDocument();
    expect(fetchCompetitionData).toHaveBeenCalledWith(LEAGUE, false);
  });

  test('says so when the federation lists no competitions', async () => {
    vi.mocked(fetchCompetitions).mockResolvedValue([]);
    renderSelector();

    expect(await screen.findByText('No hay competiciones disponibles')).toBeInTheDocument();
  });

  test('shows the error when the list cannot be loaded', async () => {
    vi.mocked(fetchCompetitions).mockRejectedValue(new Error('FVCM no disponible (error 502)'));
    renderSelector();

    expect(await screen.findByText('FVCM no disponible (error 502)')).toBeInTheDocument();
  });
});

describe('FvcmMatchSelector — rounds and matches', () => {
  test('opens on the current round, not the first, and marks it in the dropdown', async () => {
    renderSelector();
    await pickCompetition(LEAGUE.name);

    expect(await screen.findByText('Actual FC vs Rival')).toBeInTheDocument();
    expect(screen.queryByText('Aplazado FC vs Rival')).not.toBeInTheDocument();
    await openRoundSelect();
    expect(screen.getByRole('option', { name: 'Jornada 3 (actual)' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Jornada 1' })).toBeInTheDocument();
  });

  test('lets the operator browse to an earlier round, e.g. for a postponed match', async () => {
    renderSelector();
    await pickCompetition(LEAGUE.name);
    await screen.findByText('Actual FC vs Rival');

    await openRoundSelect();
    await userEvent.click(screen.getByRole('option', { name: 'Jornada 1' }));

    expect(screen.getByText('Aplazado FC vs Rival')).toBeInTheDocument();
    expect(screen.queryByText('Actual FC vs Rival')).not.toBeInTheDocument();
  });

  test('uses the full round name for finals, with no "Jornada" prefix added', async () => {
    vi.mocked(fetchCompetitions).mockResolvedValue([FINAL, LEAGUE]);
    vi.mocked(fetchCompetitionData).mockResolvedValue(data(FINAL, {
      currentRound: 'CUARTOS DE FINAL (IDA)',
      matches: [match('OCTAVOS DE FINAL (IDA)', 1, 'A'), match('CUARTOS DE FINAL (IDA)', 1, 'B')],
    }));
    renderSelector();
    await pickCompetition(FINAL.name);
    await screen.findByText('B vs Rival');

    await openRoundSelect();

    expect(screen.getByRole('option', { name: 'CUARTOS DE FINAL (IDA) (actual)' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'OCTAVOS DE FINAL (IDA)' })).toBeInTheDocument();
  });

  test('hides the round dropdown when the competition has a single round', async () => {
    vi.mocked(fetchCompetitionData).mockResolvedValue(data(LEAGUE, {
      currentRound: 'Jornada 1',
      matches: [match('Jornada 1', 1, 'Unico FC')],
    }));
    renderSelector();
    await pickCompetition(LEAGUE.name);

    expect(await screen.findByText('Unico FC vs Rival')).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /^Jornada/ })).not.toBeInTheDocument();
  });

  test('shows date, time and venue for a pending match', async () => {
    renderSelector();
    await pickCompetition(LEAGUE.name);

    expect(await screen.findByText('21-11-2026 16:30 · Pabellón Uno')).toBeInTheDocument();
  });

  test('leaves out the parts the site did not give (no time, no venue)', async () => {
    vi.mocked(fetchCompetitionData).mockResolvedValue(data(LEAGUE, {
      currentRound: 'Jornada 1',
      matches: [match('Jornada 1', 1, 'Sin Datos', { date: '21-11-2026', time: '', venue: '' })],
    }));
    renderSelector();
    await pickCompetition(LEAGUE.name);

    expect(await screen.findByText('21-11-2026')).toBeInTheDocument();
  });

  test('shows a finished match with its score and does not let it be picked', async () => {
    const { onSelectMatch } = renderSelector();
    await pickCompetition(LEAGUE.name);

    const finished = (await screen.findByText('Jugado FC vs Rival')).closest('[role="button"], li')!;
    expect(screen.getByText(/FINALIZADO: 0-3/)).toBeInTheDocument();
    expect(finished).toHaveAttribute('aria-disabled', 'true');
    // The browser already blocks real clicks (pointer-events: none); force one through anyway,
    // so the guarantee does not depend on CSS alone.
    await userEvent.click(finished, undefined, { skipPointerEventsCheck: true });
    expect(onSelectMatch).not.toHaveBeenCalled();
  });

  test('says so when a round has no matches', async () => {
    vi.mocked(fetchCompetitionData).mockResolvedValue(data(LEAGUE, { currentRound: 'Jornada 9', matches: [] }));
    renderSelector();
    await pickCompetition(LEAGUE.name);

    expect(await screen.findByText('No hay partidos disponibles para esta jornada')).toBeInTheDocument();
  });

  test('shows the error when the competition cannot be loaded', async () => {
    vi.mocked(fetchCompetitionData).mockRejectedValue(new Error('FVCM no disponible (error 500)'));
    renderSelector();
    await pickCompetition(LEAGUE.name);

    expect(await screen.findByText('FVCM no disponible (error 500)')).toBeInTheDocument();
  });

  test('ignores a slow response for a competition the operator has already left', async () => {
    let releaseSlow!: (d: FvcmCompetitionData) => void;
    vi.mocked(fetchCompetitionData).mockImplementation(competition =>
      competition.id === LEAGUE.id
        ? new Promise<FvcmCompetitionData>(resolve => { releaseSlow = resolve; })
        : Promise.resolve(data(competition, {
            currentRound: 'Jornada 1',
            matches: [match('Jornada 1', 1, 'Nuevo FC')],
          })));
    renderSelector();

    await pickCompetition(LEAGUE.name);
    await pickCompetition(OTHER_LEAGUE.name);
    expect(await screen.findByText('Nuevo FC vs Rival')).toBeInTheDocument();
    releaseSlow(data(LEAGUE));

    await waitFor(() => expect(fetchCompetitionData).toHaveBeenCalledTimes(2));
    expect(screen.getByText('Nuevo FC vs Rival')).toBeInTheDocument();
    expect(screen.queryByText('Actual FC vs Rival')).not.toBeInTheDocument();
  });
});

describe('FvcmMatchSelector — refresh', () => {
  test('forces a reload of the list and the competition, and keeps the round being browsed', async () => {
    renderSelector();
    await pickCompetition(LEAGUE.name);
    await screen.findByText('Actual FC vs Rival');
    await openRoundSelect();
    await userEvent.click(screen.getByRole('option', { name: 'Jornada 1' }));

    await userEvent.click(await screen.findByRole('button', { name: 'Actualizar' }));

    await waitFor(() => expect(fetchCompetitionData).toHaveBeenLastCalledWith(LEAGUE, true));
    expect(fetchCompetitions).toHaveBeenLastCalledWith(true);
    expect(await screen.findByText('Aplazado FC vs Rival')).toBeInTheDocument();
  });

  test('is only offered once something has been loaded', async () => {
    renderSelector();

    await screen.findByRole('combobox', { name: /^Competición/ });

    expect(screen.queryByRole('button', { name: 'Actualizar' })).not.toBeInTheDocument();
  });
});

describe('FvcmMatchSelector — picking a match', () => {
  test('hands the pre-match form everything the other selectors do, with the FVCM logo', async () => {
    const { onSelectMatch, onClose } = renderSelector();
    await pickCompetition(LEAGUE.name);

    await userEvent.click(await screen.findByText('Actual FC vs Rival'));

    expect(onSelectMatch).toHaveBeenCalledWith({
      teamA: 'Actual FC',
      teamB: 'Rival',
      teamALogo: 'badge://actual',
      teamBLogo: '',
      matchHeader: 'Liga Regional Júnior Femenina',
      extendedInfo: 'Jornada 3',
      stadium: 'Pabellón Uno',
      competitionLogo: FVCM_LOGO,
      maxSets: 5,
      stats: { teamA: STATS, teamB: EMPTY_STATS },
    });
    expect(onClose).toHaveBeenCalled();
  });

  test('looks standings up by team name regardless of case and surrounding spaces', async () => {
    vi.mocked(fetchCompetitionData).mockResolvedValue(data(LEAGUE, {
      currentRound: 'Jornada 1',
      matches: [match('Jornada 1', 1, '  ACTUAL fc ')],
    }));
    const { onSelectMatch } = renderSelector();
    await pickCompetition(LEAGUE.name);

    await userEvent.click(await screen.findByText('ACTUAL fc vs Rival'));

    expect(onSelectMatch).toHaveBeenCalledWith(expect.objectContaining({
      stats: { teamA: STATS, teamB: EMPTY_STATS },
    }));
  });

  test('uses empty stats for both teams in a final phase, which has no standings', async () => {
    vi.mocked(fetchCompetitions).mockResolvedValue([FINAL, LEAGUE]);
    vi.mocked(fetchCompetitionData).mockResolvedValue(data(FINAL, {
      standings: {},
      currentRound: 'SEMIFINALES',
      matches: [match('SEMIFINALES', 1, 'Finalista FC')],
    }));
    const { onSelectMatch } = renderSelector();
    await pickCompetition(FINAL.name);

    await userEvent.click(await screen.findByText('Finalista FC vs Rival'));

    expect(onSelectMatch).toHaveBeenCalledWith(expect.objectContaining({
      matchHeader: 'Fase Final Juvenil Femenina',
      extendedInfo: 'SEMIFINALES',
      stats: { teamA: EMPTY_STATS, teamB: EMPTY_STATS },
    }));
  });
});
