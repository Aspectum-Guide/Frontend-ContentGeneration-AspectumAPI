import { describe, expect, it } from 'vitest';
import { normalizeCurrency } from '../shared/currencies';
import { collectDirtyPriceEntries } from './bookingSetupPricingHelpers';
import { collectCityBulkEntries } from './cityPricingHelpers';

describe('booking price currency', () => {
  it('normalizes saved codes and leaves an unknown currency blank', () => {
    expect(normalizeCurrency(' РУБ ')).toBe('RUB');
    expect(normalizeCurrency(' gbp ')).toBe('GBP');
    expect(normalizeCurrency('EUR')).toBe('EUR');
    expect(normalizeCurrency()).toBe('');
    expect(normalizeCurrency('€')).toBe('');
  });

  it('requires currency for a new price and preserves a saved per-ticket currency', () => {
    const types = [{ id: 'adult' }, { id: 'child' }];
    const drafts = { adult: { price: '1500', currency: 'РУБ' }, child: { price: '0' } };
    const dirty = new Set(['adult', 'child']);

    const result = collectDirtyPriceEntries(types, drafts, '', dirty);

    expect(result.entries).toMatchObject([{ id: 'adult', currency: 'RUB', price: 1500 }]);
    expect(result.errors).toHaveLength(1);
    expect(collectDirtyPriceEntries(types, drafts, 'USD', dirty).entries)
      .toMatchObject([{ currency: 'RUB' }, { currency: 'USD', price: 0 }]);
  });

  it('requires currency for new city pricing and retains the saved currency on edits', () => {
    const row = { key: 'event:adult', eventId: 'event', ticketTypeId: 'adult' };
    const drafts = new Map([[row.key, { price: '1500' }]]);

    expect(collectCityBulkEntries([row], drafts)).toEqual({ entries: [], skipped: [row] });
    expect(collectCityBulkEntries([{ ...row, savedBase: { currency: 'GBP' } }], drafts).entries)
      .toMatchObject([{ currency: 'GBP', base_price: 1500 }]);
  });
});
