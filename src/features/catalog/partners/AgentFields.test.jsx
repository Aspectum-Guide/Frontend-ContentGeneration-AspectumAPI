import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { partnersAdminAPI } from '../../../api/partners';
import { eventsCatalogAPI } from '../events/api';
import { AgentSelect } from './AgentFields';
import PartnerFormModal from './PartnerFormModal';
import RecruitedPartnersPanel from './RecruitedPartnersPanel';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const OPTIONS = [{ id: 'p1', label: 'Шереметьев Михаил' }, { id: 'p2', label: 'Ерохин Виктор' }];

describe('AgentSelect', () => {
  it('ищет и выбирает агента', () => {
    const onChange = vi.fn();
    render(<AgentSelect options={OPTIONS} value="" onChange={onChange} />);
    fireEvent.change(screen.getByLabelText('Агент'), { target: { value: 'шер' } });
    expect(screen.queryByText('Ерохин Виктор')).toBeNull();
    fireEvent.click(screen.getByRole('option', { name: 'Шереметьев Михаил' }));
    expect(onChange).toHaveBeenCalledWith('p1');
  });

  it('показывает дату подключения и убирает агента', () => {
    const onChange = vi.fn();
    render(<AgentSelect options={OPTIONS} value="p1" onChange={onChange} since="2026-12-19T10:00:00Z" />);
    expect(screen.getByText('Шереметьев Михаил')).toBeTruthy();
    expect(screen.getByText(/^с \d{2}\.\d{2}\.2026$/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Убрать' }));
    expect(onChange).toHaveBeenCalledWith('');
  });
});

describe('PartnerFormModal — поля агента', () => {
  const partner = {
    id: 'p2',
    name: 'Ерохин Виктор',
    status: 'active',
    commission_percent: '10.00',
    attribution_months: 24,
    city_id: null,
    city_name: '',
    recruited_by_id: null,
    recruited_by_name: '',
    recruited_at: null,
    agent_percent: null,
    recruited_count: 0,
  };

  it('привязывает к агенту и шлёт только изменённое', async () => {
    vi.spyOn(eventsCatalogAPI, 'listCities').mockResolvedValue({ data: { results: [{ id: 'c1', name: { ru: 'Углич' } }] } });
    vi.spyOn(partnersAdminAPI, 'list').mockResolvedValue({ data: [{ id: 'p1', name: 'Шереметьев Михаил' }, partner] });
    const update = vi.spyOn(partnersAdminAPI, 'update').mockResolvedValue({ data: partner });
    render(<PartnerFormModal open partner={partner} onClose={() => {}} onSaved={() => {}} />);

    await waitFor(() => expect(screen.getByRole('option', { name: 'Углич' })).toBeTruthy());
    fireEvent.change(screen.getByRole('combobox', { name: /Город/ }), { target: { value: 'c1' } });
    fireEvent.change(await screen.findByLabelText('Агент'), { target: { value: 'шер' } });
    expect(screen.queryByRole('option', { name: 'Ерохин Виктор' })).toBeNull();
    fireEvent.click(screen.getByRole('option', { name: 'Шереметьев Михаил' }));
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));

    await waitFor(() => expect(update).toHaveBeenCalled());
    const [id, payload] = update.mock.calls[0];
    expect(id).toBe('p2');
    expect(payload).toMatchObject({ city_id: 'c1', recruited_by_id: 'p1' });
    expect(payload).not.toHaveProperty('agent_percent');
  });

  it('старый сервер: полей агента нет и они не уходят', async () => {
    const legacy = { id: 'p2', name: 'Ерохин', status: 'active', attribution_months: 24 };
    const update = vi.spyOn(partnersAdminAPI, 'update').mockResolvedValue({ data: legacy });
    const list = vi.spyOn(partnersAdminAPI, 'list');
    render(<PartnerFormModal open partner={legacy} onClose={() => {}} onSaved={() => {}} />);
    expect(screen.queryByText('Подключил (агент)')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
    await waitFor(() => expect(update).toHaveBeenCalled());
    expect(update.mock.calls[0][1]).not.toHaveProperty('recruited_by_id');
    expect(list).not.toHaveBeenCalled();
  });
});

describe('RecruitedPartnersPanel', () => {
  it('показывает подключённых со ссылками и разбивкой по городам', async () => {
    const listRecruited = vi.spyOn(partnersAdminAPI, 'listRecruited').mockResolvedValue({
      data: {
        results: [
          { id: 'a', name: 'Ерохин Виктор', city_name: 'Углич', status: 'active', recruited_by_id: 'p1', recruited_at: '2026-12-19T10:00:00Z' },
          { id: 'b', name: 'Музей наивного искусства', city_name: 'Углич', status: 'paused', recruited_by_id: 'p1' },
        ],
      },
    });
    render(
      <MemoryRouter>
        <RecruitedPartnersPanel agent={{ id: 'p1', agent_percent: '5.00', recruited_count: 2 }} />
      </MemoryRouter>,
    );
    expect(listRecruited).toHaveBeenCalledWith('p1');
    const link = await screen.findByRole('link', { name: 'Ерохин Виктор' });
    expect(link.getAttribute('href')).toBe('/catalog/partners/a');
    expect(screen.getByText('Углич: 2')).toBeTruthy();
    expect(screen.getByText(/5,00 % от нашей выручки/)).toBeTruthy();
  });
});
