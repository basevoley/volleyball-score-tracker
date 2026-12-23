import type { TeamCompetitionStats } from '../../types';
import type { LigaMatch, LigaMatchResult, LigaStanding } from '../ligasNacionales/types';
import type { CopaDivisionData, CopaFase, CopaGrupo } from './types';

// ── Raw payload of intranet.esvoley.es /encuentros/getFasesGruposPartidos ─────────────────

export interface RawPartido {
  id: number;
  jornada: number;
  fecha: string;
  hora: string;
  pabellon: string;
  estaFinalizado: boolean;
  equipoLocalId: number;
  equipoVisitanteId: number;
  equipoLocal: string;
  equipoVisitante: string;
  imagenEquipoLocal: string;
  imagenEquipoVisitante: string;
  resultadoLocal: number;
  resultadoVisitante: number;
  set1Local: number;
  set2Local: number;
  set3Local: number;
  set1Visitante: number;
  set2Visitante: number;
  set3Visitante: number;
}

export interface RawClasificacion {
  nombre: string;
  Posicion: number;
  Puntos: number;
  PartidosJugados: number;
  PartidosGanados3: number;
  PartidosGanados2: number;
  PartidosPerdidos1: number;
  PartidosPerdidos0: number;
  PuntosAFavor: number;
  PuntosEnContra: number;
  imagen: string;
}

export interface RawGrupo {
  id: number;
  nombre: string;
  Clasificacion: RawClasificacion[];
  partidos: RawPartido[];
}

export interface RawFase {
  id: number;
  nombre: string;
  grupos: RawGrupo[];
}

export interface RawDivisionContent {
  fases: RawFase[];
}

// ── Helpers ───────────────────────────────────────────────────────────────────────────────

// The API serves club crests resized by a `tamano` query parameter. Measured on the live
// endpoint: sm = 40px, md = 120px, anything bigger (ml, lg, none…) = the 400px original. The
// default `sm` looks blurry on the overlay, so imported logos are bumped to `ml`.
const LOGO_SIZE = 'ml';

export function upscaleLogoUrl(url: string): string {
  if (!url) return url;
  try {
    const parsed = new URL(url);
    if (!parsed.searchParams.has('tamano')) return url;
    parsed.searchParams.set('tamano', LOGO_SIZE);
    return parsed.toString();
  } catch {
    return url; // not an absolute URL — leave it alone rather than break it
  }
}

// The API appends the category to every team ("EMV SAN JUAN DEL PUERTO Cadete Masculino"),
// which is noise on the overlay and defeats the badge fuzzy-match.
const CATEGORY_SUFFIX = /\s+(benjam[ií]n|alev[ií]n|infantil|cadete|juvenil|j[uú]nior|s[eé]nior|veteran[oa]s?)\s+(masculin[oa]|femenin[oa])\s*$/i;

export function cleanTeamName(raw: string): string {
  return raw.replace(CATEGORY_SUFFIX, '').trim();
}

// Fixtures whose teams aren't decided yet come with team id 0 and a descriptive name
// ("PUESTOS 1-6 - GRUPO GRUPO 1 - 1"). Tidy the doubled word so the list reads sensibly.
function placeholderLabel(raw: string): string {
  return raw.replace(/GRUPO GRUPO/g, 'GRUPO').trim();
}

export function isPlaceholder(p: Pick<RawPartido, 'equipoLocalId' | 'equipoVisitanteId'>): boolean {
  return !p.equipoLocalId || !p.equipoVisitanteId;
}

// Unplayed matches come as 0-0 (never null) and a real result is never 0-0, so a match has a
// result when it's flagged finished or any set was won — same rule the esvoley.es page applies.
export function hasResult(p: Pick<RawPartido, 'estaFinalizado' | 'resultadoLocal' | 'resultadoVisitante'>): boolean {
  return p.estaFinalizado || p.resultadoLocal > 0 || p.resultadoVisitante > 0;
}

export function toMatch(p: RawPartido): LigaMatch {
  const pending = isPlaceholder(p);
  return {
    id: p.id,
    homeTeam: pending ? placeholderLabel(p.equipoLocal) : cleanTeamName(p.equipoLocal),
    awayTeam: pending ? placeholderLabel(p.equipoVisitante) : cleanTeamName(p.equipoVisitante),
    homeLogo: pending ? '' : upscaleLogoUrl(p.imagenEquipoLocal),
    awayLogo: pending ? '' : upscaleLogoUrl(p.imagenEquipoVisitante),
    date: p.fecha,
    time: p.hora,
    venue: p.pabellon,
    jornadaNumero: String(p.jornada),
    teamsPending: pending,
  };
}

export function toResult(p: RawPartido): LigaMatchResult {
  return { finished: hasResult(p), homeScore: p.resultadoLocal, awayScore: p.resultadoVisitante };
}

// The API has no win/loss totals; they follow from the 3-2-1-0 points breakdown.
export function toStats(row: RawClasificacion): TeamCompetitionStats {
  return {
    ranking: row.Posicion,
    competitionPoints: row.Puntos,
    matchesPlayed: row.PartidosJugados,
    totalMatchesWon: row.PartidosGanados3 + row.PartidosGanados2,
    won3Points: row.PartidosGanados3,
    won2Points: row.PartidosGanados2,
    totalMatchesLost: row.PartidosPerdidos1 + row.PartidosPerdidos0,
    lost1Point: row.PartidosPerdidos1,
    lost0Points: row.PartidosPerdidos0,
    totalPointsScored: row.PuntosAFavor,
    totalPointsReceived: row.PuntosEnContra,
  };
}

function toStandings(rows: RawClasificacion[]): Record<string, LigaStanding> {
  const standings: Record<string, LigaStanding> = {};
  for (const row of rows) {
    const team = cleanTeamName(row.nombre);
    standings[team.toLowerCase()] = { team, logo: upscaleLogoUrl(row.imagen), stats: toStats(row) };
  }
  return standings;
}

export function parseDivision(content: RawDivisionContent): CopaDivisionData {
  const results: Record<number, LigaMatchResult> = {};
  const fases: CopaFase[] = (content.fases ?? []).map(fase => ({
    id: String(fase.id),
    nombre: fase.nombre.trim(),
    grupos: (fase.grupos ?? []).map((grupo): CopaGrupo => {
      for (const p of grupo.partidos ?? []) results[p.id] = toResult(p);
      return {
        id: String(grupo.id),
        nombre: grupo.nombre.trim(),
        matches: (grupo.partidos ?? []).map(toMatch),
        standings: toStandings(grupo.Clasificacion ?? []),
      };
    }),
  }));
  return { fases, results };
}

// ── Selection helpers ─────────────────────────────────────────────────────────────────────

function isPlayable(match: LigaMatch, results: Record<number, LigaMatchResult>): boolean {
  return !match.teamsPending && !results[match.id]?.finished;
}

function hasPlayable(grupo: CopaGrupo, results: Record<number, LigaMatchResult>): boolean {
  return grupo.matches.some(m => isPlayable(m, results));
}

/**
 * The jornada an operator most likely wants: the earliest one that still has a playable match.
 * '' when nothing is playable (the caller then falls back to its own default).
 */
export function firstPlayableJornada(grupo: CopaGrupo, results: Record<number, LigaMatchResult>): string {
  const pending = grupo.matches.filter(m => isPlayable(m, results));
  if (pending.length === 0) return '';
  return pending.reduce((best, m) => (Number(m.jornadaNumero) < Number(best.jornadaNumero) ? m : best)).jornadaNumero;
}

/**
 * Which fase/grupo to open on: the operator's previous choice if it still exists (refresh),
 * else the first fase/grupo with a match that can still be played, else the first of each.
 */
export function pickFaseAndGrupo(
  fases: CopaFase[],
  results: Record<number, LigaMatchResult>,
  preferFaseId?: string,
  preferGrupoId?: string,
): { fase: CopaFase; grupo: CopaGrupo } | null {
  const fase =
    fases.find(f => f.id === preferFaseId) ??
    fases.find(f => f.grupos.some(g => hasPlayable(g, results))) ??
    fases[0];
  if (!fase) return null;
  const grupo =
    fase.grupos.find(g => g.id === preferGrupoId) ??
    fase.grupos.find(g => hasPlayable(g, results)) ??
    fase.grupos[0];
  if (!grupo) return null;
  return { fase, grupo };
}
