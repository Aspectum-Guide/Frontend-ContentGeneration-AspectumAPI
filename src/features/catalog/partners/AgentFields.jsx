import { useEffect, useMemo, useState } from 'react';
import { partnersAdminAPI } from '../../../api/partners';
import { Field, TextInput } from '../../../components/ui/FormField';
import { eventsCatalogAPI } from '../events/api';
import { normalizeListResponse } from '../shared/normalize';
import { agentOptions, cityOptions, filterOptions } from './agent';
import { formatDate } from './partnerFormat';

const SELECT_CLASS = 'w-full px-3 py-2 border border-aspectum-border rounded-lg text-sm focus:ring-2 focus:ring-aspectum-focus outline-none';

/** Выбор агента с поиском: поле ввода + список совпадений. */
export function AgentSelect({ options, value, onChange, since }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const chosen = options.find((item) => item.id === value);
  const matches = filterOptions(options, query).slice(0, 20);

  if (chosen && !open) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium text-aspectum-text">{chosen.label}</span>
        {since ? <span className="text-xs text-aspectum-text-subtle">с {formatDate(since)}</span> : null}
        <button type="button" className="text-xs text-aspectum-primary hover:underline" onClick={() => setOpen(true)}>Сменить</button>
        <button type="button" className="text-xs text-aspectum-danger hover:underline" onClick={() => onChange('')}>Убрать</button>
      </div>
    );
  }
  return (
    <div className="space-y-1">
      <TextInput
        value={query}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        placeholder={value ? 'Найти другого агента…' : 'Начните вводить название партнёра…'}
        aria-label="Агент"
      />
      {open && (
        <ul className="max-h-48 overflow-auto rounded-lg border border-aspectum-border bg-aspectum-surface text-sm" role="listbox">
          {matches.length ? matches.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                role="option"
                aria-selected={item.id === value}
                className="w-full px-3 py-1.5 text-left hover:bg-aspectum-surface-muted"
                onClick={() => { onChange(item.id); setQuery(''); setOpen(false); }}
              >
                {item.label}
              </button>
            </li>
          )) : <li className="px-3 py-1.5 text-aspectum-text-muted">Не нашли</li>}
          {value ? (
            <li>
              <button type="button" className="w-full px-3 py-1.5 text-left text-aspectum-text-subtle hover:bg-aspectum-surface-muted" onClick={() => { setQuery(''); setOpen(false); }}>
                Оставить как было
              </button>
            </li>
          ) : null}
        </ul>
      )}
    </div>
  );
}

/** Город партнёра, кто его подключил и процент агента — блок формы карточки. */
export default function AgentFields({ open, partner, values, onChange }) {
  const [cities, setCities] = useState(null);
  const [partners, setPartners] = useState(null);

  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    eventsCatalogAPI.listCities({ page_size: 1000, limit: 1000 })
      .then((r) => { if (alive) setCities(normalizeListResponse(r?.data, ['data', 'results'])); })
      .catch(() => { if (alive) setCities([]); });
    partnersAdminAPI.list()
      .then((r) => {
        const data = r?.data;
        if (alive) setPartners(Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : []);
      })
      .catch(() => { if (alive) setPartners([]); });
    return () => { alive = false; };
  }, [open]);

  const cityList = useMemo(() => cityOptions(cities), [cities]);
  const agents = useMemo(() => agentOptions(partners, partner?.id), [partners, partner?.id]);
  const set = (key) => (value) => onChange({ ...values, [key]: value });
  const sameAgent = values.recruited_by_id && values.recruited_by_id === String(partner?.recruited_by_id || '');

  return (
    <div className="space-y-3 rounded-lg border border-aspectum-border p-3">
      <div className="text-sm font-semibold text-aspectum-text">Город и агент</div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Field label="Город" hint="Для разбивки по городам у агента">
          <select aria-label="Город" value={values.city_id} onChange={(e) => set('city_id')(e.target.value)} className={SELECT_CLASS} disabled={!cities}>
            <option value="">{cities ? 'Не указан' : 'Загружаем…'}</option>
            {cityList.map((city) => <option key={city.id} value={city.id}>{city.label}</option>)}
            {values.city_id && cities && !cityList.some((city) => city.id === values.city_id) ? (
              <option value={values.city_id}>{partner?.city_name || values.city_id.slice(0, 8)}</option>
            ) : null}
          </select>
        </Field>
        <Field label="Подключил (агент)" hint="Партнёр, который привёл этого партнёра">
          {partners ? (
            <AgentSelect
              options={agents}
              value={values.recruited_by_id}
              onChange={set('recruited_by_id')}
              since={sameAgent ? partner?.recruited_at : null}
            />
          ) : (
            <span className="text-sm text-aspectum-text-muted">Загружаем…</span>
          )}
        </Field>
        <Field
          label="Комиссия агента, % от нашей выручки"
          hint="С покупок клиентов партнёров, которых он подключил: от суммы покупки за вычетом комиссии самого партнёра. Бессрочно. Пусто — не начисляется."
        >
          <TextInput
            type="number"
            min={0}
            max={100}
            step="0.01"
            value={values.agent_percent}
            onChange={(e) => set('agent_percent')(e.target.value)}
          />
        </Field>
      </div>
    </div>
  );
}
