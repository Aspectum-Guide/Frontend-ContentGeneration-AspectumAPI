import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { StatusBadge } from '@aspectum/admin-ui-web';
import { partnersAdminAPI } from '../../../api/partners';
import Layout from '../../../components/Layout';
import { parseApiError } from '../../../utils/apiError';
import CatalogPageHeader from '../shared/components/CatalogPageHeader';
import FormErrorAlert from '../shared/components/FormErrorAlert';
import { INTEGRATION_STATUSES, formatDate, requestListState } from './partnerFormat';
import { Pager, StatusTabs } from './RequestListControls';

const SMALL_BUTTON = 'px-2.5 py-1 text-xs font-medium rounded-md border border-aspectum-border bg-aspectum-surface hover:bg-aspectum-surface-muted disabled:opacity-50';
const INPUT = 'w-full px-2 py-1 border border-aspectum-border rounded-md text-sm focus:ring-2 focus:ring-aspectum-focus outline-none';

function RequestCard({ item, busy, onSave }) {
  const [status, setStatus] = useState(item.status);
  const [note, setNote] = useState(item.note || '');
  const info = INTEGRATION_STATUSES[item.status] || { label: item.status, tone: 'neutral' };
  const changed = status !== item.status || note.trim() !== (item.note || '');

  return (
    <div className="rounded-xl border border-aspectum-border bg-aspectum-surface p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-base font-semibold text-aspectum-text">{item.system}</span>
        <StatusBadge tone={info.tone}>{info.label}</StatusBadge>
        <Link to={`/catalog/partners/${item.partner_id}`} className="text-aspectum-primary hover:underline">
          {item.partner_name || 'партнёр'}
        </Link>
        <span className="text-aspectum-text-subtle">от {formatDate(item.created_at, true)}</span>
      </div>
      <p className="mt-1 text-aspectum-text-subtle">
        {[
          item.contact ? `Контакт: ${item.contact}` : '',
          item.created_by_email ? `Оставил: ${item.created_by_email}` : '',
        ].filter(Boolean).join(' · ')}
      </p>
      {item.comment && <p className="mt-1 whitespace-pre-wrap">Комментарий партнёра: {item.comment}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <select
          aria-label="Статус заявки"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="px-2 py-1 border border-aspectum-border rounded-md text-sm"
        >
          {Object.entries(INTEGRATION_STATUSES).map(([value, option]) => (
            <option key={value} value={value}>{option.label}</option>
          ))}
        </select>
        <input
          className={`${INPUT} max-w-md`}
          placeholder="Ответ партнёру (он увидит его в кабинете)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={500}
        />
        <button
          type="button"
          className={SMALL_BUTTON}
          disabled={busy || !changed}
          onClick={() => onSave(item, { status, note: note.trim() })}
        >
          Сохранить
        </button>
      </div>
    </div>
  );
}

/**
 * «Заявки на подключение»: партнёр просит подключить его систему бронирования
 * (раздел «Бронирование» кабинета). Подключаем сами, здесь — статус заявки и
 * ответ партнёру, он видит их в кабинете.
 */
export default function IntegrationRequestsPage() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? 'open';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const [list, setList] = useState(requestListState(null));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await partnersAdminAPI.integrationRequests({ ...(status ? { status } : {}), page });
      setList(requestListState(response?.data));
    } catch (err) {
      setError(parseApiError(err, 'Не удалось загрузить заявки'));
      setList(requestListState(null));
    } finally {
      setLoading(false);
    }
  }, [status, page]);

  useEffect(() => {
    load();
  }, [load]);

  const go = (next) => setParams({ ...(next.status !== undefined ? { status: next.status } : { status }), ...(next.page > 1 ? { page: String(next.page) } : {}) });

  const save = async (item, body) => {
    try {
      setBusyId(item.id);
      setError(null);
      await partnersAdminAPI.updateIntegrationRequest(item.id, body);
      await load();
    } catch (err) {
      setError(parseApiError(err, 'Не удалось сохранить заявку'));
    } finally {
      setBusyId(null);
    }
  };

  const openCount = (Number(list.counts.new) || 0) + (Number(list.counts.in_progress) || 0);
  const tabs = [
    { value: 'open', label: 'Открытые', count: openCount },
    { value: 'connected', label: 'Подключено' },
    { value: 'declined', label: 'Не подключаем' },
    { value: '', label: 'Все' },
  ];

  return (
    <Layout>
      <CatalogPageHeader
        title="Заявки на подключение"
        description="Партнёры просят подключить их систему бронирования. Подключаем сами; статус и ответ партнёр видит в кабинете, в разделе «Бронирование»."
      />
      <StatusTabs tabs={tabs} value={status} onChange={(value) => go({ status: value, page: 1 })} />
      <FormErrorAlert message={error} />
      {loading ? (
        <p className="p-6 text-sm text-aspectum-text-subtle">Загружаем…</p>
      ) : list.results.length ? (
        <div className="space-y-3">
          {list.results.map((item) => (
            <RequestCard key={`${item.id}-${item.status}-${item.note}`} item={item} busy={busyId === item.id} onSave={save} />
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-aspectum-border bg-aspectum-surface p-6 text-sm text-aspectum-text-subtle">
          {status === 'open' ? 'Открытых заявок нет.' : 'Заявок нет.'}
        </p>
      )}
      <Pager page={list.page} pageSize={list.pageSize} count={list.count} onPage={(next) => go({ page: next })} />
    </Layout>
  );
}
