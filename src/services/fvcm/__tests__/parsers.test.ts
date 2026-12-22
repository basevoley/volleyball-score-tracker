import { describe, test, expect } from 'vitest';
import { parseCompetitionList, parseCalendar, parseGroupResults, parseFinalMatches } from '../parsers';
import competitionsHtml from './fixtures/competiciones.html?raw';
import cal158 from './fixtures/comp_158_c.html?raw';
import cal167 from './fixtures/comp_167_c.html?raw';
import res158 from './fixtures/comp_158_r.html?raw';
import res167 from './fixtures/comp_167_r.html?raw';
import res196 from './fixtures/comp_196_r.html?raw';
import final207 from './fixtures/comp_207_r.html?raw';
import final199 from './fixtures/comp_199_r.html?raw';

describe('parseCompetitionList', () => {
  test('reads every group-phase option from the live form as tipoCom 1', () => {
    const list = parseCompetitionList(competitionsHtml);

    expect(list).toHaveLength(19);
    expect(list.every(c => c.tipoCom === 1)).toBe(true);
    expect(list).toContainEqual({ id: 158, name: 'Liga Regional Júnior Femenina', tipoCom: 1 });
  });

  test('trims the stray trailing spaces the site leaves in some names', () => {
    const list = parseCompetitionList(competitionsHtml);

    expect(list.find(c => c.id === 197)?.name).toBe('Liga Regional Juvenil Femenina - Grupo A1');
  });

  test('skips the "no final phases" placeholder, which has no value', () => {
    const list = parseCompetitionList(competitionsHtml);

    expect(list.filter(c => c.tipoCom === 2)).toEqual([]);
    expect(list.some(c => /No existen/.test(c.name))).toBe(false);
  });

  test('reads final-phase options from the second select as tipoCom 2', () => {
    const html = `
      <select name="competicion"><option value = 1>Liga A</option></select>
      <select name="competicion2"><option value = 207>Fase Final Juvenil</option></select>`;

    expect(parseCompetitionList(html)).toEqual([
      { id: 1, name: 'Liga A', tipoCom: 1 },
      { id: 207, name: 'Fase Final Juvenil', tipoCom: 2 },
    ]);
  });

  test('returns an empty list for a page without the form', () => {
    expect(parseCompetitionList('<html><body>nada</body></html>')).toEqual([]);
  });
});

describe('parseCalendar', () => {
  test('parses a match row with number, teams, date, time and venue', () => {
    const matches = parseCalendar(cal158);

    expect(matches[0]).toEqual({
      round: 'Jornada 1',
      number: 1,
      homeTeam: 'ADV Miguelturra',
      awayTeam: 'CV Iniesta',
      date: '21-11-2026',
      time: '16:30',
      venue: 'Pabellón Mpal. Ernesto Arévalo',
    });
  });

  test('groups matches under the caption of their table, in page order', () => {
    const rounds = [...new Set(parseCalendar(cal167).map(m => m.round))];

    expect(rounds).toEqual(Array.from({ length: 10 }, (_, i) => `Jornada ${i + 1}`));
  });

  test('keeps accents from the UTF-8 source intact', () => {
    expect(parseCalendar(cal158).some(m => m.venue.includes('Pabellón'))).toBe(true);
  });

  test('splits only on the first " - " so hyphenated team names survive', () => {
    const html = `<table class="competiciones"><caption>Jornada 1</caption>
      <tr><td>1</td><td>CV Foo - Bar - CV Baz</td><td>01-01-2027</td><td>10:00</td><td>Pab</td></tr></table>`;

    const [m] = parseCalendar(html);

    expect(m.homeTeam).toBe('CV Foo');
    expect(m.awayTeam).toBe('Bar - CV Baz');
  });

  test('ignores header rows, spacer rows and rows whose first cell is not a match number', () => {
    const html = `<table class="competiciones"><caption>Jornada 1</caption>
      <thead><tr><th></th><th>Equipos</th><th>Fecha</th><th>Hora</th><th>Cancha</th></tr></thead>
      <tr><td>1</td><td>A - B</td><td>01-01-2027</td><td>10:00</td><td>Pab</td></tr>
      <tr class="borde-none"><td colspan="5"></td></tr>
      <tr><td>Descansa</td><td>C</td><td></td><td></td><td></td></tr></table>`;

    expect(parseCalendar(html)).toHaveLength(1);
  });

  test('drops a repeated (round, number) pair', () => {
    const row = '<tr><td>1</td><td>A - B</td><td>01-01-2027</td><td>10:00</td><td>Pab</td></tr>';
    const html = `<table class="competiciones"><caption>Jornada 1</caption>${row}${row}</table>`;

    expect(parseCalendar(html)).toHaveLength(1);
  });

  test('advances the round at each sub-header of a cumulative table', () => {
    // Final phases list every round in one table, separated by all-<th> rows. The first all-<th>
    // row is just the column header, so the round only advances from the second one on.
    const html = `<table class="competiciones"><caption>Jornada 5</caption>
      <tr><th>#</th><th>Equipos</th><th>Fecha</th><th>Hora</th><th>Cancha</th></tr>
      <tr><td>1</td><td>A - B</td><td>01-01-2027</td><td>10:00</td><td>Pab</td></tr>
      <tr><th>#</th><th>Equipos</th><th>Fecha</th><th>Hora</th><th>Cancha</th></tr>
      <tr><td>1</td><td>C - D</td><td>08-01-2027</td><td>10:00</td><td>Pab</td></tr>
      <tr><th>#</th><th>Equipos</th><th>Fecha</th><th>Hora</th><th>Cancha</th></tr>
      <tr><td>1</td><td>E - F</td><td>15-01-2027</td><td>10:00</td><td>Pab</td></tr></table>`;

    expect(parseCalendar(html).map(m => [m.round, m.homeTeam])).toEqual([
      ['Jornada 5', 'A'],
      ['Jornada 6', 'C'],
      ['Jornada 7', 'E'],
    ]);
  });

  test('suffixes the offset when the caption is not a numbered jornada', () => {
    const html = `<table class="competiciones"><caption>Semifinales</caption>
      <tr><th>#</th></tr>
      <tr><td>1</td><td>A - B</td><td>01-01-2027</td><td>10:00</td><td>Pab</td></tr>
      <tr><th>#</th></tr>
      <tr><td>1</td><td>C - D</td><td>08-01-2027</td><td>10:00</td><td>Pab</td></tr></table>`;

    expect(parseCalendar(html).map(m => m.round)).toEqual(['Semifinales', 'Semifinales (1)']);
  });
});

describe('parseGroupResults — standings', () => {
  test('reads the 13-column layout, summing the 3/2-point wins and 1/0-point losses into totals', () => {
    const { standings } = parseGroupResults(res196);

    expect(standings[1]).toEqual({
      team: 'CVF Cuenca',
      stats: {
        ranking: 2, competitionPoints: 9, matchesPlayed: 4,
        totalMatchesWon: 3, won3Points: 2, won2Points: 1,
        totalMatchesLost: 1, lost1Point: 1, lost0Points: 0,
        totalPointsScored: 408, totalPointsReceived: 361,
      },
    });
  });

  test('returns one entry per table row, in table order', () => {
    const { standings } = parseGroupResults(res158);

    expect(standings).toHaveLength(4);
    expect(standings[0].team).toBe('CV Albacete');
    expect(standings[0].stats.ranking).toBe(1);
  });

  test('reads the 11-column layout, which only has total wins and losses', () => {
    const { standings } = parseGroupResults(res167);

    expect(standings[0]).toEqual({
      team: 'Salesianos Guadalajara',
      stats: {
        ranking: 1, competitionPoints: 4, matchesPlayed: 2,
        totalMatchesWon: 2, won3Points: 0, won2Points: 0,
        totalMatchesLost: 0, lost1Point: 0, lost0Points: 0,
        totalPointsScored: 150, totalPointsReceived: 58,
      },
    });
  });

  test('reads the 15-column layout using the corrected (decimal) set and point columns', () => {
    const cells = ['1', 'Eq', '3', '2', '1', '0', '7', '7.0', '4', '4.0', '200', '201.5', '180', '179.9', '5'];
    const html = `<table class="clasificacion"><tr>${cells.map(c => `<td>${c}</td>`).join('')}</tr></table>`;

    const { standings } = parseGroupResults(html);

    expect(standings[0].stats).toMatchObject({
      competitionPoints: 5, matchesPlayed: 3, totalMatchesWon: 2, totalMatchesLost: 1,
      totalPointsScored: 201, totalPointsReceived: 179,
    });
  });

  test('skips header rows and rows with an unknown column count', () => {
    const html = `<table class="clasificacion"><tr><th>J</th><th>G</th></tr><tr><td>1</td><td>x</td></tr></table>`;

    expect(parseGroupResults(html).standings).toEqual([]);
  });

  test('returns no standings when the page has no table', () => {
    expect(parseGroupResults('<html></html>').standings).toEqual([]);
  });
});

describe('parseGroupResults — results', () => {
  test('parses a played match with its set scores', () => {
    const { results } = parseGroupResults(res158);

    expect(results[0]).toEqual({
      round: 'Jornada 1',
      number: 1,
      homeTeam: 'ADV Miguelturra',
      awayTeam: 'CV Iniesta',
      homeSets: 3,
      awaySets: 0,
      sets: [{ home: 25, away: 15 }, { home: 25, away: 18 }, { home: 25, away: 20 }],
    });
  });

  test('omits unplayed matches, which the site lists as "0-0" with no set scores', () => {
    const { results } = parseGroupResults(res158);

    expect(results).toHaveLength(4);
    expect(results.every(r => r.sets.length > 0)).toBe(true);
  });

  test('handles a five-set match', () => {
    const html = `<table class="competiciones"><caption>Jornada 2</caption>
      <tr><td>3</td><td>A - B</td><td class="centrado">3-2</td><td>
25-20/20-25/25-22/18-25/15-13</td></tr></table>`;

    const [r] = parseGroupResults(html).results;

    expect([r.homeSets, r.awaySets, r.sets.length]).toEqual([3, 2, 5]);
    expect(r.sets[4]).toEqual({ home: 15, away: 13 });
  });

  test('skips the spacer row that closes every table', () => {
    const html = `<table class="competiciones"><caption>Jornada 1</caption>
      <tr><td>1</td><td>A - B</td><td>3-0</td><td>25-1/25-1/25-1</td></tr>
      <tr class="borde-none"><td colspan="4"></td></tr></table>`;

    expect(parseGroupResults(html).results).toHaveLength(1);
  });
});

describe('parseFinalMatches', () => {
  const finalRow = (cells: string[]) => `<tr>${cells.map(c => `<td>${c}</td>`).join('')}</tr>`;
  const finalTable = (rows: string[], caption = 'FINAL') =>
    `<table class="cm-static"><caption>${caption}</caption>
      <tr><th>Nº</th><th>Fecha y hora</th><th>Equipos / Cancha</th><th>Res.</th><th>Tanteo</th></tr>${rows.join('')}</table>`;

  test('parses a played match: teams, venue, date, time and result in one row', () => {
    const [first] = parseFinalMatches(final207);

    expect(first).toEqual({
      round: 'OCTAVOS DE FINAL - Puestos 1º al 16º (IDA)',
      number: 1,
      homeTeam: 'CV La Roda 1',
      awayTeam: 'Salesianos Gu',
      date: '22-02-2026',
      time: '12:30',
      venue: 'Pabellón Antonio Mosalve Marchante',
      finished: true,
      homeSets: 0,
      awaySets: 3,
    });
  });

  test('reads every round table in page order, one round per caption', () => {
    const matches = parseFinalMatches(final207);

    expect(matches).toHaveLength(28);
    expect([...new Set(matches.map(m => m.round))]).toEqual([
      'OCTAVOS DE FINAL - Puestos 1º al 16º (IDA)',
      'OCTAVOS DE FINAL - Puestos 1º al 16º (VUELTA)',
      'CUARTOS DE FINAL - Puestos 1º al 8º (IDA)',
      'CUARTOS DE FINAL - Puestos 1º al 8º (VUELTA)',
      'SEMIFINALES Y FINAL - Puestos 1º al 4º',
    ]);
  });

  test('reads a five-set result', () => {
    const match = parseFinalMatches(final207).find(m => m.number === 6)!;

    expect([match.homeSets, match.awaySets]).toEqual([2, 3]);
  });

  test('marks a match with no set scores as not finished, whatever its "Res." says', () => {
    const html = finalTable([finalRow(['5', '07-03-2027 18:00', 'A - B<br>Pab', '0-0', ''])]);

    const [m] = parseFinalMatches(html);

    expect(m).toMatchObject({ finished: false, homeSets: 0, awaySets: 0, venue: 'Pab' });
  });

  test('leaves the venue empty when the teams cell has none', () => {
    const html = finalTable([finalRow(['1', '07-03-2027 18:00', 'A - B', '', ''])]);

    expect(parseFinalMatches(html)[0].venue).toBe('');
  });

  test('leaves the time empty when the date cell has none', () => {
    const html = finalTable([finalRow(['1', '07-03-2027', 'A - B<br>Pab', '', ''])]);

    expect(parseFinalMatches(html)[0]).toMatchObject({ date: '07-03-2027', time: '' });
  });

  test('keeps a match whose opponent is not decided yet', () => {
    const html = finalTable([finalRow(['9', '', 'Ganador 5 - Ganador 6<br>Pab', '', ''])]);

    expect(parseFinalMatches(html)[0]).toMatchObject({ homeTeam: 'Ganador 5', awayTeam: 'Ganador 6' });
  });

  test('skips the header row and rows whose first cell is not a number', () => {
    const html = finalTable([finalRow(['x', '', 'A - B', '', ''])]);

    expect(parseFinalMatches(html)).toEqual([]);
  });

  test('returns [] for a round-robin final, which the site serves in the group-phase format', () => {
    expect(parseFinalMatches(final199)).toEqual([]);
  });
});
