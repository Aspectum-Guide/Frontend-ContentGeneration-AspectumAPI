import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { partnersAdminAPI } from '../../../api/partners';
import CodeRequestsPanel from './CodeRequestsPanel';
import { formatAttributionMonths } from './partnerFormat';

const request = {
  id: 'r1', partner_id: 'p1', kind: 'stands', quantity: 3, comment: 'для кафе',
  status: 'open', note: '', created_at: '2026-12-19T10:00:00Z', handled_at: null,
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('CodeRequestsPanel', () => {
  it('закрывает заявку с ответом и перезагружает список', async () => {
    const list = vi.spyOn(partnersAdminAPI, 'listCodeRequests').mockResolvedValue({ data: { results: [request] } });
    const close = vi.spyOn(partnersAdminAPI, 'closeCodeRequest').mockResolvedValue({ data: { ...request, status: 'done' } });
    render(<CodeRequestsPanel partnerId="p1" />);
    expect(await screen.findByText(/QR-стойки · 3/)).toBeTruthy();
    expect(list).toHaveBeenCalledWith({ partner: 'p1' });
    fireEvent.change(screen.getByPlaceholderText(/Ответ партнёру/), { target: { value: 'готово' } });
    fireEvent.click(screen.getByRole('button', { name: 'Выполнено' }));
    await waitFor(() => expect(close).toHaveBeenCalledWith('r1', { status: 'done', note: 'готово' }));
    await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
  });

  it('без заявок ничего не показывает', async () => {
    vi.spyOn(partnersAdminAPI, 'listCodeRequests').mockResolvedValue({ data: { results: [] } });
    const { container } = render(<CodeRequestsPanel partnerId="p1" />);
    await waitFor(() => expect(partnersAdminAPI.listCodeRequests).toHaveBeenCalled());
    expect(container.textContent).toBe('');
  });
});

describe('formatAttributionMonths', () => {
  it('1200 и больше — бессрочно', () => {
    expect(formatAttributionMonths(1200)).toBe('бессрочно');
    expect(formatAttributionMonths(24, ' мес.')).toBe('24 мес.');
  });
});
