import { describe, expect, it } from 'vitest';
import { capabilitiesText, memberPlacesText, payoutScheduleLabel, requestListState } from './partnerFormat';
import { normalizeCapabilities, supportsTerms, termsPayload, termsValues, toggleCapability } from './partnerTerms';

describe('условия кабинета и реквизиты', () => {
  it('старый сервер без полей — форма их не показывает', () => {
    expect(supportsTerms({ id: 'p1', name: 'А' })).toBe(false);
    expect(supportsTerms({ id: 'p1', sales_fee_percent: null })).toBe(true);
  });

  it('значения формы и сохранение: проценты с запятой, счета без пробелов, пустое — null', () => {
    const values = termsValues({
      sales_fee_percent: null,
      capabilities: ['referrer', 'sells'],
      payout_schedule: 'weekly',
      bank_account: '',
    });
    expect(values).toMatchObject({ sales_fee_percent: '', capabilities: ['referrer', 'sells'], payout_schedule: 'weekly', kpp: '' });

    const payload = termsPayload({
      ...values,
      sales_fee_percent: '12,5',
      bank_account: '4070 2810 3000 0000 0001',
      bank_bik: ' 044525225 ',
      address: '  Москва, ул. Вавилова, 19 ',
    });
    expect(payload).toMatchObject({
      sales_fee_percent: '12.5',
      capabilities: ['sells', 'referrer'],
      payout_schedule: 'weekly',
      bank_account: '40702810300000000001',
      bank_bik: '044525225',
      address: 'Москва, ул. Вавилова, 19',
    });
    expect(termsPayload(termsValues(null))).toMatchObject({ sales_fee_percent: null, capabilities: [], payout_schedule: '' });
  });

  it('типы организации: порядок как в списке, без повторов и неизвестных', () => {
    expect(normalizeCapabilities(['agent', 'sells', 'sells', 'casino'])).toEqual(['sells', 'agent']);
    expect(toggleCapability(['museum'], 'sells')).toEqual(['sells', 'museum']);
    expect(toggleCapability(['sells', 'museum'], 'sells')).toEqual(['museum']);
    expect(capabilitiesText(['museum', 'sells'])).toBe('Продаёт билеты и экскурсии, Музей');
    expect(capabilitiesText(['referrer', 'museum'], { inline: true })).toBe('музей, приводит гостей по кодам и QR');
    expect(capabilitiesText(null)).toBe('');
  });

  it('подписи выплат, мест сотрудника и список заявок', () => {
    expect(payoutScheduleLabel('')).toBe('По запросу партнёра');
    expect(payoutScheduleLabel('monthly')).toBe('Каждый месяц');
    expect(memberPlacesText({ places: [] })).toBe('Все места');
    expect(memberPlacesText({ places: [{ id: 'a', name: 'Причал «Центр»' }, { id: 'b', name: 'Порт' }] })).toBe('Причал «Центр», Порт');
    expect(requestListState(undefined)).toEqual({ results: [], count: 0, page: 1, pageSize: 50, counts: {} });
    expect(requestListState({ results: [{ id: 1 }], count: 3, page: 2, page_size: 1, counts: { new: 3 } }))
      .toEqual({ results: [{ id: 1 }], count: 3, page: 2, pageSize: 1, counts: { new: 3 } });
  });
});
