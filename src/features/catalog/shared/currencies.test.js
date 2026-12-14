import { afterEach, describe, expect, it, vi } from 'vitest';

describe('booking price currency', () => {
  afterEach(() => {
    delete window.__APP_CONFIG__;
    vi.resetModules();
  });

  it.each([
    ['ru', 'RUB'],
    ['global', 'EUR'],
  ])('defaults new prices in the %s contour to %s', async (contour, currency) => {
    window.__APP_CONFIG__ = { contour };
    const { DEFAULT_CURRENCY, normalizeCurrency } = await import('./currencies');

    expect(DEFAULT_CURRENCY).toBe(currency);
    expect(normalizeCurrency('')).toBe(currency);
    expect(normalizeCurrency('eur')).toBe('EUR');
    expect(normalizeCurrency('rub')).toBe('RUB');
  });
});
