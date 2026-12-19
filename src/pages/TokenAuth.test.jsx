import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import TokenManager from '../utils/TokenManager';
import TokenAuth from './TokenAuth';

vi.mock('../utils/TokenManager', () => ({
  default: { getTokens: vi.fn(() => null), saveTokens: vi.fn() },
}));

afterEach(() => vi.unstubAllGlobals());

it('requests the staff email code and signs in after the server accepts it', async () => {
  const fetchLogin = vi.fn()
    .mockResolvedValueOnce(Response.json({ otp_required: true, otp_channel: 'email' }, { status: 401 }))
    .mockResolvedValueOnce(Response.json({ detail: 'Invalid 2FA code.' }, { status: 401 }))
    .mockResolvedValueOnce(Response.json({ access: 'test-access', refresh: 'test-refresh' }));
  vi.stubGlobal('fetch', fetchLogin);
  render(<MemoryRouter><TokenAuth /></MemoryRouter>);

  fireEvent.change(screen.getByPlaceholderText('your@example.com или username'), {
    target: { value: 'staff@example.com' },
  });
  fireEvent.change(screen.getByPlaceholderText('••••••••'), {
    target: { value: 'test-password' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Войти' }));
  const code = await screen.findByRole('textbox', { name: 'Код из письма' });
  expect(fetchLogin.mock.calls[0][0]).toMatch(/\/auth\/login$/);
  expect(TokenManager.saveTokens).not.toHaveBeenCalled();

  fireEvent.change(code, { target: { value: '111111' } });
  fireEvent.click(screen.getByRole('button', { name: 'Войти' }));
  expect(await screen.findByText('Код не принят. Проверьте последний код и попробуйте снова.')).toBeTruthy();
  expect(TokenManager.saveTokens).not.toHaveBeenCalled();

  fireEvent.change(code, { target: { value: '222222' } });
  fireEvent.click(screen.getByRole('button', { name: 'Войти' }));
  await waitFor(() => expect(TokenManager.saveTokens).toHaveBeenCalledWith(
    expect.objectContaining({ access: 'test-access', refresh: 'test-refresh' }),
  ));
  expect(JSON.parse(fetchLogin.mock.calls[2][1].body)).toEqual({
    login: 'staff@example.com',
    password: 'test-password',
    otp_token: '222222',
  });
});

it('tells the staff member when a new email code was not sent', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(
    { otp_required: true, otp_channel: 'email', retry_after: 840, detail: 'Code was already sent, try later.' },
    { status: 401 },
  )));
  render(<MemoryRouter><TokenAuth /></MemoryRouter>);

  fireEvent.change(screen.getByPlaceholderText('your@example.com или username'), {
    target: { value: 'staff@example.com' },
  });
  fireEvent.change(screen.getByPlaceholderText('••••••••'), {
    target: { value: 'test-password' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Войти' }));
  expect(await screen.findByRole('textbox', { name: 'Код из письма' })).toBeTruthy();
  expect(screen.getByText(/запросите новый через 14 мин/)).toBeTruthy();
});
