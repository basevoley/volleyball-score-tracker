import { SOCKET_SERVER_URL } from '../../config';
import { currentRound, indexStandings, mergeMatches } from './assemble';
import { parseCalendar, parseCompetitionList, parseFinalMatches, parseGroupResults } from './parsers';
import type { FvcmCompetition, FvcmCompetitionData, FvcmMatch, FvcmStanding } from './types';

// fvcm.es only answers form POSTs and sends no CORS headers, so every page goes through the
// socket server's /proxy/fvcm routes (same idea as /proxy/esvoley). The proxy forwards the
// bytes untouched; fetch's text() decodes them as UTF-8, which is what the site really serves
// despite the ISO-8859-1 <meta> in its HTML.

// Same convention as the other importers: cached for an hour, with a force flag so the
// selector's refresh button has something real to bypass.
const CACHE_TTL_MS = 60 * 60 * 1000;

type Cached<T> = { data: T; fetchedAt: number };

const isFresh = (entry: Cached<unknown> | undefined | null, forceRefresh: boolean): boolean =>
  !forceRefresh && entry != null && Date.now() - entry.fetchedAt < CACHE_TTL_MS;

async function fetchPage(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`FVCM no disponible (error ${response.status})`);
  return response.text();
}

const competitionUrl = (competition: FvcmCompetition, mostrar: 'c' | 'r') =>
  `${SOCKET_SERVER_URL}/proxy/fvcm/competicion?id=${competition.id}&tipoCom=${competition.tipoCom}&mostrar=${mostrar}`;

let competitionsCache: Cached<FvcmCompetition[]> | null = null;

export async function fetchCompetitions(forceRefresh = false): Promise<FvcmCompetition[]> {
  if (isFresh(competitionsCache, forceRefresh)) return competitionsCache!.data;
  const html = await fetchPage(`${SOCKET_SERVER_URL}/proxy/fvcm/competiciones`);
  const data = parseCompetitionList(html);
  competitionsCache = { data, fetchedAt: Date.now() };
  return data;
}

const dataCache = new Map<string, Cached<FvcmCompetitionData>>();

function buildData(
  competition: FvcmCompetition,
  calendarHtml: string,
  resultsHtml: string,
): FvcmCompetitionData {
  // An elimination phase serves everything in `cm-static` tables; a round-robin final (and every
  // group phase) uses the group format, so it is also the fallback when there are none.
  const finals = competition.tipoCom === 2 ? parseFinalMatches(resultsHtml) : [];
  let matches: FvcmMatch[];
  let standings: FvcmStanding[] = [];
  if (finals.length > 0) {
    matches = finals;
  } else {
    const group = parseGroupResults(resultsHtml);
    matches = mergeMatches(parseCalendar(calendarHtml), group.results);
    standings = group.standings;
  }
  return { competition, matches, standings: indexStandings(standings), currentRound: currentRound(matches, standings) };
}

export async function fetchCompetitionData(competition: FvcmCompetition, forceRefresh = false): Promise<FvcmCompetitionData> {
  const key = `${competition.tipoCom}:${competition.id}`;
  const cached = dataCache.get(key);
  if (cached && isFresh(cached, forceRefresh)) return cached.data;

  const [calendarHtml, resultsHtml] = await Promise.all([
    fetchPage(competitionUrl(competition, 'c')),
    fetchPage(competitionUrl(competition, 'r')),
  ]);
  const data = buildData(competition, calendarHtml, resultsHtml);
  dataCache.set(key, { data, fetchedAt: Date.now() });
  return data;
}
