// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { transferAPI } from '../../../api/generation';
import SessionWizardTransferPush from './SessionWizardTransferPush';

vi.mock('../../../api/generation', () => ({
  transferAPI: { targets: vi.fn(), createRun: vi.fn(), run: vi.fn(), confirm: vi.fn() },
}));

vi.mock('@aspectum/admin-ui-web', () => ({
  Alert: ({ children }) => <div>{children}</div>,
  Button: ({ children, disabled, onClick, type }) => (
    <button type={type} onClick={onClick} disabled={disabled}>{children}</button>
  ),
  Panel: ({ children }) => <section>{children}</section>,
  SectionHeader: ({ title }) => <h2>{title}</h2>,
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

it('previews the selected booking inventory and confirms only the reviewed run', async () => {
  vi.useFakeTimers();
  transferAPI.targets.mockResolvedValue({
    data: { targets: [{ code: 'ru', title: 'RU', configured: true }] },
  });
  transferAPI.createRun.mockResolvedValue({ data: { run: { id: 'run-1', status: 'queued' } } });
  transferAPI.run.mockResolvedValue({
    data: { run: {
      id: 'run-1', status: 'review', updated_at: 'before', include_booking: true,
      validation: {
        standupmsk_routes: [{ id: 'event-1', label: 'Патрики', venue_id: 39921020 }],
        booking_counts: { slots: 3, ticket_types: 1, base_prices: 1 },
      },
    } },
  });
  transferAPI.confirm.mockResolvedValue({ data: {} });

  await act(async () => {
    render(<SessionWizardTransferPush sessionId="session-1" selection={{ event_ids: ['event-1'] }} />);
  });
  fireEvent.click(screen.getByRole('checkbox', { name: 'Перенести сеансы и цены' }));
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Проверить перенос' }));
  });
  expect(transferAPI.createRun).toHaveBeenCalledWith(expect.objectContaining({
    event_ids: ['event-1'], include_booking: true,
  }));
  expect(transferAPI.confirm).not.toHaveBeenCalled();

  await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
  expect(screen.getByText('Патрики — venue_id 39921020')).toBeTruthy();
  expect(screen.getByText(/Сеансы: 3/)).toBeTruthy();

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Подтвердить отправку' }));
  });
  expect(transferAPI.confirm).toHaveBeenCalledWith('run-1');
  await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
  expect(screen.queryByRole('button', { name: 'Изменить параметры' })).toBeNull();
});
