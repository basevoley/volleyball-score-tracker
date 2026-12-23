import type { TeamCompetitionStats } from '../../types';

// Used when a team has no standings row (knockout phases, unseeded groups).
export const EMPTY_COMPETITION_STATS: TeamCompetitionStats = {
  ranking: 0, competitionPoints: 0, matchesPlayed: 0, totalMatchesWon: 0, won3Points: 0,
  won2Points: 0, totalMatchesLost: 0, lost1Point: 0, lost0Points: 0, totalPointsScored: 0, totalPointsReceived: 0,
};
