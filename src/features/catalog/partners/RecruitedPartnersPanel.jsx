import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '@aspectum/admin-ui-web';
import { partnersAdminAPI } from '../../../api/partners';
import { parseApiError } from '../../../utils/apiError';
import FormErrorAlert from '../shared/components/FormErrorAlert';
import { formatPercent, recruitedOf } from './agent';
import { formatDate, PARTNER_STATUSES } from './partnerFormat';

/** Блок карточки агента: партнёры, которых он подключил, с разбивкой по городам. */
export default function RecruitedPartnersPanel({ agent }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    setError(null);
    partnersAdminAPI.listRecruited(agent.id)
      .then((r) => {
        const data = r?.data;
        const list = Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : [];
        if (alive) setRows(recruitedOf(list, agent.id));
      })
      .catch((err) => {
        if (alive) {
          setRows([]);
          setError(parseApiError(err, 'Не удалось загрузить подключённых партнёров'));
        }
      });
    return () => { alive = false; };
  }, [agent.id]);

  const byCity = (rows || []).reduce((acc, row) => {
    const city = row.city_name || 'Без города';
    acc[city] = (acc[city] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="mb-4 rounded-xl border border-aspectum-border bg-aspectum-surface p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="text-sm font-semibold text-aspectum-text">Подключённые партнёры</div>
        <div className="text-xs text-aspectum-text-subtle">
          Агент получает {agent.agent_percent !== null && agent.agent_percent !== undefined && agent.agent_percent !== ''
            ? `${formatPercent(agent.agent_percent)} от нашей выручки с их продаж, бессрочно`
            : 'процент не задан — начислений нет'}
        </div>
      </div>
      <FormErrorAlert message={error} />
      {rows === null ? (
        <p className="mt-2 text-sm text-aspectum-text-muted">Загружаем…</p>
      ) : rows.length === 0 ? (
        <p className="mt-2 text-sm text-aspectum-text-muted">Пока никого. Привяжите партнёра к агенту в его карточке: «Изменить» → «Подключил (агент)».</p>
      ) : (
        <>
          <div className="mt-2 flex flex-wrap gap-2 text-xs text-aspectum-text-subtle">
            {Object.entries(byCity).sort(([a], [b]) => a.localeCompare(b, 'ru')).map(([city, count]) => (
              <span key={city} className="rounded-md bg-aspectum-surface-subtle px-2 py-0.5">{city}: {count}</span>
            ))}
          </div>
          <table className="mt-3 w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-aspectum-text-subtle">
                <th className="py-1 pr-3 font-medium">Партнёр</th>
                <th className="py-1 pr-3 font-medium">Город</th>
                <th className="py-1 pr-3 font-medium">Статус</th>
                <th className="py-1 font-medium">Подключён</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-aspectum-border">
                  <td className="py-1.5 pr-3">
                    <Link to={`/catalog/partners/${row.id}`} className="text-aspectum-primary hover:underline">{row.name}</Link>
                  </td>
                  <td className="py-1.5 pr-3 text-aspectum-text-subtle">{row.city_name || '—'}</td>
                  <td className="py-1.5 pr-3">
                    <StatusBadge tone={row.status === 'active' ? 'success' : 'neutral'}>
                      {PARTNER_STATUSES.find((item) => item.value === row.status)?.label || row.status}
                    </StatusBadge>
                  </td>
                  <td className="py-1.5 tabular-nums text-aspectum-text-subtle">{formatDate(row.recruited_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
