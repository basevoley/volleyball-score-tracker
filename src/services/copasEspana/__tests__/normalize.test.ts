import { describe, test, expect } from 'vitest';
import {
  cleanTeamName, firstPlayableJornada, hasResult, isPlaceholder, parseDivision, pickFaseAndGrupo, toMatch, toStats, upscaleLogoUrl,
} from '../normalize';
import { clasificacion, DIVISION_197, partido } from './fixtures';

describe('cleanTeamName', () => {
  test.each([
    ['EMV SAN JUAN DEL PUERTO Cadete Masculino', 'EMV SAN JUAN DEL PUERTO'],
    ['CV TENERIFE Juvenil Femenino ', 'CV TENERIFE'],
    ['C.V. ALEVÍN Infantil Masculino', 'C.V. ALEVÍN'],
    ['CV ALMERIA Júnior Femenino', 'CV ALMERIA'],
  ])('strips the category suffix from "%s"', (raw, expected) => {
    expect(cleanTeamName(raw)).toBe(expected);
  });

  test('leaves names without a category untouched', () => {
    expect(cleanTeamName('CONQUERIDOR VALENCIA A')).toBe('CONQUERIDOR VALENCIA A');
  });
});

describe('upscaleLogoUrl', () => {
  const SM = 'https://intranet.esvoley.es/api/escudos/fotoEscudoClub?Id=10390&width=0&height=0&tamano=sm&v=20261005085611';

  test('switches the size parameter to ml and keeps every other parameter', () => {
    const url = new URL(upscaleLogoUrl(SM));
    expect(url.searchParams.get('tamano')).toBe('ml');
    expect(url.origin + url.pathname).toBe('https://intranet.esvoley.es/api/escudos/fotoEscudoClub');
    expect(Object.fromEntries(url.searchParams)).toEqual({ Id: '10390', width: '0', height: '0', tamano: 'ml', v: '20261005085611' });
  });

  test('also upgrades other sizes such as md', () => {
    expect(new URL(upscaleLogoUrl(SM.replace('tamano=sm', 'tamano=md'))).searchParams.get('tamano')).toBe('ml');
  });

  test('does not add a size to URLs that have none', () => {
    const url = 'https://intranet.esvoley.es/api/escudos/local.png';
    expect(upscaleLogoUrl(url)).toBe(url);
  });

  test('passes empty and non-absolute values through untouched', () => {
    expect(upscaleLogoUrl('')).toBe('');
    expect(upscaleLogoUrl('/relative/logo.png?tamano=sm')).toBe('/relative/logo.png?tamano=sm');
  });
});

describe('toMatch logos', () => {
  test('uses the larger crest for both teams but never invents one for placeholders', () => {
    const sm = (id: number) => `https://intranet.esvoley.es/api/escudos/fotoEscudoClub?Id=${id}&tamano=sm`;
    const real = toMatch(partido({ id: 1, imagenEquipoLocal: sm(1), imagenEquipoVisitante: sm(2) }));
    expect(real.homeLogo).toContain('tamano=ml');
    expect(real.awayLogo).toContain('tamano=ml');

    const pending = toMatch(partido({ id: 2, equipoLocalId: 0, imagenEquipoLocal: sm(1) }));
    expect(pending.homeLogo).toBe('');
  });
});

describe('hasResult', () => {
  test('an unplayed 0-0 is not a result', () => {
    expect(hasResult({ estaFinalizado: false, resultadoLocal: 0, resultadoVisitante: 0 })).toBe(false);
  });
  test('finished flag or any set won counts as a result', () => {
    expect(hasResult({ estaFinalizado: true, resultadoLocal: 0, resultadoVisitante: 0 })).toBe(true);
    expect(hasResult({ estaFinalizado: false, resultadoLocal: 1, resultadoVisitante: 0 })).toBe(true);
  });
});

describe('isPlaceholder', () => {
  test('team id 0 on either side means the teams are not decided yet', () => {
    expect(isPlaceholder({ equipoLocalId: 0, equipoVisitanteId: 0 })).toBe(true);
    expect(isPlaceholder({ equipoLocalId: 5, equipoVisitanteId: 0 })).toBe(true);
    expect(isPlaceholder({ equipoLocalId: 5, equipoVisitanteId: 6 })).toBe(false);
  });
});

describe('toStats', () => {
  test('derives win/loss totals from the 3-2-1-0 breakdown', () => {
    const stats = toStats(clasificacion({
      nombre: 'X', Posicion: 3, Puntos: 7, PartidosJugados: 4, PartidosGanados3: 2, PartidosGanados2: 1,
      PartidosPerdidos1: 1, PartidosPerdidos0: 0, PuntosAFavor: 300, PuntosEnContra: 280,
    }));
    expect(stats).toEqual({
      ranking: 3, competitionPoints: 7, matchesPlayed: 4, totalMatchesWon: 3, won3Points: 2, won2Points: 1,
      totalMatchesLost: 1, lost1Point: 1, lost0Points: 0, totalPointsScored: 300, totalPointsReceived: 280,
    });
  });
});

describe('parseDivision', () => {
  const data = parseDivision(DIVISION_197);

  test('keeps fases and trims names', () => {
    expect(data.fases.map(f => f.nombre)).toEqual(['FASE DE GRUPOS', 'PUESTOS 1-6']);
    expect(data.fases[0].grupos[0].nombre).toBe('GRUPO A');
  });

  test('cleans team names in matches and keys standings by cleaned lowercase name', () => {
    const grupo = data.fases[0].grupos[0];
    expect(grupo.matches[0].homeTeam).toBe('CONQUERIDOR VALENCIA A');
    expect(grupo.standings['conqueridor valencia a'].stats.ranking).toBe(2);
  });

  test('flags placeholder fixtures, tidies their label and drops their logos', () => {
    const [placeholder] = data.fases[1].grupos[0].matches;
    expect(placeholder.teamsPending).toBe(true);
    expect(placeholder.homeTeam).toBe('FASE DE GRUPOS - GRUPO A - 1');
    expect(placeholder.homeLogo).toBe('');
  });

  test('records a result for every match, with unplayed 0-0 matches as not finished', () => {
    expect(data.results[1]).toEqual({ finished: true, homeScore: 2, awayScore: 0 });
    expect(data.results[2].finished).toBe(false);
    expect(data.results[3].finished).toBe(false);
  });

  test('tolerates groups without matches or standings', () => {
    const empty = parseDivision({ fases: [{ id: 1, nombre: 'F', grupos: [{ id: 2, nombre: 'G', Clasificacion: [], partidos: [] }] }] });
    expect(empty.fases[0].grupos[0].matches).toEqual([]);
  });
});

describe('firstPlayableJornada', () => {
  const data = parseDivision(DIVISION_197);

  test('skips finished matches and picks the earliest jornada still to play', () => {
    expect(firstPlayableJornada(data.fases[0].grupos[0], data.results)).toBe('2');
  });

  test('is empty when only placeholders remain', () => {
    expect(firstPlayableJornada(data.fases[1].grupos[0], data.results)).toBe('');
  });

  test('compares jornadas numerically, not as strings', () => {
    const grupo = parseDivision({
      fases: [{ id: 1, nombre: 'F', grupos: [{ id: 2, nombre: 'G', Clasificacion: [], partidos: [partido({ id: 1, jornada: 10 }), partido({ id: 2, jornada: 2 })] }] }],
    });
    expect(firstPlayableJornada(grupo.fases[0].grupos[0], grupo.results)).toBe('2');
  });
});

describe('pickFaseAndGrupo', () => {
  const { fases, results } = parseDivision(DIVISION_197);

  test('opens on the first fase/grupo with something playable', () => {
    expect(pickFaseAndGrupo(fases, results)?.grupo.id).toBe('1628');
  });

  test('keeps the previous choice when it still exists', () => {
    const picked = pickFaseAndGrupo(fases, results, '560', '1700');
    expect([picked?.fase.id, picked?.grupo.id]).toEqual(['560', '1700']);
  });

  test('falls back to the first fase when nothing is playable', () => {
    const allDone = { 1: { finished: true, homeScore: 2, awayScore: 0 } };
    expect(pickFaseAndGrupo(fases.slice(0, 1), allDone)?.fase.id).toBe('559');
  });

  test('returns null without fases', () => {
    expect(pickFaseAndGrupo([], {})).toBeNull();
  });
});
