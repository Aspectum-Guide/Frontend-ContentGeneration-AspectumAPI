import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { partnersAdminAPI } from '../../../api/partners';
import PartnerApplicationsPage from './PartnerApplicationsPage';

vi.mock('../../../components/Layout', () => ({ default: ({ children }) => <div>{children}</div> }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const application = {
  id: 'a1',
  name: 'Музей купечества',
  legal_form: 'company',
  inn: '7707083893',
  city: 'Плёс',
  kinds: ['sells', 'museum'],
  contact: '+7 900 000-00-01',
  comment: 'Хотим продавать билеты',
  status: 'new',
  note: '',
  created_at: '2026-12-19T10:00:00Z',
  partner_id: null,
  partner_name: null,
  user_email: 'new@example.com',
  processed_at: null,
  processed_by_email: null,
};

const page = (results, counts = { new: results.length, approved: 0, rejected: 0 }) => ({
  data: { count: results.length, page: 1, page_size: 50, results, counts },
});

function renderPage(path = '/catalog/partner-applications') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <PartnerApplicationsPage />
    </MemoryRouter>,
  );
}

describe('PartnerApplicationsPage', () => {
  it('показывает новые заявки и одобряет со ссылкой на нового партнёра', async () => {
    const list = vi.spyOn(partnersAdminAPI, 'applications')
      .mockResolvedValueOnce(page([application]))
      .mockResolvedValueOnce(page([], { new: 0, approved: 1, rejected: 0 }));
    const approve = vi.spyOn(partnersAdminAPI, 'approveApplication').mockResolvedValue({
      data: { ...application, status: 'approved', partner_id: 'p9', partner_name: 'Музей купечества' },
    });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderPage();

    expect(await screen.findByText('Музей купечества')).toBeTruthy();
    expect(list).toHaveBeenCalledWith({ status: 'new', page: 1 });
    expect(screen.getByText('Организация (ООО, АО) · ИНН 7707083893 · Плёс')).toBeTruthy();
    expect(screen.getByText('Чем занимается: продаёт билеты и экскурсии, музей')).toBeTruthy();
    expect(screen.getByText('Заявитель: new@example.com · Контакт: +7 900 000-00-01')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Новые · 1' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Одобрить' }));
    await waitFor(() => expect(approve).toHaveBeenCalledWith('a1'));
    const link = await screen.findByRole('link', { name: 'Открыть карточку и задать условия' });
    expect(link.getAttribute('href')).toBe('/catalog/partners/p9');
    expect(await screen.findByText('Новых заявок нет.')).toBeTruthy();
  });

  it('отклоняет только с причиной', async () => {
    vi.spyOn(partnersAdminAPI, 'applications').mockResolvedValue(page([application]));
    const reject = vi.spyOn(partnersAdminAPI, 'rejectApplication').mockResolvedValue({ data: { ...application, status: 'rejected' } });
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Отклонить' }));
    expect(await screen.findByText(/Напишите причину отказа/)).toBeTruthy();
    expect(reject).not.toHaveBeenCalled();

    fireEvent.change(screen.getByPlaceholderText(/Причина отказа/), { target: { value: ' Нужны реквизиты ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Отклонить' }));
    await waitFor(() => expect(reject).toHaveBeenCalledWith('a1', 'Нужны реквизиты'));
  });

  it('рассмотренные — с ответом и ссылкой на партнёра, вкладка «Все» без фильтра', async () => {
    const list = vi.spyOn(partnersAdminAPI, 'applications').mockResolvedValue(page([
      { ...application, id: 'a2', status: 'approved', partner_id: 'p9', partner_name: 'Музей купечества', processed_by_email: 'ops@aspectum.example', processed_at: '2026-12-20T10:00:00Z' },
      { ...application, id: 'a3', name: 'Галерея', status: 'rejected', note: 'Нужны реквизиты', processed_at: '2026-12-20T10:00:00Z' },
    ]));
    renderPage('/catalog/partner-applications?status=');

    expect((await screen.findByRole('link', { name: 'Музей купечества' })).getAttribute('href')).toBe('/catalog/partners/p9');
    expect(screen.getByText(/Ответ: Нужны реквизиты/)).toBeTruthy();
    expect(list).toHaveBeenCalledWith({ page: 1 });
    expect(screen.queryByRole('button', { name: 'Одобрить' })).toBeNull();
  });
});
