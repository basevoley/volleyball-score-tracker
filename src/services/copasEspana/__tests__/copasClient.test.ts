import { describe, test, expect, vi, beforeEach } from 'vitest';

vi.mock('../logos', () => ({ fetchCopaLogo: vi.fn(async (slug: string) => `logo-of-${slug}`) }));

import { fetchCopas, fetchDivisionData, COPA_AGRUPACIONES } from '../copasClient';
import { DIVISION_197 } from './fixtures';

const ok = (content: unknown) => Promise.resolve({ json: () => Promise.resolve({ content, Error: { Message: null, HasError: false } }) } as Response);
const failure = (message: string) => Promise.resolve({ json: () => Promise.resolve({ content: null, Error: { Message: message, HasError: true } }) } as Response);

function agrupacion(id: number, nombre: string) {
  return {
    id, nombre: `${nombre} `,
    competiciones: [
      { id: 10, nombre: 'Cadete Masculino', nombreCompeticion: 'COPA CADETE', divisiones: [{ competicionFinalId: 197, nombre: 'A' }] },
      { id: 11, nombre: 'Sin divisiones', nombreCompeticion: 'VACIA', divisiones: [] },
    ],
  };
}

// The client caches at module level, so every test uses a fresh module instance.
async function freshClient() {
  vi.resetModules();
  return import('../copasClient');
}

describe('fetchCopas', () => {
  beforeEach(() => { vi.restoreAllMocks(); });

  test('loads every hardcoded agrupación, attaches its logo and drops competitions without divisions', async () => {
    const fetchMock = vi.fn((url: string) => {
      const id = Number(new URL(url).searchParams.get('agrupacionId'));
      return ok(agrupacion(id, `Copa ${id}`));
    });
    vi.stubGlobal('fetch', fetchMock);
    const client = await freshClient();

    const copas = await client.fetchCopas();

    expect(copas.map(c => c.id).sort()).toEqual(COPA_AGRUPACIONES.map(a => a.id).sort());
    expect(copas[0].nombre).toBe(`Copa ${copas[0].id}`);
    expect(copas[0].competiciones.map(c => c.nombre)).toEqual(['Cadete Masculino']);
    expect(copas.find(c => c.id === 3)?.logo).toBe('logo-of-copa-de-espana-2026-almeria');
  });

  test('one failing copa does not hide the others', async () => {
    vi.stubGlobal('fetch', vi.fn((url: string) => {
      const id = Number(new URL(url).searchParams.get('agrupacionId'));
      return id === 1 ? failure('No existe la agrupación') : ok(agrupacion(id, `Copa ${id}`));
    }));
    const client = await freshClient();

    const copas = await client.fetchCopas();

    expect(copas.map(c => c.id).sort()).toEqual([2, 3]);
  });

  test('throws the API message when every copa fails', async () => {
    vi.stubGlobal('fetch', vi.fn(() => failure('Servicio no disponible')));
    const client = await freshClient();

    await expect(client.fetchCopas()).rejects.toThrow('Servicio no disponible');
  });

  test('serves from cache until forceRefresh', async () => {
    const fetchMock = vi.fn((url: string) => ok(agrupacion(Number(new URL(url).searchParams.get('agrupacionId')), 'C')));
    vi.stubGlobal('fetch', fetchMock);
    const client = await freshClient();

    await client.fetchCopas();
    const calls = fetchMock.mock.calls.length;
    await client.fetchCopas();
    expect(fetchMock.mock.calls.length).toBe(calls);
    await client.fetchCopas(true);
    expect(fetchMock.mock.calls.length).toBe(calls * 2);
  });
});

describe('fetchDivisionData', () => {
  beforeEach(() => { vi.restoreAllMocks(); });

  test('requests the division by competicionFinal_Id and parses it', async () => {
    const fetchMock = vi.fn((_url: string) => ok(DIVISION_197));
    vi.stubGlobal('fetch', fetchMock);
    const client = await freshClient();

    const data = await client.fetchDivisionData(197);

    expect(String(fetchMock.mock.calls[0][0])).toContain('encuentros/getFasesGruposPartidos?competicionFinal_Id=197');
    expect(data.fases).toHaveLength(2);
  });

  test('caches per division and bypasses the cache on refresh', async () => {
    const fetchMock = vi.fn((_url: string) => ok(DIVISION_197));
    vi.stubGlobal('fetch', fetchMock);
    const client = await freshClient();

    await client.fetchDivisionData(197);
    await client.fetchDivisionData(197);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await client.fetchDivisionData(198);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await client.fetchDivisionData(197, true);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  test('surfaces API errors', async () => {
    vi.stubGlobal('fetch', vi.fn(() => failure('Competición inexistente')));
    const client = await freshClient();

    await expect(client.fetchDivisionData(999)).rejects.toThrow('Competición inexistente');
  });
});

// Keeps the static import used: the exported constant is part of the public contract.
test('the three copas are registered', () => {
  expect(COPA_AGRUPACIONES.map(a => a.id).sort()).toEqual([1, 2, 3]);
  expect(typeof fetchCopas).toBe('function');
  expect(typeof fetchDivisionData).toBe('function');
});
