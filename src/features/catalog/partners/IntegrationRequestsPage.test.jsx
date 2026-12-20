import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { partnersAdminAPI } from '../../../api/partners';
import IntegrationRequestsPage from './IntegrationRequestsPage';

vi.mock('../../../components/Layout', () => ({ default: ({ children }) => <div>{children}</div> }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const request = {
  id: 'r1',
  partner_id: 'p1',
  partner_name: 'Речные прогулки',
  system: 'Bilet.ru',
  contact: '+7 900 000-00-01',
  comment: 'Продаём через их кассу',
  status: 'new',
  note: '',
  created_at: '2026-12-19T10:00:00Z',
  updated_at: '2026-12-19T10:00:00Z',
  created_by_email: 'boss@river.example',
};

const page = (results, counts) => ({
  data: { count: results.length, page: 1, page_size: 50, results, counts },
});

function renderPage(path = '/catalog/partner-integrations') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <IntegrationRequestsPage />
    </MemoryRouter>,
  );
}

describe('IntegrationRequestsPage', () => {
  it('открытые заявки: меняет статус и пишет ответ партнёру', async () => {
    const list = vi.spyOn(partnersAdminAPI, 'integrationRequests')
      .mockResolvedValue(page([request], { new: 1, in_progress: 2, connected: 0, declined: 0 }));
    const update = vi.spyOn(partnersAdminAPI, 'updateIntegrationRequest')
      .mockResolvedValue({ data: { ...request, status: 'in_progress', note: 'Связались' } });
    renderPage();

    expect(await screen.findByText('Bilet.ru')).toBeTruthy();
    expect(list).toHaveBeenCalledWith({ status: 'open', page: 1 });
    expect(screen.getByRole('tab', { name: 'Открытые · 3' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Речные прогулки' }).getAttribute('href')).toBe('/catalog/partners/p1');
    expect(screen.getByText('Контакт: +7 900 000-00-01 · Оставил: boss@river.example')).toBeTruthy();
    const save = screen.getByRole('button', { name: 'Сохранить' });
    expect(save.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText('Статус заявки'), { target: { value: 'in_progress' } });
    fireEvent.change(screen.getByPlaceholderText(/Ответ партнёру/), { target: { value: ' Связались ' } });
    fireEvent.click(save);

    await waitFor(() => expect(update).toHaveBeenCalledWith('r1', { status: 'in_progress', note: 'Связались' }));
    await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
  });

  it('вкладки переключают фильтр', async () => {
    const list = vi.spyOn(partnersAdminAPI, 'integrationRequests').mockResolvedValue(page([], { new: 0, in_progress: 0, connected: 4, declined: 1 }));
    renderPage();
    expect(await screen.findByText('Открытых заявок нет.')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Подключено' }));
    await waitFor(() => expect(list).toHaveBeenLastCalledWith({ status: 'connected', page: 1 }));
    fireEvent.click(screen.getByRole('tab', { name: 'Все' }));
    await waitFor(() => expect(list).toHaveBeenLastCalledWith({ page: 1 }));
  });
});
