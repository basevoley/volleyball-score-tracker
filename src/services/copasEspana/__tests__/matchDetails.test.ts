import { describe, test, expect } from 'vitest';
import { buildCopaMatchDetails, COPA_MAX_SETS } from '../matchDetails';
import { parseDivision } from '../normalize';
import { EMPTY_COMPETITION_STATS } from '../../../shared/utils/competitionStats';
import type { Copa, CopaCompeticion } from '../types';
import { DIVISION_197 } from './fixtures';

const data = parseDivision(DIVISION_197);
const competicion: CopaCompeticion = {
  id: 173, nombre: 'Cadete Masculino', nombreCompeticion: 'COPA DE ESPAÑA CADETE MASCULINO',
  divisiones: [{ competicionFinalId: 197, nombre: 'A' }, { competicionFinalId: 198, nombre: 'B' }],
};
const copa: Copa = { id: 3, nombre: 'Copa de España 2026 Almería', logo: 'poster.jpg', competiciones: [competicion] };
const [faseGrupos] = data.fases;
const [grupoA] = faseGrupos.grupos;

function build(matchIndex: number, over: Partial<CopaCompeticion> = {}) {
  const comp = { ...competicion, ...over };
  return buildCopaMatchDetails(grupoA.matches[matchIndex], { copa, competicion: comp, division: comp.divisiones[0], fase: faseGrupos, grupo: grupoA });
}

describe('buildCopaMatchDetails', () => {
  test('fills teams, venue, header, logo and a best-of-3 format', () => {
    const details = build(1);
    expect(details).toMatchObject({
      teamA: 'CV COLLADO VILLALBA',
      teamB: 'CONQUERIDOR VALENCIA A',
      stadium: 'PABELLÓN CENTRAL',
      matchHeader: 'COPA DE ESPAÑA CADETE MASCULINO - División A',
      extendedInfo: 'FASE DE GRUPOS · GRUPO A · Jornada 2',
      competitionLogo: 'poster.jpg',
      maxSets: COPA_MAX_SETS,
    });
    expect(COPA_MAX_SETS).toBe(3);
  });

  test('uses the standings row of each team, and empty stats for teams without one', () => {
    const { stats } = build(1) as { stats: { teamA: unknown; teamB: { ranking: number; totalMatchesWon: number } } };
    expect(stats.teamA).toEqual(EMPTY_COMPETITION_STATS);
    expect(stats.teamB.ranking).toBe(2);
    expect(stats.teamB.totalMatchesWon).toBe(1);
  });

  test('omits the division from the header when the competition has only one', () => {
    expect(build(0, { divisiones: [{ competicionFinalId: 197, nombre: 'A' }] }).matchHeader).toBe('COPA DE ESPAÑA CADETE MASCULINO');
  });

  test('does not repeat the name when fase and grupo are called the same', () => {
    const fase = { id: 'f', nombre: 'FINAL', grupos: [] };
    const grupo = { ...grupoA, nombre: 'Final' };
    const details = buildCopaMatchDetails(grupoA.matches[0], { copa, competicion, division: competicion.divisiones[0], fase, grupo });
    expect(details.extendedInfo).toBe('FINAL · Jornada 1');
  });
});
