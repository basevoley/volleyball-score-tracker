import { esvoleyUrl } from '../rfevb/intranetClient';

const ESVOLEY_BASE = 'https://esvoley.es';

// Sitewide "Copas de España" logo — last resort when neither the scrape nor the copa's own
// known poster (see COPA_AGRUPACIONES) is available.
export const COPAS_FALLBACK_LOGO = `${ESVOLEY_BASE}/media/1n1fpvnf/logo-copa-de-espana-voleibol.svg`;

const LOGO_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

const logoCache = new Map<string, { logo: string; fetchedAt: number }>(); // keyed by copa slug

// Each copa's landing page carries its own poster (".../copa-españa_almeria_vertical.jpg"),
// whose media hash changes whenever the site republishes it — so the live page wins. When it
// can't be read, `knownLogo` (the poster as last seen) is used before the generic Copas logo.
// esvoley.es has no CORS, hence the socket server's proxy (same as ligasNacionales/logos.ts).
export async function fetchCopaLogo(slug: string, knownLogo = '', forceRefresh = false): Promise<string> {
  const cached = logoCache.get(slug);
  if (!forceRefresh && cached && Date.now() - cached.fetchedAt < LOGO_CACHE_TTL_MS) return cached.logo;

  let logo = knownLogo || COPAS_FALLBACK_LOGO;
  try {
    const response = await fetch(esvoleyUrl(`/voleibol/competiciones-de-menores/copas-de-espana/${slug}`));
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
    const src = doc.querySelector('img[src*="/media/"][src*="_vertical"]')?.getAttribute('src');
    if (!src) throw new Error('no poster image on the page');
    logo = new URL(src, ESVOLEY_BASE).href;
  } catch (e) {
    // Best-effort: a missing logo must never block loading the competitions — but say why.
    console.warn(`[copas] Could not scrape the logo of "${slug}", using the known one:`, e);
  }
  logoCache.set(slug, { logo, fetchedAt: Date.now() });
  return logo;
}
