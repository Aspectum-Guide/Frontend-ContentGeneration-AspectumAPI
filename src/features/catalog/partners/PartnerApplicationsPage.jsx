import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { StatusBadge } from '@aspectum/admin-ui-web';
import { partnersAdminAPI } from '../../../api/partners';
import Layout from '../../../components/Layout';
import { parseApiError } from '../../../utils/apiError';
import CatalogPageHeader from '../shared/components/CatalogPageHeader';
import FormErrorAlert from '../shared/components/FormErrorAlert';
import {
  APPLICATION_STATUSES,
  capabilitiesText,
  formatDate,
  legalFormLabel,
  requestListState,
} from './partnerFormat';
import { Pager, StatusTabs } from './RequestListControls';

const SMALL_BUTTON = 'px-2.5 py-1 text-xs font-medium rounded-md border border-aspectum-border bg-aspectum-surface hover:bg-aspectum-surface-muted disabled:opacity-50';
const INPUT = 'w-full px-2 py-1 border border-aspectum-border rounded-md text-sm focus:ring-2 focus:ring-aspectum-focus outline-none';

function ApplicationCard({ item, busy, note, onNote, onApprove, onReject }) {
  const info = APPLICATION_STATUSES[item.status] || { label: item.status, tone: 'neutral' };
  const kinds = capabilitiesText(item.kinds, { inline: true });
  const open = item.status === 'new';
  return (
    <div className="rounded-xl border border-aspectum-border bg-aspectum-surface p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-base font-semibold text-aspectum-text">{item.name}</span>
        <StatusBadge tone={info.tone}>{info.label}</StatusBadge>
        <span className="text-aspectum-text-subtle">от {formatDate(item.created_at, true)}</span>
      </div>
      <p className="mt-1 text-aspectum-text-subtle">
        {[
          legalFormLabel(item.legal_form),
          item.inn ? `ИНН ${item.inn}` : '',
          item.city,
        ].filter(Boolean).join(' · ')}
      </p>
      <p className="mt-1">Чем занимается: {kinds || 'не указано'}</p>
      <p className="mt-1 text-aspectum-text-subtle">
        {[
          item.user_email ? `Заявитель: ${item.user_email}` : '',
          item.contact ? `Контакт: ${item.contact}` : '',
        ].filter(Boolean).join(' · ')}
      </p>
      {item.comment && <p className="mt-1 whitespace-pre-wrap">Комментарий: {item.comment}</p>}
      {!open && (
        <p className="mt-1 text-aspectum-text-subtle">
          {info.label} {formatDate(item.processed_at, true)}
          {item.processed_by_email ? ` · ${item.processed_by_email}` : ''}
          {item.note ? ` · Ответ: ${item.note}` : ''}
          {item.partner_id ? (
            <>
              {' · '}
              <Link to={`/catalog/partners/${item.partner_id}`} className="text-aspectum-primary hover:underline">
                {item.partner_name || 'карточка партнёра'}
              </Link>
            </>
          ) : null}
        </p>
      )}
      {open && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button type="button" className={SMALL_BUTTON} disabled={busy} onClick={onApprove}>Одобрить</button>
          <input
            className={`${INPUT} max-w-sm`}
            placeholder="Причина отказа (заявитель увидит её в кабинете)"
            value={note}
            onChange={(e) => onNote(e.target.value)}
            maxLength={500}
          />
          <button type="button" className={SMALL_BUTTON} disabled={busy} onClick={onReject}>Отклонить</button>
        </div>
      )}
    </div>
  );
}

/**
 * «Заявки на организацию»: пользователь кабинета просит завести ещё одну
 * организацию. Одобряем — сервер заводит партнёра с типом из заявки, заявитель
 * становится владельцем; отклоняем — с причиной, её видно в кабинете.
 */
export default function PartnerApplicationsPage() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? 'new';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const [list, setList] = useState(requestListState(null));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [notes, setNotes] = useState({});
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await partnersAdminAPI.applications({ ...(status ? { status } : {}), page });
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

  const approve = async (item) => {
    if (!window.confirm(`Завести партнёра «${item.name}»? ${item.user_email || 'Заявитель'} станет его владельцем.`)) return;
    try {
      setBusyId(item.id);
      setError(null);
      const response = await partnersAdminAPI.approveApplication(item.id);
      setNotice({ name: response?.data?.partner_name || item.name, partnerId: response?.data?.partner_id });
      await load();
    } catch (err) {
      setError(parseApiError(err, 'Не удалось одобрить заявку'));
    } finally {
      setBusyId(null);
    }
  };

  const reject = async (item) => {
    const note = (notes[item.id] || '').trim();
    if (!note) {
      setError('Напишите причину отказа — заявитель увидит её в кабинете.');
      return;
    }
    try {
      setBusyId(item.id);
      setError(null);
      await partnersAdminAPI.rejectApplication(item.id, note);
      setNotes((prev) => ({ ...prev, [item.id]: '' }));
      await load();
    } catch (err) {
      setError(parseApiError(err, 'Не удалось отклонить заявку'));
    } finally {
      setBusyId(null);
    }
  };

  const tabs = [
    { value: 'new', label: 'Новые', count: list.counts.new },
    { value: 'approved', label: 'Одобренные' },
    { value: 'rejected', label: 'Отклонённые' },
    { value: '', label: 'Все' },
  ];

  return (
    <Layout>
      <CatalogPageHeader
        title="Заявки на организацию"
        description="Пользователи кабинета просят завести ещё одну организацию. При одобрении заводится партнёр с указанным типом, заявитель становится владельцем."
      />
      <StatusTabs tabs={tabs} value={status} onChange={(value) => go({ status: value, page: 1 })} />
      {notice && (
        <div className="mb-3 rounded-lg border border-aspectum-border bg-aspectum-surface-muted px-3 py-2 text-sm">
          Партнёр «{notice.name}» заведён.{' '}
          {notice.partnerId ? (
            <Link to={`/catalog/partners/${notice.partnerId}`} className="font-medium text-aspectum-primary hover:underline">
              Открыть карточку и задать условия
            </Link>
          ) : null}
        </div>
      )}
      <FormErrorAlert message={error} />
      {loading ? (
        <p className="p-6 text-sm text-aspectum-text-subtle">Загружаем…</p>
      ) : list.results.length ? (
        <div className="space-y-3">
          {list.results.map((item) => (
            <ApplicationCard
              key={item.id}
              item={item}
              busy={busyId === item.id}
              note={notes[item.id] || ''}
              onNote={(value) => setNotes((prev) => ({ ...prev, [item.id]: value }))}
              onApprove={() => approve(item)}
              onReject={() => reject(item)}
            />
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-aspectum-border bg-aspectum-surface p-6 text-sm text-aspectum-text-subtle">
          {status === 'new' ? 'Новых заявок нет.' : 'Заявок нет.'}
        </p>
      )}
      <Pager page={list.page} pageSize={list.pageSize} count={list.count} onPage={(next) => go({ page: next })} />
    </Layout>
  );
}
