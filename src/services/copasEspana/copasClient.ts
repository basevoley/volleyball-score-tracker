import type { Copa, CopaCompeticion, CopaDivisionData } from './types';
import { parseDivision, type RawDivisionContent } from './normalize';
import { fetchCopaLogo } from './logos';

const API_BASE = 'https://intranet.esvoley.es/api';

// The API has no endpoint listing the agrupaciones (copas), so their ids are hardcoded; the
// slug is the copa's page on esvoley.es, scraped for its current poster; `logo` is that poster
// as last seen, used when the scrape fails (the live page wins since its media hash can change).
// A new copa = one entry.
export const COPA_AGRUPACIONES: ReadonlyArray<{ id: number; slug: string; logo: string }> = [
  { id: 3, slug: 'copa-de-espana-2026-almeria', logo: 'https://esvoley.es/media/ojkjrm2g/copa-espa%C3%B1a_almeria_vertical.jpg' },
  { id: 1, slug: 'copa-de-espana-2026-guadalajara', logo: 'https://esvoley.es/media/ksshaoqt/copa-espa%C3%B1a_guadalajara_vertical.jpg' },
  { id: 2, slug: 'copa-de-espana-2026-valladolid', logo: 'https://esvoley.es/media/bgjlastz/copa-espa%C3%B1a_valladolid_vertical.jpg' },
];

const COPAS_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const DIVISION_CACHE_TTL_MS = 60 * 60 * 1000; // same 1 h convention as the other importers

interface ApiEnvelope<T> {
  content: T | null;
  Error?: { Message: string | null; HasError: boolean };
  error?: { message: string | null; hasError: boolean };
}

async function get<T>(endpoint: string, params: Record<string, string | number>): Promise<T> {
  const query = new URLSearchParams(Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])));
  const response = await fetch(`${API_BASE}/${endpoint}?${query}`);
  const json: ApiEnvelope<T> = await response.json();
  // The envelope's casing differs between endpoints/serializers — accept both.
  const hasError = json.Error?.HasError ?? json.error?.hasError ?? false;
  if (hasError || json.content == null) {
    throw new Error(json.Error?.Message ?? json.error?.message ?? 'Respuesta vacía de esvoley.es');
  }
  return json.content;
}

interface RawAgrupacion {
  id: number;
  nombre: string;
  competiciones: CopaCompeticion[];
}

let copasCache: { copas: Copa[]; fetchedAt: number } | null = null;

export async function fetchCopas(forceRefresh = false): Promise<Copa[]> {
  if (!forceRefresh && copasCache && Date.now() - copasCache.fetchedAt < COPAS_CACHE_TTL_MS) {
    return copasCache.copas;
  }

  const settled = await Promise.allSettled(
    COPA_AGRUPACIONES.map(async ({ id, slug, logo: knownLogo }): Promise<Copa> => {
      const [agrupacion, logo] = await Promise.all([
        get<RawAgrupacion>('agrupacionesweb/getAgrupacion', { agrupacionId: id }),
        fetchCopaLogo(slug, knownLogo, forceRefresh),
      ]);
      return {
        id: agrupacion.id,
        nombre: agrupacion.nombre.trim(),
        logo,
        // Competitions without published divisions can't be selected, same as the website.
        competiciones: (agrupacion.competiciones ?? []).filter(c => (c.divisiones ?? []).length > 0),
      };
    }),
  );

  const copas = settled.flatMap(r => (r.status === 'fulfilled' ? [r.value] : []));
  // One copa failing shouldn't hide the others, but nothing at all is an error worth showing.
  if (copas.length === 0) {
    const failure = settled.find((r): r is PromiseRejectedResult => r.status === 'rejected');
    throw failure?.reason instanceof Error ? failure.reason : new Error('No se pudieron cargar las copas');
  }
  copasCache = { copas, fetchedAt: Date.now() };
  return copas;
}

const divisionCache = new Map<number, { data: CopaDivisionData; fetchedAt: number }>();

// One call returns fases, grupos, matches, standings and results of the whole division.
export async function fetchDivisionData(competicionFinalId: number, forceRefresh = false): Promise<CopaDivisionData> {
  const cached = divisionCache.get(competicionFinalId);
  if (!forceRefresh && cached && Date.now() - cached.fetchedAt < DIVISION_CACHE_TTL_MS) {
    return cached.data;
  }
  const content = await get<RawDivisionContent>('encuentros/getFasesGruposPartidos', {
    competicionFinal_Id: competicionFinalId,
  });
  const data = parseDivision(content);
  divisionCache.set(competicionFinalId, { data, fetchedAt: Date.now() });
  return data;
}
