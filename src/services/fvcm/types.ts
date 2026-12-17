import type { TeamCompetitionStats } from '../../types';

// 1 = "Fases de grupos" (league table + jornadas), 2 = "Fases finales" (knockout / final rounds).
// The site's form uses these as the `tipoCom` field and picks a different select for each.
export type FvcmTipoCom = 1 | 2;

export interface FvcmCompetition {
  id: number;
  name: string;
  tipoCom: FvcmTipoCom;
}

// Dates and times stay as the site shows them (dd-mm-yyyy / HH:mm) — the selector only displays them.
export interface FvcmCalendarEntry {
  round: string;
  number: number;
  homeTeam: string;
  awayTeam: string;
  date: string;
  time: string;
  venue: string;
}

export interface FvcmSetScore {
  home: number;
  away: number;
}

export interface FvcmResult {
  round: string;
  number: number;
  homeTeam: string;
  awayTeam: string;
  homeSets: number;
  awaySets: number;
  sets: FvcmSetScore[];
}

export interface FvcmStanding {
  team: string;
  stats: TeamCompetitionStats;
}

export interface FvcmMatch {
  round: string;
  number: number;
  homeTeam: string;
  awayTeam: string;
  date: string;
  time: string;
  venue: string;
  finished: boolean;
  homeSets: number;
  awaySets: number;
}

export interface FvcmCompetitionData {
  competition: FvcmCompetition;
  matches: FvcmMatch[];
  // Keyed by lower-cased, trimmed team name — same convention as LigaGroupData.standings.
  standings: Record<string, FvcmStanding>;
  // Round to open on; '' when the site gives no hint and nothing is pending.
  currentRound: string;
}
