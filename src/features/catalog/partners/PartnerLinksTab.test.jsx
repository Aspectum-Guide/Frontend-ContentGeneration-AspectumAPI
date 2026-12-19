// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import PartnerLinksTab from './PartnerLinksTab';
import apiClient from '../../../api/client';

vi.mock('../../../api/client', () => ({ default: { get: vi.fn(), patch: vi.fn(), post: vi.fn(), delete: vi.fn() } }));

const REPORT = {
  period: { from: '2026-11-07', to: '2026-12-06' },
  totals: { visits: 3, clients: 1, visits_total: 5, clients_total: 2 },
  links: [{
    id: 'link-1', code: 'RCPT23', label: 'Ресепшн', is_active: true,
    url: 'HTTPS://ASPECTUM-GUIDE.COM/Q/RCPT23', created_at: '2026-12-01T10:00:00Z',
    visits: 3, visits_total: 5, clients: 1, clients_total: 2,
    devices: { ios: 2, android: 1, desktop: 0, other: 0 }, last_visit_at: '2026-12-06T09:00:00Z',
  }],
  by_day: [{ date: '2026-12-06', visits: 3, clients: 1, links: { RCPT23: { visits: 3, clients: 1 } } }],
};

function mockApi() {
  apiClient.get.mockImplementation((url) => {
    if (url.endsWith('/qr/')) return Promise.resolve({ data: new Blob(['png']) });
    return Promise.resolve({ data: REPORT });
  });
}

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('QR-ссылки партнёра', () => {
  it('показывает ссылки с цифрами и создаёт новую со своим кодом', async () => {
    mockApi();
    globalThis.URL.createObjectURL = vi.fn(() => 'blob:qr');
    globalThis.URL.revokeObjectURL = vi.fn();
    apiClient.post.mockResolvedValue({ data: {} });
    render(<PartnerLinksTab partnerId="p-1" />);

    expect(await screen.findByText('RCPT23')).toBeTruthy();
    expect(screen.getByText('HTTPS://ASPECTUM-GUIDE.COM/Q/RCPT23')).toBeTruthy();
    expect(apiClient.get).toHaveBeenCalledWith('/partners/admin/partners/p-1/links/', { params: { from: undefined, to: undefined } });

    fireEvent.change(screen.getByPlaceholderText('Ресепшн'), { target: { value: 'Бар' } });
    fireEvent.change(screen.getByPlaceholderText('подберём сами'), { target: { value: 'bar234' } });
    fireEvent.click(screen.getByRole('button', { name: 'Создать ссылку' }));

    await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith(
      '/partners/admin/partners/p-1/links/', { label: 'Бар', code: 'BAR234' },
    ));
  });

  it('не даёт создать ссылку с похожими символами в коде', async () => {
    mockApi();
    globalThis.URL.createObjectURL = vi.fn(() => 'blob:qr');
    render(<PartnerLinksTab partnerId="p-1" />);
    await screen.findByText('RCPT23');

    fireEvent.change(screen.getByPlaceholderText('подберём сами'), { target: { value: 'BAR10O' } });

    expect(screen.getByRole('button', { name: 'Создать ссылку' }).disabled).toBe(true);
  });

  it('выключает ссылку', async () => {
    mockApi();
    globalThis.URL.createObjectURL = vi.fn(() => 'blob:qr');
    apiClient.patch.mockResolvedValue({ data: {} });
    render(<PartnerLinksTab partnerId="p-1" />);

    fireEvent.click(await screen.findByRole('button', { name: 'Выключить' }));

    await waitFor(() => expect(apiClient.patch).toHaveBeenCalledWith(
      '/partners/admin/partners/p-1/links/link-1/', { is_active: false },
    ));
  });

  it('без подарков в контуре настроек подарка нет', async () => {
    mockApi();
    globalThis.URL.createObjectURL = vi.fn(() => 'blob:qr');
    render(<PartnerLinksTab partnerId="p-1" />);
    await screen.findByText('RCPT23');

    expect(screen.queryByText('Подарок за вход на сайте')).toBeNull();
    expect(apiClient.get).not.toHaveBeenCalledWith('/partners/p-1/codes/');
  });

  it('выбирает подарок и дневной лимит ссылки', async () => {
    const giftReport = {
      ...REPORT,
      gifts_enabled: true,
      totals: { ...REPORT.totals, gifts: 2, gifts_total: 4 },
      links: [{
        ...REPORT.links[0], gift: 'default', gift_code: null, gift_daily_limit: null,
        gift_effective_code: 'VOLGA2026', gifts: 2, gifts_today: 1, gifts_total: 4,
      }],
    };
    apiClient.get.mockImplementation((url) => {
      if (url.endsWith('/qr/')) return Promise.resolve({ data: new Blob(['png']) });
      if (url === '/partners/p-1/codes/') {
        return Promise.resolve({ data: { results: [
          { code: 'VOLGA2026', label: 'Казань', access_mode: 'fixed', can_be_used: true },
          { code: 'ANYCITY1', label: '', access_mode: 'choose_city', can_be_used: true },
          { code: 'OLDCARD1', label: 'Углич', access_mode: 'fixed', can_be_used: false },
        ] } });
      }
      return Promise.resolve({ data: giftReport });
    });
    globalThis.URL.createObjectURL = vi.fn(() => 'blob:qr');
    apiClient.patch.mockResolvedValue({ data: {} });
    render(<PartnerLinksTab partnerId="p-1" />);

    expect(await screen.findByText('Подарок за вход на сайте')).toBeTruthy();
    expect(screen.getByText(/Сейчас дарим код VOLGA2026/)).toBeTruthy();
    expect(screen.getByText('Подарков всего')).toBeTruthy();
    const select = screen.getByDisplayValue('Постоянный код партнёра');
    expect(screen.queryByText(/OLDCARD1/)).toBeNull();

    fireEvent.change(select, { target: { value: 'code:ANYCITY1' } });
    await waitFor(() => expect(apiClient.patch).toHaveBeenCalledWith(
      '/partners/admin/partners/p-1/links/link-1/', { gift: 'code', gift_code: 'ANYCITY1' },
    ));

    fireEvent.change(screen.getByPlaceholderText('без ограничения'), { target: { value: '20' } });
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
    await waitFor(() => expect(apiClient.patch).toHaveBeenCalledWith(
      '/partners/admin/partners/p-1/links/link-1/', { gift_daily_limit: 20 },
    ));
  });
});
