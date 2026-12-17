import { describe, test, expect } from 'vitest';
import { mergeMatches, currentRound, indexStandings } from '../assemble';
import { parseCalendar, parseGroupResults } from '../parsers';
import type { FvcmCalendarEntry, FvcmMatch, FvcmResult, FvcmStanding } from '../types';
import cal158 from './fixtures/comp_158_c.html?raw';
import res158 from './fixtures/comp_158_r.html?raw';

const entry = (round: string, number: number, over: Partial<FvcmCalendarEntry> = {}): FvcmCalendarEntry => ({
  round, number, homeTeam: `H${number}`, awayTeam: `A${number}`, date: '01-01-2027', time: '10:00', venue: 'Pab', ...over,
});

const result = (round: string, number: number, over: Partial<FvcmResult> = {}): FvcmResult => ({
  round, number, homeTeam: `H${number}`, awayTeam: `A${number}`, homeSets: 3, awaySets: 1,
  sets: [{ home: 25, away: 20 }], ...over,
});

const ZERO_STATS = {
  ranking: 0, competitionPoints: 0, matchesPlayed: 0, totalMatchesWon: 0, won3Points: 0, won2Points: 0,
  totalMatchesLost: 0, lost1Point: 0, lost0Points: 0, totalPointsScored: 0, totalPointsReceived: 0,
};

const match = (round: string, finished: boolean): FvcmMatch => ({
  round, number: 1, homeTeam: 'H', awayTeam: 'A', date: '', time: '', venue: '', finished, homeSets: 0, awaySets: 0,
});

describe('mergeMatches', () => {
  test('overlays a result onto its calendar entry, matched by round and number', () => {
    const merged = mergeMatches([entry('Jornada 1', 1)], [result('Jornada 1', 1)]);

    expect(merged).toEqual([{
      round: 'Jornada 1', number: 1, homeTeam: 'H1', awayTeam: 'A1',
      date: '01-01-2027', time: '10:00', venue: 'Pab', finished: true, homeSets: 3, awaySets: 1,
    }]);
  });

  test('keeps calendar entries without a result as unfinished with a 0-0 score', () => {
    const [m] = mergeMatches([entry('Jornada 1', 1)], []);

    expect(m).toMatchObject({ finished: false, homeSets: 0, awaySets: 0, date: '01-01-2027' });
  });

  test('does not mix up the same match number in different rounds', () => {
    const merged = mergeMatches(
      [entry('Jornada 1', 1), entry('Jornada 2', 1)],
      [result('Jornada 2', 1, { homeSets: 0, awaySets: 3 })],
    );

    expect(merged.map(m => [m.round, m.finished])).toEqual([['Jornada 1', false], ['Jornada 2', true]]);
  });

  test('keeps calendar order, so rounds stay in the order the site lists them', () => {
    const merged = mergeMatches(
      [entry('Jornada 1', 1), entry('Jornada 1', 2), entry('Jornada 2', 1)],
      [result('Jornada 2', 1), result('Jornada 1', 2)],
    );

    expect(merged.map(m => `${m.round}#${m.number}`)).toEqual(['Jornada 1#1', 'Jornada 1#2', 'Jornada 2#1']);
  });

  test('keeps a result the calendar does not list, with no date, time or venue', () => {
    const merged = mergeMatches([entry('Jornada 1', 1)], [result('Jornada 1', 1), result('Jornada 1', 2)]);

    expect(merged[1]).toMatchObject({ number: 2, finished: true, date: '', time: '', venue: '' });
  });

  test('prefers the teams of the calendar when both sides list the match', () => {
    const [m] = mergeMatches(
      [entry('Jornada 1', 1, { homeTeam: 'Calendario' })],
      [result('Jornada 1', 1, { homeTeam: 'Resultado' })],
    );

    expect(m.homeTeam).toBe('Calendario');
  });

  test('merges the real FVCM pages: 24 matches, only the 4 with set scores finished', () => {
    const merged = mergeMatches(parseCalendar(cal158), parseGroupResults(res158).results);

    expect(merged).toHaveLength(24);
    expect(merged.filter(m => m.finished)).toHaveLength(4);
    expect(merged.find(m => m.round === 'Jornada 1' && m.number === 1)).toMatchObject({
      homeTeam: 'ADV Miguelturra', date: '21-11-2026', finished: true, homeSets: 3, awaySets: 0,
    });
  });
});

describe('currentRound', () => {
  test('is the first round when nothing has been played', () => {
    expect(currentRound([match('J1', false), match('J2', false)])).toBe('J1');
  });

  test('is the round after the last fully played one', () => {
    expect(currentRound([match('J1', true), match('J2', true), match('J3', false)])).toBe('J3');
  });

  test('stays on a round that is only partly played', () => {
    expect(currentRound([match('J1', true), match('J2', true), match('J2', false), match('J3', false)])).toBe('J2');
  });

  test('is the last round once everything is played', () => {
    expect(currentRound([match('J1', true), match('J2', true)])).toBe('J2');
  });

  test('ignores a postponed match left behind in an earlier round', () => {
    const matches = [match('J1', true), match('J1', false), match('J2', true), match('J3', true), match('J4', false)];

    expect(currentRound(matches)).toBe('J4');
  });

  test('follows the order rounds first appear in, not alphabetical order', () => {
    const matches = [match('Jornada 2', true), match('Jornada 10', false)];

    expect(currentRound(matches)).toBe('Jornada 10');
  });

  test('is empty when there are no matches', () => {
    expect(currentRound([])).toBe('');
  });
});

describe('currentRound — with standings', () => {
  const played = (...counts: number[]): FvcmStanding[] =>
    counts.map((matchesPlayed, i) => ({ team: `T${i}`, stats: { ...ZERO_STATS, matchesPlayed } }));
  const rounds = (n: number, finishedRounds: number[] = []) =>
    Array.from({ length: n }, (_, i) => match(`J${i + 1}`, finishedRounds.includes(i + 1)));

  test('is the round after the number of games a typical team has played', () => {
    expect(currentRound(rounds(6), played(2, 2, 2, 3))).toBe('J3');
  });

  test('is not dragged to a late round by one match that was played ahead of schedule', () => {
    // J6 was played early; every team has otherwise only played J1.
    expect(currentRound(rounds(6, [1, 6]), played(1, 1, 1, 1))).toBe('J2');
  });

  test('is not pinned back by a single team with a postponed game', () => {
    expect(currentRound(rounds(6), played(0, 2, 2, 2))).toBe('J3');
  });

  test('uses the upper median when teams are split evenly', () => {
    expect(currentRound(rounds(6), played(2, 2, 3, 3))).toBe('J4');
  });

  test('is the first round when nobody has played yet', () => {
    expect(currentRound(rounds(6), played(0, 0, 0, 0))).toBe('J1');
  });

  test('is the last round once every team has played every round', () => {
    expect(currentRound(rounds(3, [1, 2, 3]), played(3, 3, 3, 3))).toBe('J3');
  });

  test('falls back to the played matches when there are no standings (elimination finals)', () => {
    expect(currentRound([match('J1', true), match('J2', false)], [])).toBe('J2');
  });

  test('is empty when there are no matches, whatever the standings say', () => {
    expect(currentRound([], played(2, 2))).toBe('');
  });
});

describe('indexStandings', () => {
  const standing = (team: string): FvcmStanding => ({ team, stats: {} as FvcmStanding['stats'] });

  test('keys standings by lower-cased, trimmed team name, leaving the standing itself untouched', () => {
    const albacete = standing('  CV Albacete ');
    const index = indexStandings([albacete, standing('ADV Miguelturra')]);

    expect(Object.keys(index)).toEqual(['cv albacete', 'adv miguelturra']);
    expect(index['cv albacete']).toBe(albacete);
  });

  test('is empty for no standings', () => {
    expect(indexStandings([])).toEqual({});
  });
});
