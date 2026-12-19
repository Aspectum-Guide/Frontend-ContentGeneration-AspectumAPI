import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { partnersAdminAPI } from '../../../api/partners';
import NpdStatusPanel from './NpdStatusPanel';

const selfEmployed = {
  id: 'p1',
  legal_form: 'self_employed',
  inn: '525741209940',
  npd_status: '',
  npd_checked_at: null,
  npd_message: '',
  npd_check_available: true,
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('NpdStatusPanel', () => {
  it('не показывается у организации', () => {
    const { container } = render(<NpdStatusPanel partner={{ ...selfEmployed, legal_form: 'company' }} />);
    expect(container.textContent).toBe('');
  });

  it('проверяет статус в ФНС и отдаёт обновлённую карточку', async () => {
    const updated = { ...selfEmployed, npd_status: 'active', npd_checked_at: '2026-12-19T10:00:00Z', npd_message: 'является плательщиком' };
    vi.spyOn(partnersAdminAPI, 'npdCheck').mockResolvedValue({
      data: { result: { status: 'active', message: 'является плательщиком', retryable: false }, partner: updated },
    });
    const onUpdated = vi.fn();
    render(<NpdStatusPanel partner={selfEmployed} onUpdated={onUpdated} />);
    expect(screen.getByText('Статус в ФНС ещё не проверен')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Проверить в ФНС' }));
    await waitFor(() => expect(onUpdated).toHaveBeenCalledWith(updated));
    expect(partnersAdminAPI.npdCheck).toHaveBeenCalledWith('p1');
  });

  it('предупреждает, что без статуса платить как самозанятому нельзя', () => {
    render(<NpdStatusPanel partner={{ ...selfEmployed, npd_status: 'not_registered', npd_message: 'не является плательщиком' }} />);
    expect(screen.getByText('Не самозанятый по данным ФНС')).toBeTruthy();
    expect(screen.getByText(/с НДФЛ и взносами/)).toBeTruthy();
  });

  it('без проверки на сервере кнопки нет', () => {
    render(<NpdStatusPanel partner={{ ...selfEmployed, npd_check_available: false }} />);
    expect(screen.queryByRole('button', { name: 'Проверить в ФНС' })).toBeNull();
    expect(screen.getByText(/только на RU-сервере/)).toBeTruthy();
  });
});
