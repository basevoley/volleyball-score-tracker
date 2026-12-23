import type { LigaMatch, LigaMatchResult, LigaStanding } from '../ligasNacionales/types';

// A "copa" is one esvoley.es agrupación (e.g. "Copa de España 2026 Almería"). It holds several
// competitions (Cadete Masculino, Cadete Femenino, ...) and each competition has one or more
// divisions (A, B, ...) — every division is an independent competition on the API side.

export interface CopaDivision {
  competicionFinalId: number;
  nombre: string;
}

export interface CopaCompeticion {
  id: number;
  nombre: string; // "Cadete Masculino"
  nombreCompeticion: string; // "COPA DE ESPAÑA CADETE MASCULINO" — official name, used as match header
  divisiones: CopaDivision[];
}

export interface Copa {
  id: number;
  nombre: string; // "Copa de España 2026 Almería"
  logo: string;
  competiciones: CopaCompeticion[];
}

export interface CopaGrupo {
  id: string;
  nombre: string;
  matches: LigaMatch[];
  standings: Record<string, LigaStanding>; // keyed by cleaned team name, lowercased
}

export interface CopaFase {
  id: string;
  nombre: string;
  grupos: CopaGrupo[];
}

export interface CopaDivisionData {
  fases: CopaFase[];
  results: Record<number, LigaMatchResult>; // keyed by match id; present for every match
}
