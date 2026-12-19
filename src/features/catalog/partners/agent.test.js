import { afterEach, describe, expect, it, vi } from 'vitest';
import apiClient from '../../../api/client';
import { partnersAdminAPI } from '../../../api/partners';
import {
  agentOptions,
  agentPatch,
  agentValues,
  cityOptions,
  filterOptions,
  formatPercent,
  isAgent,
  recruitedOf,
  supportsAgents,
} from './agent';

afterEach(() => vi.restoreAllMocks());

describe('agent helpers', () => {
  it('агент — есть подключённые или задан процент', () => {
    expect(isAgent({ recruited_count: 2, agent_percent: null })).toBe(true);
    expect(isAgent({ recruited_count: 0, agent_percent: '5.00' })).toBe(true);
    expect(isAgent({ recruited_count: 0, agent_percent: null })).toBe(false);
    expect(isAgent({})).toBe(false);
    expect(isAgent(null)).toBe(false);
  });

  it('поля агента есть только у нового сервера', () => {
    expect(supportsAgents({ id: 'p1', name: 'x' })).toBe(false);
    expect(supportsAgents({ id: 'p1', recruited_by_id: null })).toBe(true);
    expect(supportsAgents({ id: 'p1', agent_percent: null })).toBe(true);
  });

  it('города: по алфавиту, многоязычное имя', () => {
    const options = cityOptions([
      { id: 'c2', name: { ru: 'Углич', en: 'Uglich' } },
      { id: 'c1', name: 'Казань' },
      { name: 'без id' },
    ]);
    expect(options).toEqual([{ id: 'c1', label: 'Казань' }, { id: 'c2', label: 'Углич' }]);
    expect(cityOptions(undefined)).toEqual([]);
  });

  it('кандидаты в агенты — без самого партнёра; поиск без учёта регистра', () => {
    const options = agentOptions([
      { id: 'p1', name: 'Шереметьев Михаил' },
      { id: 'p2', name: 'Ерохин Виктор' },
      { id: 'p3', name: 'Музей' },
    ], 'p3');
    expect(options.map((item) => item.id)).toEqual(['p2', 'p1']);
    expect(filterOptions(options, 'шерем').map((item) => item.id)).toEqual(['p1']);
    expect(filterOptions(options, '  ')).toBe(options);
  });

  it('шлёт только изменённые поля', () => {
    const partner = { id: 'p2', city_id: 'c1', recruited_by_id: 'p1', agent_percent: '5.00', recruited_at: '2026-12-19T10:00:00Z' };
    expect(agentPatch(partner, agentValues(partner))).toEqual({});
    expect(agentPatch(partner, { ...agentValues(partner), agent_percent: '5' })).toEqual({ agent_percent: '5' });
    expect(agentPatch(partner, { ...agentValues(partner), agent_percent: '5,00' })).toEqual({});
    expect(agentPatch(partner, { ...agentValues(partner), recruited_by_id: '' })).toEqual({ recruited_by_id: null });
    expect(agentPatch(partner, { ...agentValues(partner), city_id: 'c9', agent_percent: '' }))
      .toEqual({ city_id: 'c9', agent_percent: null });
  });

  it('новый партнёр: пустые поля не шлём, заполненные — шлём', () => {
    expect(agentPatch(null, agentValues(null))).toEqual({});
    expect(agentPatch(null, { city_id: 'c1', recruited_by_id: 'p1', agent_percent: '' }))
      .toEqual({ city_id: 'c1', recruited_by_id: 'p1' });
  });

  it('проценты — с запятой', () => {
    expect(formatPercent('7.50')).toBe('7,50 %');
    expect(formatPercent(null)).toBe('');
  });

  it('подключённые — только этого агента (старый сервер фильтр не знает)', () => {
    const rows = [{ id: 'a', recruited_by_id: 'p1' }, { id: 'b', recruited_by_id: null }, { id: 'c', recruited_by_id: 'p9' }];
    expect(recruitedOf(rows, 'p1').map((row) => row.id)).toEqual(['a']);
  });

  it('listRecruited зовёт список с ?recruited_by=', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: [] });
    await partnersAdminAPI.listRecruited('p1');
    expect(get).toHaveBeenCalledWith('/partners/admin/partners/', { params: { recruited_by: 'p1' } });
  });
});
