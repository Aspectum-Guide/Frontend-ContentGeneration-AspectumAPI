import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { partnerModerationAPI, partnersAdminAPI, partnerThreadsAPI, partnerToursAdminAPI } from '../../../api/partners';
import Layout from '../../../components/Layout';
import { parseApiError } from '../../../utils/apiError';
import CatalogPageHeader from '../shared/components/CatalogPageHeader';
import { KIND_LABELS, THREAD_LABELS, queueItemPath, sortQueue, threadPath, unitLabel } from './moderation';
import { TOUR_STATUSES, formatDate, pickText } from './tourFormat';

/**
 * «Поставщики»: всё, что прислали партнёры из кабинета. Сверху — общая
 * очередь «На модерации» (экскурсии, входные билеты, страницы партнёров и
 * правки гидов вместе, старые заявки первыми), «Сообщения партнёров» (нити,
 * где последнее слово за партнёром), ниже — все предложения и папки по
 * организациям. Модератор открывает заявку, видит «было → стало»,
 * привязывает к городу, местам и тегам и публикует или возвращает с
 * комментарием; может и завести экскурсию за партнёра. Без модерации на
 * платформе ничего не меняется.
 */
export default function SuppliersPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const partnerFilter = params.get('partner') || '';
  const threadsView = !partnerFilter && params.get('threads') === '1';
  const queueOnly = !partnerFilter && !threadsView && params.get('all') !== '1';
  const [rows, setRows] = useState([]);
  const [partners, setPartners] = useState([]);
  const [queue, setQueue] = useState(0);
  const [queueItems, setQueueItems] = useState([]);
  const [allPartners, setAllPartners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [creatingFor, setCreatingFor] = useState('');
  const [threads, setThreads] = useState(null);
  const [unanswered, setUnanswered] = useState(0);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const query = partnerFilter ? { partner: partnerFilter } : queueOnly ? { status: 'submitted' } : {};
      const [response, moderation, open] = await Promise.all([
        partnerToursAdminAPI.list(query),
        partnerModerationAPI.queue({ status: 'submitted' }).catch(() => null),
        // Старый сервер без переписки — папки «Сообщения партнёров» нет.
        partnerThreadsAPI.list({ unanswered: 1 }).catch(() => null),
      ]);
      setThreads(Array.isArray(open?.data?.results) ? open.data.results : null);
      setUnanswered(open?.data?.unanswered || 0);
      const data = response?.data || {};
      setRows(Array.isArray(data.results) ? data.results : []);
      setPartners(Array.isArray(data.partners) ? data.partners : []);
      const items = Array.isArray(moderation?.data?.results) ? moderation.data.results : null;
      // Старый сервер без общей очереди — только экскурсии, как раньше.
      setQueueItems(items ? sortQueue(items) : null);
      setQueue(items ? items.length : data.queue || 0);
    } catch (err) {
      setError(parseApiError(err, 'Не удалось загрузить экскурсии поставщиков'));
    } finally {
      setLoading(false);
    }
  }, [partnerFilter, queueOnly]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    partnersAdminAPI
      .list()
      .then((r) => {
        const data = r?.data;
        setAllPartners(Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : []);
      })
      .catch(() => setAllPartners([]));
  }, []);

  const createFor = async () => {
    if (!creatingFor) return;
    try {
      const response = await partnerToursAdminAPI.create(creatingFor, {});
      navigate(`/catalog/suppliers/${response.data.id}`);
    } catch (err) {
      setError(parseApiError(err, 'Не удалось завести экскурсию'));
    }
  };

  const folder = (active, label, count, onClick, accent = false) => (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left text-sm ${
        active ? 'bg-aspectum-primary-muted text-aspectum-primary-hover font-semibold' : 'hover:bg-gray-100 text-gray-800'
      }`}
    >
      <span className="truncate">{label}</span>
      {count ? (
        <span className={`text-xs px-2 py-0.5 rounded-full ${accent ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-700'}`}>
          {count}
        </span>
      ) : null}
    </button>
  );

  return (
    <Layout>
      <CatalogPageHeader
        title="Поставщики"
        description="Что прислали партнёры из кабинета: экскурсии, входные билеты, страницы партнёров и гиды — модерация, «было → стало», публикация, переписка."
      />
      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-4">
        <aside className="bg-white rounded-xl border border-gray-200 p-3 space-y-1 h-fit">
          {folder(queueOnly, 'На модерации', queue, () => setParams({}), true)}
          {threads
            ? folder(threadsView, 'Сообщения партнёров', unanswered, () => setParams({ threads: '1' }), true)
            : null}
          {folder(!queueOnly && !threadsView && !partnerFilter, 'Все предложения', null, () => setParams({ all: '1' }))}
          <div className="pt-2 mt-2 border-t border-gray-100 text-xs uppercase tracking-wide text-gray-400 px-3">
            Партнёры
          </div>
          {partners.map((partner) =>
            folder(
              partnerFilter === partner.id,
              partner.name,
              partner.submitted || partner.total,
              () => setParams({ partner: partner.id }),
              Boolean(partner.submitted)
            )
          )}
          {!partners.length && <p className="px-3 py-2 text-sm text-gray-400">Заявок ещё не было</p>}
        </aside>

        <section className="space-y-3">
          <div className="bg-white rounded-xl border border-gray-200 p-3 flex flex-wrap items-center gap-2">
            <span className="text-sm text-gray-700">Завести экскурсию за партнёра:</span>
            <select
              value={creatingFor}
              onChange={(e) => setCreatingFor(e.target.value)}
              className="text-sm border border-gray-300 rounded-lg px-2 py-1.5"
            >
              <option value="">— выберите партнёра —</option>
              {allPartners.map((partner) => (
                <option key={partner.id} value={partner.id}>
                  {partner.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!creatingFor}
              onClick={createFor}
              className="text-sm px-3 py-1.5 rounded-lg bg-aspectum-primary text-white disabled:opacity-40"
            >
              Завести
            </button>
          </div>

          {error && <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>}
          {loading ? (
            <div className="p-6 text-sm text-gray-500">Загружаем…</div>
          ) : threadsView ? (
            <PartnerThreads items={threads || []} onOpen={(thread) => navigate(threadPath(thread))} />
          ) : queueOnly && queueItems ? (
            <ModerationQueue items={queueItems} onOpen={(item) => navigate(queueItemPath(item))} />
          ) : rows.length ? (
            <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
              {rows.map((row) => {
                const status = TOUR_STATUSES[row.status] || { label: row.status, className: 'bg-gray-100' };
                return (
                  <button
                    type="button"
                    key={row.id}
                    onClick={() => navigate(`/catalog/suppliers/${row.id}`)}
                    className="w-full flex items-center gap-3 p-3 text-left hover:bg-gray-50"
                  >
                    <div className="w-24 h-16 rounded-lg bg-gray-100 overflow-hidden flex-shrink-0">
                      {row.cover_url ? <img src={row.cover_url} alt="" className="w-full h-full object-cover" /> : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-gray-900 truncate">
                        {pickText(row.title) || 'Без названия'}
                      </div>
                      <div className="text-xs text-gray-500">
                        {row.kind && row.kind !== 'tour' ? `${KIND_LABELS[row.kind] || row.kind} · ` : ''}
                        {row.partner_name || ''}
                        {row.submitted_at ? ` · отправлена ${formatDate(row.submitted_at)}` : ''}
                        {row.created_by_staff ? ' · заведена модератором' : ''}
                        {row.has_live && row.changed_units?.length && row.status !== 'published' ? ' · есть правки' : ''}
                      </div>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${status.className}`}>{status.label}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-gray-200 p-6 text-sm text-gray-500">
              {queueOnly ? 'Новых заявок нет.' : 'Предложений нет.'}
            </div>
          )}
        </section>
      </div>
    </Layout>
  );
}

/** Общая очередь: предложения и страницы партнёров вместе, старые первыми. */
export function ModerationQueue({ items, onOpen }) {
  if (!items.length) {
    return <div className="bg-white rounded-xl border border-gray-200 p-6 text-sm text-gray-500">Новых заявок нет.</div>;
  }
  return (
    <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
      {items.map((item) => {
        const changed = [...new Set((item.changed_units || []).map((unit) => unitLabel(unit).toLowerCase()))];
        return (
          <button
            type="button"
            key={`${item.type}-${item.id}`}
            onClick={() => onOpen(item)}
            className="w-full flex items-center gap-3 p-3 text-left hover:bg-gray-50"
          >
            <div className="w-24 h-16 rounded-lg bg-gray-100 overflow-hidden flex-shrink-0 flex items-center justify-center text-xs text-gray-400">
              {item.cover_url ? (
                <img src={item.cover_url} alt="" className="w-full h-full object-cover" />
              ) : item.type === 'page' ? (
                'страница'
              ) : item.type === 'guide' ? (
                'гид'
              ) : null}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[11px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-700 flex-shrink-0">
                  {KIND_LABELS[item.kind] || KIND_LABELS[item.type] || item.kind}
                </span>
                <span className="text-sm font-semibold text-gray-900 truncate">
                  {item.type === 'page' ? item.partner_name : pickText(item.title) || 'Без названия'}
                </span>
              </div>
              <div className="text-xs text-gray-500 truncate">
                {item.partner_name}
                {item.submitted_at ? ` · ${formatDate(item.submitted_at)}` : ''}
                {item.is_update && changed.length ? ` · ${changed.join(', ')}` : ''}
              </div>
            </div>
            <span
              className={`text-xs px-2 py-0.5 rounded-full flex-shrink-0 ${
                item.is_update ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-700'
              }`}
            >
              {item.is_update ? 'правка' : 'новое'}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Нити переписки, где последнее слово за партнёром: свежие сверху. */
export function PartnerThreads({ items, onOpen }) {
  if (!items.length) {
    return <div className="bg-white rounded-xl border border-gray-200 p-6 text-sm text-gray-500">Все сообщения партнёров отвечены.</div>;
  }
  return (
    <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
      {items.map((thread) => (
        <button
          type="button"
          key={`${thread.type}-${thread.id}-${thread.partner_id}`}
          onClick={() => onOpen(thread)}
          className="w-full flex items-start gap-3 p-3 text-left hover:bg-gray-50"
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-700 flex-shrink-0">
                {THREAD_LABELS[thread.type] || thread.type}
              </span>
              <span className="text-sm font-semibold text-gray-900 truncate">{thread.title || thread.partner_name}</span>
            </div>
            <div className="text-xs text-gray-500 truncate">
              {thread.partner_name}
              {thread.last_at ? ` · ${formatDate(thread.last_at)}` : ''}
            </div>
            {thread.last_text ? <div className="text-sm text-gray-700 line-clamp-2 mt-0.5">{thread.last_text}</div> : null}
          </div>
          {thread.unread ? (
            <span className="text-xs px-2 py-0.5 rounded-full bg-blue-600 text-white flex-shrink-0">{thread.unread}</span>
          ) : null}
        </button>
      ))}
    </div>
  );
}
