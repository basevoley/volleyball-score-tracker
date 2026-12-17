import type { TeamCompetitionStats } from '../../types';
import type { FvcmCalendarEntry, FvcmCompetition, FvcmMatch, FvcmResult, FvcmSetScore, FvcmStanding, FvcmTipoCom } from './types';

// fvcm.es has no API: every piece of data is an HTML page. These parsers turn those pages into
// typed values and know nothing about fetching, caching or React.

function parseHtml(html: string): Document {
  return new DOMParser().parseFromString(html, 'text/html');
}

const text = (el: Element | undefined): string => el?.textContent?.trim() ?? '';

// Team names can themselves contain " - ", so only the first separator splits home from away.
function splitTeams(value: string): [string, string] {
  const index = value.indexOf(' - ');
  if (index === -1) return [value.trim(), ''];
  return [value.slice(0, index).trim(), value.slice(index + 3).trim()];
}

// ── Competition list (competiciones.php) ──────────────────────────────────────

const COMPETITION_SELECTS: Array<{ name: string; tipoCom: FvcmTipoCom }> = [
  { name: 'competicion', tipoCom: 1 },
  { name: 'competicion2', tipoCom: 2 },
];

export function parseCompetitionList(html: string): FvcmCompetition[] {
  const doc = parseHtml(html);
  const competitions: FvcmCompetition[] = [];
  for (const { name, tipoCom } of COMPETITION_SELECTS) {
    for (const option of doc.querySelectorAll(`select[name="${name}"] option[value]`)) {
      const id = Number(option.getAttribute('value'));
      if (Number.isInteger(id)) competitions.push({ id, name: text(option), tipoCom });
    }
  }
  return competitions;
}

// ── Calendar ('c') ────────────────────────────────────────────────────────────

// "Jornada 5" + 1 → "Jornada 6"; any other caption gets an "(n)" suffix.
function advanceRound(baseRound: string, offset: number): string {
  const match = baseRound.match(/^(Jornada\s*)(\d+)(.*)$/);
  if (match) return `${match[1]}${Number(match[2]) + offset}${match[3]}`;
  return `${baseRound} (${offset})`;
}

export function parseCalendar(html: string): FvcmCalendarEntry[] {
  const doc = parseHtml(html);
  const seen = new Set<string>();
  const matches: FvcmCalendarEntry[] = [];

  for (const table of doc.querySelectorAll('table.competiciones')) {
    const baseRound = text(table.querySelector('caption') ?? undefined) || 'Unknown';
    let round = baseRound;
    let subHeaders = 0;

    for (const row of table.querySelectorAll('tr')) {
      const cells = Array.from(row.querySelectorAll('td'));
      // An all-<th> row separates the rounds of a cumulative table. The first one is just the
      // column header, so the round only advances from the second one on.
      if (cells.length === 0 && row.querySelector('th')) {
        if (subHeaders > 0) round = advanceRound(baseRound, subHeaders);
        subHeaders += 1;
        continue;
      }
      if (cells.length < 5) continue;

      const numberText = text(cells[0]);
      if (!/^\d+$/.test(numberText)) continue;
      const number = Number(numberText);

      const key = `${round}#${number}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const [homeTeam, awayTeam] = splitTeams(text(cells[1]));
      matches.push({
        round,
        number,
        homeTeam,
        awayTeam,
        date: text(cells[2]),
        time: text(cells[3]),
        venue: text(cells[4]),
      });
    }
  }
  return matches;
}

// ── Results ('r') of a group phase: standings + played matches ────────────────

// The "corrected" columns of the interprovincial layout hold decimals ("201.5"); the overlay
// shows whole numbers, so they are truncated.
const toInt = (el: Element): number => Math.trunc(Number(text(el)));

interface StandingColumns {
  played: number; won: number; won3: number; won2: number; lost: number; lost1: number; lost0: number;
  scored: number; received: number; points: number;
}

// The site serves three standings layouts, told apart by column count:
//   13: pos, team, J, G3, G2, P1, P0, N, S+, S-, T+, T-, P
//   11: pos, team, J, G,  P,  N,  S+, S-, T+, T-, P            (only total wins / losses)
//   15: pos, team, J, G,  P,  N,  S+, S+corr, S-, S-corr, T+, T+corr, T-, T-corr, P
// Layouts with no 3/2/1/0-point split report that split as 0 rather than guess it.
function columnsFor(cells: Element[]): StandingColumns | null {
  const n = (index: number) => toInt(cells[index]);
  switch (cells.length) {
    case 13:
      return {
        played: n(2), won3: n(3), won2: n(4), won: n(3) + n(4),
        lost1: n(5), lost0: n(6), lost: n(5) + n(6),
        scored: n(10), received: n(11), points: n(12),
      };
    case 11:
      return { played: n(2), won: n(3), won3: 0, won2: 0, lost: n(4), lost1: 0, lost0: 0, scored: n(8), received: n(9), points: n(10) };
    case 15:
      return { played: n(2), won: n(3), won3: 0, won2: 0, lost: n(4), lost1: 0, lost0: 0, scored: n(11), received: n(13), points: n(14) };
    default:
      return null;
  }
}

function parseStandings(doc: Document): FvcmStanding[] {
  const standings: FvcmStanding[] = [];
  for (const row of doc.querySelectorAll('table.clasificacion tr')) {
    const cells = Array.from(row.querySelectorAll('td'));
    const columns = columnsFor(cells);
    const ranking = cells.length ? toInt(cells[0]) : NaN;
    if (!columns || Number.isNaN(ranking)) continue;

    const stats: TeamCompetitionStats = {
      ranking,
      competitionPoints: columns.points,
      matchesPlayed: columns.played,
      totalMatchesWon: columns.won,
      won3Points: columns.won3,
      won2Points: columns.won2,
      totalMatchesLost: columns.lost,
      lost1Point: columns.lost1,
      lost0Points: columns.lost0,
      totalPointsScored: columns.scored,
      totalPointsReceived: columns.received,
    };
    standings.push({ team: text(cells[1]), stats });
  }
  return standings;
}

// "25-15/25-18/25-20" → [{home:25,away:15}, ...]. Whitespace (incl. the newline the site puts
// before the first set) is ignored.
function parseSets(tanteo: string): FvcmSetScore[] {
  return tanteo
    .split('/')
    .map(set => set.trim().split('-'))
    .filter(parts => parts.length === 2)
    .map(([home, away]) => ({ home: Number(home), away: Number(away) }));
}

// The site lists unplayed matches as "0-0" with an empty set column, so a match only counts
// as a result once it has set scores. Unplayed matches come from the calendar instead.
function parseResults(doc: Document): FvcmResult[] {
  const results: FvcmResult[] = [];
  for (const table of doc.querySelectorAll('table.competiciones')) {
    const round = text(table.querySelector('caption') ?? undefined) || 'Unknown';
    for (const row of table.querySelectorAll('tr')) {
      if (row.classList.contains('borde-none')) continue;
      const cells = Array.from(row.querySelectorAll('td'));
      if (cells.length < 4) continue;

      const sets = parseSets(text(cells[3]));
      const [homeSets, awaySets] = text(cells[2]).split('-').map(Number);
      if (sets.length === 0 || Number.isNaN(homeSets) || Number.isNaN(awaySets)) continue;

      const [homeTeam, awayTeam] = splitTeams(text(cells[1]));
      results.push({ round, number: Number(text(cells[0])), homeTeam, awayTeam, homeSets, awaySets, sets });
    }
  }
  return results;
}

export function parseGroupResults(html: string): { standings: FvcmStanding[]; results: FvcmResult[] } {
  const doc = parseHtml(html);
  return { standings: parseStandings(doc), results: parseResults(doc) };
}

// ── Elimination final phase ───────────────────────────────────────────────────

// "A - B<br>Pabellón X" → ["A - B", "Pabellón X"]. The venue is optional.
function splitTeamsAndVenue(cell: Element): [string, string] {
  const clone = cell.cloneNode(true) as Element;
  clone.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
  const [teams, ...venue] = (clone.textContent ?? '').split('\n');
  return [teams.trim(), venue.join(' ').trim()];
}

// Unlike a group phase, an elimination phase serves calendar and results in the same
// `table.cm-static` rows (number | "dd-mm-yyyy HH:mm" | "A - B<br>venue" | result | sets), so
// this returns complete matches. A round-robin final uses the group-phase format instead and
// has no such tables: it yields [] here and the caller falls back to the group parsers.
export function parseFinalMatches(html: string): FvcmMatch[] {
  const doc = parseHtml(html);
  const matches: FvcmMatch[] = [];

  for (const table of doc.querySelectorAll('table.cm-static')) {
    const round = text(table.querySelector('caption') ?? undefined) || 'Unknown';
    for (const row of table.querySelectorAll('tr')) {
      const cells = Array.from(row.querySelectorAll('td'));
      if (cells.length < 5 || !/^\d+$/.test(text(cells[0]))) continue;

      const [date = '', time = ''] = text(cells[1]).split(/\s+/);
      const [teams, venue] = splitTeamsAndVenue(cells[2]);
      const [homeTeam, awayTeam] = splitTeams(teams);
      const finished = parseSets(text(cells[4])).length > 0;
      const [homeSets, awaySets] = finished ? text(cells[3]).split('-').map(Number) : [0, 0];

      matches.push({
        round,
        number: Number(text(cells[0])),
        homeTeam,
        awayTeam,
        date,
        time,
        venue,
        finished,
        homeSets: homeSets || 0,
        awaySets: awaySets || 0,
      });
    }
  }
  return matches;
}
