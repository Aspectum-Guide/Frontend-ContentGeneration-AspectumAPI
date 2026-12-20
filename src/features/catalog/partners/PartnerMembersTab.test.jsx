import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { partnersAdminAPI } from '../../../api/partners';
import PartnerMembersTab from './PartnerMembersTab';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const PIER = { id: 'e1', name: 'Причал «Центр»', city: 'Ярославль' };
const HARBOUR = { id: 'e2', name: 'Причал «Порт»', city: null };

const member = (id, email, role, places = []) => ({
  id, email, role, places, status: 'active', created_at: '2026-12-19T10:00:00Z', accepted_at: null,
});

const partner = {
  id: 'p1',
  places: [PIER, HARBOUR],
  members: [
    member('m1', 'boss@river.example', 'manager'),
    member('m2', 'editor@river.example', 'editor'),
    member('m3', 'money@river.example', 'accountant'),
    member('m4', 'gate@river.example', 'staff'),
    member('m5', 'guide@river.example', 'guide', [PIER]),
  ],
};

describe('PartnerMembersTab', () => {
  it('показывает пять ролей и места сотрудников', () => {
    render(<PartnerMembersTab partner={partner} onChanged={() => {}} />);
    const rows = screen.getAllByRole('row').slice(1);
    const cells = rows.map((row) => within(row).getAllByRole('cell').slice(0, 3).map((cell) => cell.textContent));
    expect(cells).toEqual([
      ['boss@river.example', 'Владелец', 'Все места'],
      ['editor@river.example', 'Менеджер', 'Все места'],
      ['money@river.example', 'Бухгалтер', 'Все места'],
      ['gate@river.example', 'Контролёр', 'Все места'],
      ['guide@river.example', 'Гид', 'Причал «Центр»'],
    ]);
    const roles = within(screen.getByLabelText('Роль приглашённого')).getAllByRole('option').map((option) => option.textContent);
    expect(roles).toEqual(['Владелец', 'Менеджер', 'Бухгалтер', 'Контролёр', 'Гид']);
  });

  it('меняет роль и места сотрудника', async () => {
    const update = vi.spyOn(partnersAdminAPI, 'updateMember').mockResolvedValue({ data: {} });
    const onChanged = vi.fn();
    render(<PartnerMembersTab partner={partner} onChanged={onChanged} />);

    const guideRow = screen.getByText('guide@river.example').closest('tr');
    fireEvent.click(within(guideRow).getByRole('button', { name: 'Изменить' }));
    fireEvent.change(screen.getByLabelText('Роль'), { target: { value: 'editor' } });
    fireEvent.click(screen.getByLabelText('Причал «Центр» · Ярославль'));
    fireEvent.click(screen.getByLabelText('Причал «Порт»'));
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));

    await waitFor(() => expect(update).toHaveBeenCalledWith('p1', 'm5', { role: 'editor', places: ['e2'] }));
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: 'Сохранить' })).toBeNull();
  });

  it('старый сервер без мест: ни колонки, ни правки', () => {
    const legacy = { id: 'p1', members: [{ ...member('m1', 'boss@river.example', 'manager'), places: undefined }] };
    render(<PartnerMembersTab partner={legacy} onChanged={() => {}} />);
    expect(screen.queryByText('Места')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Изменить' })).toBeNull();
    const row = screen.getByText('boss@river.example').closest('tr');
    expect(within(row).getAllByRole('cell')[1].textContent).toBe('Владелец');
  });
});
