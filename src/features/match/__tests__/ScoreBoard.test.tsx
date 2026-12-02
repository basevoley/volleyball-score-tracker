import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import ScoreBoard from '../ScoreBoard';
import { initialMatchData, initialMatchDetails } from '../../../domain/match/defaults';
import { MAX_TIMEOUTS_PER_SET, MAX_SUBSTITUTIONS_PER_SET } from '../../../domain/match/constants';
import type { MatchData, MatchScores } from '../../../types';
import type { useMatchManager } from '../../../hooks/useMatchManager';

type MatchManager = ReturnType<typeof useMatchManager>;

// Team A uses `used`, team B has none, so the two cards can be told apart
const renderScoreBoard = (overrides: Partial<MatchData>) => {
    const match: MatchData = { ...initialMatchData, matchPhase: 'in-progress', ...overrides };
    const matchManager = {
        match,
        rally: { stage: 'start', possession: null },
        handleAction: vi.fn(),
        callTimeout: vi.fn(),
        callSubstitution: vi.fn(),
        adjustScore: vi.fn(),
        scorePoint: vi.fn(),
        updateSetsWon: vi.fn(),
        willRallyEndSet: vi.fn(() => false),
    } as unknown as MatchManager;
    render(<ScoreBoard matchDetails={initialMatchDetails} matchManager={matchManager} />);
};

const teamAButton = (labelStart: string) => {
    const [teamA] = screen.getAllByLabelText(new RegExp(`^${labelStart}`));
    return teamA.querySelector('button')!;
};

const used = (count: number): MatchScores => ({ teamA: count, teamB: 0 });

describe('ScoreBoard action limits', () => {
    describe('substitutions', () => {
        it(`stays enabled below the limit and shows n/${MAX_SUBSTITUTIONS_PER_SET}`, () => {
            renderScoreBoard({ substitutions: used(MAX_SUBSTITUTIONS_PER_SET - 1) });
            expect(screen.getByLabelText(`Cambio (${MAX_SUBSTITUTIONS_PER_SET - 1}/${MAX_SUBSTITUTIONS_PER_SET})`)).toBeInTheDocument();
            expect(teamAButton('Cambio')).toBeEnabled();
        });

        it('is disabled once the limit is reached', () => {
            renderScoreBoard({ substitutions: used(MAX_SUBSTITUTIONS_PER_SET) });
            expect(screen.getByLabelText(`Cambio (${MAX_SUBSTITUTIONS_PER_SET}/${MAX_SUBSTITUTIONS_PER_SET})`)).toBeInTheDocument();
            expect(teamAButton('Cambio')).toBeDisabled();
        });
    });

    describe('timeouts', () => {
        it(`stays enabled below the limit and shows n/${MAX_TIMEOUTS_PER_SET}`, () => {
            renderScoreBoard({ timeouts: used(MAX_TIMEOUTS_PER_SET - 1) });
            expect(screen.getByLabelText(`Tiempo Muerto (${MAX_TIMEOUTS_PER_SET - 1}/${MAX_TIMEOUTS_PER_SET})`)).toBeInTheDocument();
            expect(teamAButton('Tiempo Muerto')).toBeEnabled();
        });

        it('is disabled once the limit is reached', () => {
            renderScoreBoard({ timeouts: used(MAX_TIMEOUTS_PER_SET) });
            expect(screen.getByLabelText(`Tiempo Muerto (${MAX_TIMEOUTS_PER_SET}/${MAX_TIMEOUTS_PER_SET})`)).toBeInTheDocument();
            expect(teamAButton('Tiempo Muerto')).toBeDisabled();
        });
    });
});
