import type { FvcmCalendarEntry, FvcmMatch, FvcmResult, FvcmStanding } from './types';

// Pure assembly of parsed FVCM pages into what the selector shows. No DOM, no fetching.

const keyOf = (round: string, number: number) => `${round}#${number}`;

/**
 * Joins a group phase's calendar ('c' page: date, time, venue) with its results ('r' page:
 * scores), matched by round + match number. Calendar order is kept so rounds appear in the
 * order the site lists them. Calendar entries without a result are unfinished; a result the
 * calendar doesn't list is kept, just without date, time or venue.
 */
export function mergeMatches(calendar: FvcmCalendarEntry[], results: FvcmResult[]): FvcmMatch[] {
  const resultByKey = new Map(results.map(r => [keyOf(r.round, r.number), r]));
  const calendarKeys = new Set(calendar.map(c => keyOf(c.round, c.number)));

  const fromCalendar = calendar.map((entry): FvcmMatch => {
    const result = resultByKey.get(keyOf(entry.round, entry.number));
    return {
      ...entry,
      finished: result !== undefined,
      homeSets: result?.homeSets ?? 0,
      awaySets: result?.awaySets ?? 0,
    };
  });

  const resultOnly = results
    .filter(r => !calendarKeys.has(keyOf(r.round, r.number)))
    .map((r): FvcmMatch => ({
      round: r.round, number: r.number, homeTeam: r.homeTeam, awayTeam: r.awayTeam,
      date: '', time: '', venue: '', finished: true, homeSets: r.homeSets, awaySets: r.awaySets,
    }));

  return [...fromCalendar, ...resultOnly];
}

// No standings (elimination finals): the round after the last one with any finished match, or
// that same round while it is still partly unplayed.
function roundAfterLastPlayed(matches: FvcmMatch[], rounds: string[]): string {
  const lastPlayed = rounds.reduce(
    (last, round, index) => (matches.some(m => m.round === round && m.finished) ? index : last),
    -1,
  );
  if (lastPlayed === -1) return rounds[0];

  const inProgress = matches.some(m => m.round === rounds[lastPlayed] && !m.finished);
  if (inProgress) return rounds[lastPlayed];
  return rounds[Math.min(lastPlayed + 1, rounds.length - 1)];
}

/**
 * The round to open on. FVCM publishes no "current round", and the federation reschedules
 * matches freely, so the played matches alone mislead: one game played ahead of schedule in
 * round 14 would drag the selector there while rounds 9–13 haven't started.
 *
 * With standings it uses how many games a typical team (the upper median) has played: its next
 * game is in the round after that. A single team with a postponed game, or a single match played
 * early, can't move the median. Without standings (elimination finals) it falls back to the
 * played matches.
 */
export function currentRound(matches: FvcmMatch[], standings: FvcmStanding[] = []): string {
  const rounds = [...new Set(matches.map(m => m.round))];
  if (rounds.length === 0) return '';
  if (standings.length === 0) return roundAfterLastPlayed(matches, rounds);

  const played = standings.map(s => s.stats.matchesPlayed).sort((a, b) => a - b);
  const typical = played[Math.floor(played.length / 2)];
  return rounds[Math.min(typical, rounds.length - 1)];
}

// Same key convention as LigaGroupData.standings so selectors can look teams up the same way.
export function indexStandings(standings: FvcmStanding[]): Record<string, FvcmStanding> {
  return Object.fromEntries(standings.map(s => [s.team.trim().toLowerCase(), s]));
}
