import { describe, test, expect, vi, beforeEach } from 'vitest';

const html = (body: string) => Promise.resolve({ ok: true, text: () => Promise.resolve(`<html><body>${body}</body></html>`) } as Response);

async function freshLogos() {
  vi.resetModules();
  return import('../logos');
}

describe('fetchCopaLogo', () => {
  beforeEach(() => { vi.restoreAllMocks(); });

  test('scrapes the copa poster from its landing page via the esvoley proxy', async () => {
    const fetchMock = vi.fn((_url: string) => html(
      '<img src="/media/1n1fpvnf/logo-copa-de-espana-voleibol.svg" alt="Copas"/>' +
      '<img src="/media/ojkjrm2g/copa-españa_almeria_vertical.jpg" alt="Copa de España 2026 Almería"/>'));
    vi.stubGlobal('fetch', fetchMock);
    const { fetchCopaLogo } = await freshLogos();

    const logo = await fetchCopaLogo('copa-de-espana-2026-almeria');

    expect(String(fetchMock.mock.calls[0][0])).toContain(encodeURIComponent('/voleibol/competiciones-de-menores/copas-de-espana/copa-de-espana-2026-almeria'));
    expect(logo.startsWith('https://esvoley.es/media/ojkjrm2g/')).toBe(true);
    expect(logo.endsWith('_vertical.jpg')).toBe(true);
  });

  test('falls back to the copa\'s known poster when the page has no poster', async () => {
    vi.stubGlobal('fetch', vi.fn(() => html('<img src="/media/x/other.svg"/>')));
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { fetchCopaLogo } = await freshLogos();

    expect(await fetchCopaLogo('copa-x', 'https://esvoley.es/known.jpg')).toBe('https://esvoley.es/known.jpg');
  });

  test('falls back instead of throwing when the page cannot be fetched, and warns why', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { fetchCopaLogo } = await freshLogos();

    expect(await fetchCopaLogo('copa-x', 'https://esvoley.es/known.jpg')).toBe('https://esvoley.es/known.jpg');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('copa-x'), expect.any(Error));
  });

  test('treats a non-OK proxy response as a failure instead of parsing its body', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: false, status: 502, text: () => Promise.resolve('{}') } as Response)));
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { fetchCopaLogo } = await freshLogos();

    expect(await fetchCopaLogo('copa-x', 'https://esvoley.es/known.jpg')).toBe('https://esvoley.es/known.jpg');
  });

  test('uses the sitewide Copas logo when there is no known poster either', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))));
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { fetchCopaLogo, COPAS_FALLBACK_LOGO } = await freshLogos();

    expect(await fetchCopaLogo('copa-x')).toBe(COPAS_FALLBACK_LOGO);
  });

  test('caches per slug until forced', async () => {
    const fetchMock = vi.fn((_url: string) => html('<img src="/media/a/p_vertical.jpg"/>'));
    vi.stubGlobal('fetch', fetchMock);
    const { fetchCopaLogo } = await freshLogos();

    await fetchCopaLogo('a');
    await fetchCopaLogo('a');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await fetchCopaLogo('a', '', true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
