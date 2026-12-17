import { describe, test, expect, vi, beforeEach } from 'vitest';
import type { FvcmCompetition } from '../types';
import competitionsHtml from './fixtures/competiciones.html?raw';
import cal158 from './fixtures/comp_158_c.html?raw';
import res158 from './fixtures/comp_158_r.html?raw';
import cal199 from './fixtures/comp_199_c.html?raw';
import res199 from './fixtures/comp_199_r.html?raw';
import final207 from './fixtures/comp_207_r.html?raw';

function htmlResponse(body: string, init: { ok?: boolean; status?: number } = {}) {
  return Promise.resolve({ ok: init.ok ?? true, status: init.status ?? 200, text: () => Promise.resolve(body) } as Response);
}

// Serves each proxy URL its page, keyed by "<id>:<c|r>" or "list". Unknown URLs fail the test.
function stubFvcm(pages: Record<string, string>) {
  const fetchMock = vi.fn((url: string) => {
    const u = new URL(url);
    if (u.pathname === '/proxy/fvcm/competiciones') return htmlResponse(pages.list);
    if (u.pathname === '/proxy/fvcm/competicion') {
      const page = pages[`${u.searchParams.get('id')}:${u.searchParams.get('mostrar')}`];
      if (page !== undefined) return htmlResponse(page);
    }
    throw new Error(`Unexpected fetch: ${url}`);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const group = (id: number): FvcmCompetition => ({ id, name: `Liga ${id}`, tipoCom: 1 });
const final = (id: number): FvcmCompetition => ({ id, name: `Final ${id}`, tipoCom: 2 });

beforeEach(() => {
  vi.restoreAllMocks();
  vi.resetModules();
});

// The client keeps module-level caches, so each test imports a fresh copy.
async function freshClient() {
  return import('../fvcmClient');
}

describe('fetchCompetitions', () => {
  test('reads the competition list through the proxy', async () => {
    const fetchMock = stubFvcm({ list: competitionsHtml });
    const { fetchCompetitions: fetchList } = await freshClient();

    const list = await fetchList();

    expect(list).toHaveLength(19);
    expect(list).toContainEqual({ id: 158, name: 'Liga Regional Júnior Femenina', tipoCom: 1 });
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/proxy\/fvcm\/competiciones$/);
  });

  test('serves the second call from cache, and refetches when forced', async () => {
    const fetchMock = stubFvcm({ list: competitionsHtml });
    const { fetchCompetitions: fetchList } = await freshClient();

    await fetchList();
    await fetchList();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await fetchList(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test('refetches once the cache is older than an hour', async () => {
    vi.useFakeTimers();
    try {
      const fetchMock = stubFvcm({ list: competitionsHtml });
      const { fetchCompetitions: fetchList } = await freshClient();

      await fetchList();
      vi.advanceTimersByTime(60 * 60 * 1000 + 1);
      await fetchList();

      expect(fetchMock).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  test('rejects with a readable message when the proxy answers with an error, and does not cache it', async () => {
    const failing = vi.fn(() => htmlResponse('boom', { ok: false, status: 502 }));
    vi.stubGlobal('fetch', failing);
    const { fetchCompetitions: fetchList } = await freshClient();

    await expect(fetchList()).rejects.toThrow(/FVCM.*502/);

    stubFvcm({ list: competitionsHtml });
    await expect(fetchList()).resolves.toHaveLength(19);
  });
});

describe('fetchCompetitionData — group phase', () => {
  const pages = { '158:c': cal158, '158:r': res158 };

  test('requests the calendar and the results of the competition through the proxy', async () => {
    const fetchMock = stubFvcm(pages);
    const { fetchCompetitionData: fetchData } = await freshClient();

    await fetchData(group(158));

    const urls = fetchMock.mock.calls.map(c => new URL(c[0] as string));
    expect(urls.map(u => `${u.searchParams.get('id')}/${u.searchParams.get('tipoCom')}/${u.searchParams.get('mostrar')}`).sort())
      .toEqual(['158/1/c', '158/1/r']);
  });

  test('merges calendar and results, indexes the standings and picks the current round', async () => {
    stubFvcm(pages);
    const { fetchCompetitionData: fetchData } = await freshClient();

    const data = await fetchData(group(158));

    expect(data.competition).toEqual(group(158));
    expect(data.matches).toHaveLength(24);
    expect(data.matches.filter(m => m.finished)).toHaveLength(4);
    expect(data.standings['cv albacete'].stats.ranking).toBe(1);
    expect(data.currentRound).toBe('Jornada 3');
  });

  test('is served from cache on the second call, per competition, and refetched when forced', async () => {
    const fetchMock = stubFvcm(pages);
    const { fetchCompetitionData: fetchData } = await freshClient();

    await fetchData(group(158));
    await fetchData(group(158));
    expect(fetchMock).toHaveBeenCalledTimes(2); // c + r once

    await fetchData(group(158), true);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  test('rejects when a page cannot be fetched, and does not cache the failure', async () => {
    vi.stubGlobal('fetch', vi.fn(() => htmlResponse('x', { ok: false, status: 500 })));
    const { fetchCompetitionData: fetchData } = await freshClient();

    await expect(fetchData(group(158))).rejects.toThrow(/FVCM/);

    stubFvcm(pages);
    await expect(fetchData(group(158))).resolves.toMatchObject({ currentRound: 'Jornada 3' });
  });
});

describe('fetchCompetitionData — current round', () => {
  // Three rounds of one match each. Only the last one has been played (ahead of schedule), and
  // the standings show every team with 1 game: a typical team's next game is in round 2.
  const calendar = `<table class="competiciones"><caption>Jornada 1</caption>
      <tr><td>1</td><td>A - B</td><td>01-01-2027</td><td>10:00</td><td>Pab</td></tr></table>
    <table class="competiciones"><caption>Jornada 2</caption>
      <tr><td>1</td><td>C - D</td><td>08-01-2027</td><td>10:00</td><td>Pab</td></tr></table>
    <table class="competiciones"><caption>Jornada 3</caption>
      <tr><td>1</td><td>A - C</td><td>15-01-2027</td><td>10:00</td><td>Pab</td></tr></table>`;
  const standingRow = (pos: number, team: string) =>
    `<tr>${[pos, team, 1, 1, 0, 0, 0, 0, 3, 0, 75, 40, 3].map(c => `<td>${c}</td>`).join('')}</tr>`;
  const results = `<table class="clasificacion">${[['A'], ['B'], ['C'], ['D']].map(([t], i) => standingRow(i + 1, t)).join('')}</table>
    <table class="competiciones"><caption>Jornada 3</caption>
      <tr><td>1</td><td>A - C</td><td class="centrado">3-0</td><td>25-10/25-10/25-10</td></tr></table>`;

  test('opens on the round after the games a typical team has played, not after a match played early', async () => {
    stubFvcm({ '900:c': calendar, '900:r': results });
    const { fetchCompetitionData: fetchData } = await freshClient();

    const data = await fetchData(group(900));

    expect(data.currentRound).toBe('Jornada 2');
  });
});

describe('fetchCompetitionData — final phase', () => {
  test('reads an elimination bracket from its single page, with no standings', async () => {
    stubFvcm({ '207:c': final207, '207:r': final207 });
    const { fetchCompetitionData: fetchData } = await freshClient();

    const data = await fetchData(final(207));

    expect(data.matches).toHaveLength(28);
    expect(data.standings).toEqual({});
    expect(data.currentRound).toBe('SEMIFINALES Y FINAL - Puestos 1º al 4º');
  });

  test('falls back to the group-phase format for a round-robin final', async () => {
    stubFvcm({ '199:c': cal199, '199:r': res199 });
    const { fetchCompetitionData: fetchData } = await freshClient();

    const data = await fetchData(final(199));

    expect(data.matches.length).toBeGreaterThan(0);
    expect(Object.keys(data.standings).length).toBeGreaterThan(0);
  });
});
