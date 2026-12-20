/**
 * Currency helpers for booking catalog forms / displays.
 */

import { isRuContour } from '../../../config/runtime';

export const CURRENCIES = ['EUR', 'USD', 'RUB'];
export const DEFAULT_CURRENCY = isRuContour() ? 'RUB' : 'EUR';

export function normalizeCurrency(value) {
  const code = String(value ?? '').trim().toUpperCase();
  if (code === 'РУБ') return 'RUB';
  return /^[A-Z]{3}$/.test(code) ? code : '';
}

/**
 * Format amount with currency. Keeps the same visual format the project used:
 * `${amount} ${CUR}` — non-locale, monospace-friendly.
 */
export function formatMoney(amount, currency) {
  const cur = normalizeCurrency(currency);
  if (amount == null || amount === '') return cur ? `— ${cur}` : '—';
  return cur ? `${amount} ${cur}` : String(amount);
}
