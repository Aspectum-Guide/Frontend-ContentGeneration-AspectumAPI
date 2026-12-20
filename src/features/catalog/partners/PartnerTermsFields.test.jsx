import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { partnersAdminAPI } from '../../../api/partners';
import { eventsCatalogAPI } from '../events/api';
import PartnerFormModal from './PartnerFormModal';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const partner = {
  id: 'p1',
  name: 'Речные прогулки',
  status: 'active',
  commission_percent: '10.00',
  attribution_months: 24,
  legal_form: 'company',
  inn: '7707083893',
  sales_fee_percent: null,
  capabilities: [],
  effective_capabilities: ['sells', 'referrer'],
  payout_schedule: '',
  kpp: '',
  ogrn: '',
  address: '',
  bank_name: '',
  bank_bik: '',
  bank_account: '',
  bank_corr_account: '',
};

describe('PartnerFormModal — продажи, тип организации и реквизиты', () => {
  it('показывает автоопределённый тип и сохраняет новые поля', async () => {
    const update = vi.spyOn(partnersAdminAPI, 'update').mockResolvedValue({ data: partner });
    render(<PartnerFormModal open partner={partner} onClose={() => {}} onSaved={() => {}} />);

    expect(screen.getByText(/Пусто — определяется автоматически\. Сейчас: продаёт билеты и экскурсии, приводит гостей/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Доля сервиса с продаж, %'), { target: { value: '15' } });
    fireEvent.change(screen.getByLabelText('Выплаты'), { target: { value: 'monthly' } });
    fireEvent.click(screen.getByLabelText('Музей'));
    fireEvent.click(screen.getByLabelText('Продаёт билеты и экскурсии'));
    expect(screen.getByText('Снимите все отметки, чтобы тип определялся автоматически')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('КПП'), { target: { value: '770701001' } });
    fireEvent.change(screen.getByLabelText('Расчётный счёт'), { target: { value: '4070 2810 3000 0000 0001' } });
    fireEvent.change(screen.getByLabelText('Банк'), { target: { value: 'ПАО Сбербанк' } });
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));

    await waitFor(() => expect(update).toHaveBeenCalled());
    const [id, payload] = update.mock.calls[0];
    expect(id).toBe('p1');
    expect(payload).toMatchObject({
      sales_fee_percent: '15',
      payout_schedule: 'monthly',
      capabilities: ['sells', 'museum'],
      kpp: '770701001',
      bank_account: '40702810300000000001',
      bank_name: 'ПАО Сбербанк',
      ogrn: '',
    });
  });

  it('старый сервер: полей нет и они не уходят', async () => {
    const legacy = { id: 'p2', name: 'Ерохин', status: 'active', attribution_months: 24 };
    const update = vi.spyOn(partnersAdminAPI, 'update').mockResolvedValue({ data: legacy });
    render(<PartnerFormModal open partner={legacy} onClose={() => {}} onSaved={() => {}} />);
    expect(screen.queryByText('Доля сервиса с продаж, %')).toBeNull();
    expect(screen.queryByText('Реквизиты для отчётов и выплат')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
    await waitFor(() => expect(update).toHaveBeenCalled());
    const payload = update.mock.calls[0][1];
    expect(payload).not.toHaveProperty('sales_fee_percent');
    expect(payload).not.toHaveProperty('capabilities');
    expect(payload).not.toHaveProperty('bank_account');
  });

  it('новый партнёр: поля есть, пустая доля уходит как null', async () => {
    vi.spyOn(eventsCatalogAPI, 'listCities').mockResolvedValue({ data: { results: [] } });
    vi.spyOn(partnersAdminAPI, 'list').mockResolvedValue({ data: [] });
    const create = vi.spyOn(partnersAdminAPI, 'create').mockResolvedValue({ data: { id: 'p3' } });
    render(<PartnerFormModal open partner={null} onClose={() => {}} onSaved={() => {}} />);
    fireEvent.change(screen.getByLabelText(/^Название/), { target: { value: 'Музей купечества' } });
    fireEvent.click(screen.getByRole('button', { name: 'Создать' }));
    await waitFor(() => expect(create).toHaveBeenCalled());
    expect(create.mock.calls[0][0]).toMatchObject({ name: 'Музей купечества', sales_fee_percent: null, capabilities: [], payout_schedule: '' });
  });
});
