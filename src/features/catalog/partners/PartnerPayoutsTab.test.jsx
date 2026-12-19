import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { partnerReportsAPI, partnersAdminAPI } from '../../../api/partners';
import PartnerPayoutsTab from './PartnerPayoutsTab';

const openPayout = {
  id: 'pay1',
  partner_id: 'p1',
  partner_name: 'Гид Иван',
  amount_minor: 1250000,
  currency: 'RUB',
  status: 'requested',
  comment: 'на карту',
  note: '',
  legal_form: 'self_employed',
  legal_name: 'Иванов Иван',
  inn: '525741209940',
  npd_checked_at: '2026-12-19T10:00:00Z',
  created_at: '2026-12-19T10:00:00Z',
  processed_at: null,
};

function mockApi(requests = [openPayout]) {
  vi.spyOn(partnerReportsAPI, 'payouts').mockResolvedValue({
    data: { balances: [{ currency: 'RUB', accrued_minor: 1250000, paid_minor: 0, pending_minor: 1250000, available_minor: 0 }] },
  });
  vi.spyOn(partnersAdminAPI, 'payouts').mockResolvedValue({ data: { open_count: 1, results: requests } });
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('PartnerPayoutsTab', () => {
  it('показывает заявку с реквизитами и отмечает выплату', async () => {
    mockApi();
    vi.spyOn(partnersAdminAPI, 'markPayoutPaid').mockResolvedValue({ data: { ...openPayout, status: 'paid' } });
    const onChanged = vi.fn();
    render(<PartnerPayoutsTab partnerId="p1" onChanged={onChanged} />);
    expect(await screen.findByText(/ИНН 525741209940/)).toBeTruthy();
    expect(screen.getAllByText('Ждёт выплаты')).toHaveLength(2); // колонка таблицы и статус заявки
    expect(screen.getByText('Комментарий партнёра: на карту')).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText(/Номер платёжки/), { target: { value: 'п/п 17' } });
    fireEvent.click(screen.getByRole('button', { name: 'Выплачено' }));
    await waitFor(() => expect(partnersAdminAPI.markPayoutPaid).toHaveBeenCalledWith('pay1', 'п/п 17'));
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
  });

  it('без причины не отклоняет', async () => {
    mockApi();
    const reject = vi.spyOn(partnersAdminAPI, 'rejectPayout');
    render(<PartnerPayoutsTab partnerId="p1" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Отклонить' }));
    expect(await screen.findByText(/Напишите причину отказа/)).toBeTruthy();
    expect(reject).not.toHaveBeenCalled();
  });
});
