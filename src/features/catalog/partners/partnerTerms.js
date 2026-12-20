// Условия кабинета партнёра и реквизиты юрлица: доля сервиса с продаж
// (sales_fee_percent), тип организации (capabilities), выплаты
// (payout_schedule), КПП, ОГРН, адрес и банк. Старый сервер этих полей не
// отдаёт — тогда форма их не показывает и не шлёт.
import { CAPABILITIES } from './partnerFormat';

export const REQUISITE_FIELDS = ['kpp', 'ogrn', 'address', 'bank_name', 'bank_bik', 'bank_account', 'bank_corr_account'];
// Числовые реквизиты часто вставляют группами цифр — пробелы убираем.
const DIGIT_FIELDS = new Set(['kpp', 'ogrn', 'bank_bik', 'bank_account', 'bank_corr_account']);

/** Есть ли на сервере условия кабинета и реквизиты (иначе форма их не показывает и не шлёт). */
export const supportsTerms = (partner) => Boolean(partner) && 'sales_fee_percent' in partner;

/** Значения полей для формы. */
export function termsValues(partner) {
  return {
    sales_fee_percent: partner?.sales_fee_percent ?? '',
    capabilities: Array.isArray(partner?.capabilities) ? [...partner.capabilities] : [],
    payout_schedule: partner?.payout_schedule || '',
    ...Object.fromEntries(REQUISITE_FIELDS.map((key) => [key, partner?.[key] || ''])),
  };
}

/** Только известные типы, без повторов, в порядке CAPABILITIES. */
export function normalizeCapabilities(list) {
  const chosen = new Set(Array.isArray(list) ? list : []);
  return CAPABILITIES.map((item) => item.value).filter((item) => chosen.has(item));
}

/** Отметить или снять тип. */
export function toggleCapability(list, value) {
  const current = normalizeCapabilities(list);
  return normalizeCapabilities(current.includes(value) ? current.filter((item) => item !== value) : [...current, value]);
}

/** Поля для сохранения карточки. */
export function termsPayload(values) {
  const percent = values.sales_fee_percent;
  const clean = (key) => {
    const value = String(values[key] ?? '');
    return DIGIT_FIELDS.has(key) ? value.replace(/\s/g, '') : value.trim();
  };
  return {
    sales_fee_percent: percent === '' || percent === null || percent === undefined ? null : String(percent).replace(',', '.'),
    capabilities: normalizeCapabilities(values.capabilities),
    payout_schedule: values.payout_schedule || '',
    ...Object.fromEntries(REQUISITE_FIELDS.map((key) => [key, clean(key)])),
  };
}
