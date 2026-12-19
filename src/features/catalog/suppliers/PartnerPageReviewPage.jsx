import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { partnerPagesAdminAPI } from '../../../api/partners';
import Layout from '../../../components/Layout';
import { parseApiError } from '../../../utils/apiError';
import MergeHistory from './MergeHistory';
import ModerationDiff from './ModerationDiff';
import PreviewPanel from './PreviewPanel';
import ReviewThread from './ReviewThread';
import {
  buildPreviewMessage,
  errorCode,
  errorUnits,
  moderationErrorText,
  resolutionsFor,
  unitLabel,
  unresolvedConflicts,
} from './moderation';
import { TEXT_LANGS, TOUR_STATUSES, formatDate, setText } from './tourFormat';

const input = 'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm';

function Box({ title, children }) {
  return (
    <section className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
      <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
      {children}
    </section>
  );
}

/**
 * Страница партнёра на модерации: описание, логотип, обложка, фото и места.
 * «Было → стало» с выбором версии при конфликте, правка модератором,
 * «Опубликовать» / «Вернуть с комментарием», история с откатом, предпросмотр.
 */
export default function PartnerPageReviewPage() {
  const { partnerId } = useParams();
  const [page, setPage] = useState(null);
  const [data, setData] = useState(null);
  const [places, setPlaces] = useState([]);
  const [lang, setLang] = useState('ru');
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [comment, setComment] = useState('');
  const [diff, setDiff] = useState(null);
  const [resolutions, setResolutions] = useState({});
  const [highlight, setHighlight] = useState([]);
  const [historyVersion, setHistoryVersion] = useState(0);
  const [preview, setPreview] = useState(false);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState([]);

  const apply = useCallback((payload) => {
    setPage(payload);
    setData(payload.data || {});
    setPlaces(payload.places || []);
    if (payload.diff) setDiff(payload.diff);
    setDirty(false);
  }, []);

  const load = useCallback(async () => {
    try {
      setError(null);
      const response = await partnerPagesAdminAPI.get(partnerId);
      apply(response.data);
      if (!response.data?.diff) setDiff(null);
    } catch (err) {
      setError(parseApiError(err, 'Не удалось загрузить страницу партнёра'));
    }
  }, [apply, partnerId]);

  useEffect(() => {
    load();
  }, [load]);

  // Подбор мест каталога (поиск от двух букв).
  useEffect(() => {
    if (query.trim().length < 2) {
      setFound([]);
      return undefined;
    }
    const timer = setTimeout(() => {
      partnerPagesAdminAPI
        .searchPlaces(partnerId, query.trim(), lang)
        .then((r) => setFound(Array.isArray(r?.data?.results) ? r.data.results : []))
        .catch(() => setFound([]));
    }, 300);
    return () => clearTimeout(timer);
  }, [query, partnerId, lang]);

  const photoMeta = useMemo(() => ({ ...(diff?.photo_meta || {}), ...(page?.photo_meta || {}) }), [diff, page?.photo_meta]);
  const placeNames = useMemo(() => Object.fromEntries(places.map((p) => [p.id, p.title])), [places]);

  const update = (patch) => {
    setData((current) => patch(current || {}));
    setDirty(true);
  };

  const run = async (fn, okText) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await fn();
      await load();
      if (okText) setNotice(okText);
      setHighlight([]);
      setHistoryVersion((v) => v + 1);
      return true;
    } catch (err) {
      setError(moderationErrorText(err));
      if (errorCode(err) === 'conflicts') {
        setHighlight(errorUnits(err));
        load();
      }
      return false;
    } finally {
      setBusy(false);
    }
  };

  const save = () => run(() => partnerPagesAdminAPI.update(partnerId, data), 'Сохранено');

  const approve = async () => {
    const open = unresolvedConflicts(diff?.rows, resolutions);
    if (open.length) {
      setHighlight(open);
      setError(`Выберите версию в конфликтах: ${open.map(unitLabel).join(', ')}.`);
      return;
    }
    const resolved = resolutionsFor(diff?.rows, resolutions);
    const ok = await run(async () => {
      if (dirty) await partnerPagesAdminAPI.update(partnerId, data);
      return partnerPagesAdminAPI.approve(partnerId, Object.keys(resolved).length ? { resolutions: resolved } : {});
    }, 'Страница опубликована');
    if (ok) setResolutions({});
  };

  if (!data) {
    return (
      <Layout>
        <div className="p-6 text-sm text-gray-500">{error || 'Загружаем…'}</div>
      </Layout>
    );
  }

  const status = TOUR_STATUSES[page.status] || { label: page.status, className: 'bg-gray-100' };
  const canDecide = page.has_draft && ['submitted', 'draft', 'changes_requested'].includes(page.status);
  const photoUrl = (id) => photoMeta[id]?.preview_url || photoMeta[id]?.url;
  const photoIds = data.photo_ids || [];

  return (
    <Layout>
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <Link to="/catalog/suppliers" className="text-sm text-gray-500 hover:text-gray-900">
          ← Поставщики
        </Link>
        <h1 className="text-xl font-semibold text-gray-900 flex-1 min-w-0 truncate">Страница партнёра: {page.partner_name}</h1>
        <span className={`text-xs px-2 py-0.5 rounded-full ${status.className}`}>{status.label}</span>
        <button type="button" onClick={() => setPreview(true)} className="text-sm px-3 py-1.5 rounded-lg border border-gray-300 bg-white">
          Предпросмотр
        </button>
      </div>
      {preview && (
        <PreviewPanel
          kind="page"
          lang={lang}
          onClose={() => setPreview(false)}
          message={buildPreviewMessage({
            kind: 'page',
            lang,
            card: data,
            photoMeta,
            partner: { id: page.partner_id, name: page.partner_name },
            places,
          })}
        />
      )}

      {error && <div className="mb-3 p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>}
      {notice && <div className="mb-3 p-3 rounded-lg bg-green-50 text-green-700 text-sm">{notice}</div>}
      {!page.has_draft && (
        <div className="mb-3 p-3 rounded-lg bg-gray-50 text-gray-600 text-sm">
          Партнёр ничего не присылал — ниже страница, как она сейчас на сайте.
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-4">
        <div className="space-y-4">
          <ModerationDiff
            diff={diff}
            photoMeta={photoMeta}
            ctx={{ lang, placeName: (id) => placeNames[id] }}
            resolutions={resolutions}
            highlight={highlight}
            onResolve={(unit, choice) => {
              setResolutions((prev) => ({ ...prev, [unit]: choice }));
              setHighlight((prev) => prev.filter((u) => u !== unit));
            }}
          />

          <div className="flex flex-wrap gap-2">
            {TEXT_LANGS.map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => setLang(item.code)}
                className={`text-xs px-3 py-1.5 rounded-full border ${
                  lang === item.code ? 'bg-aspectum-primary text-white border-aspectum-primary' : 'bg-white border-gray-300 text-gray-700'
                }`}
              >
                {item.label}
                {data.description?.[item.code] ? '' : ' · пусто'}
              </button>
            ))}
          </div>

          <Box title="Описание">
            <textarea
              rows={6}
              className={input}
              value={data.description?.[lang] || ''}
              onChange={(e) => update((d) => ({ ...d, description: setText(d.description, lang, e.target.value) }))}
            />
          </Box>

          <Box title="Логотип, обложка и фото">
            <div className="flex flex-wrap gap-4">
              {[
                ['logo_id', 'Логотип'],
                ['cover_id', 'Обложка'],
              ].map(([key, title]) => (
                <div key={key} className="space-y-1">
                  <div className="text-xs text-gray-500">{title}</div>
                  <div className="w-32 h-24 rounded-lg bg-gray-100 overflow-hidden">
                    {data[key] && photoUrl(data[key]) ? <img src={photoUrl(data[key])} alt="" className="w-full h-full object-cover" /> : null}
                  </div>
                  {data[key] ? (
                    <button type="button" className="text-xs text-red-600" onClick={() => update((d) => ({ ...d, [key]: null }))}>
                      убрать
                    </button>
                  ) : (
                    <div className="text-xs text-gray-400">нет</div>
                  )}
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {photoIds.map((id) => (
                <div key={id} className="relative w-28 h-20 rounded-lg bg-gray-100 overflow-hidden">
                  {photoUrl(id) ? <img src={photoUrl(id)} alt="" className="w-full h-full object-cover" /> : null}
                  <button
                    type="button"
                    title="Убрать фото"
                    onClick={() => update((d) => ({ ...d, photo_ids: (d.photo_ids || []).filter((pid) => pid !== id) }))}
                    className="absolute right-1 top-1 text-xs px-1.5 rounded bg-white/90 text-red-600"
                  >
                    ×
                  </button>
                </div>
              ))}
              {!photoIds.length && <div className="text-xs text-gray-400">Фото нет.</div>}
            </div>
          </Box>

          <Box title="Места на странице">
            <ul className="divide-y divide-gray-100">
              {places.map((place) => (
                <li key={place.id} className="flex items-center gap-3 py-2">
                  <div className="w-14 h-10 rounded bg-gray-100 overflow-hidden flex-shrink-0">
                    {place.image_url ? <img src={place.image_url} alt="" className="w-full h-full object-cover" /> : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm text-gray-900 truncate">{place.title}</div>
                    <div className="text-xs text-gray-500">
                      {place.city}
                      {place.is_show === false ? ' · скрыто в каталоге' : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="text-xs text-red-600"
                    onClick={() => {
                      setPlaces((prev) => prev.filter((p) => p.id !== place.id));
                      update((d) => ({ ...d, place_ids: (d.place_ids || []).filter((pid) => pid !== place.id) }));
                    }}
                  >
                    убрать
                  </button>
                </li>
              ))}
              {!places.length && <li className="py-2 text-xs text-gray-400">Мест нет.</li>}
            </ul>
            <input className={input} placeholder="Добавить место: начните вводить название" value={query} onChange={(e) => setQuery(e.target.value)} />
            {found.length ? (
              <ul className="border border-gray-200 rounded-lg divide-y divide-gray-100">
                {found
                  .filter((row) => !(data.place_ids || []).includes(row.id))
                  .map((row) => (
                    <li key={row.id}>
                      <button
                        type="button"
                        className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50"
                        onClick={() => {
                          setPlaces((prev) => [...prev, row]);
                          update((d) => ({ ...d, place_ids: [...(d.place_ids || []), row.id] }));
                          setQuery('');
                        }}
                      >
                        {row.title} <span className="text-xs text-gray-500">{row.city}</span>
                      </button>
                    </li>
                  ))}
              </ul>
            ) : null}
          </Box>
        </div>

        <div className="space-y-4">
          <Box title="Решение">
            <div className="text-xs text-gray-500">
              {page.submitted_at ? `Отправлена ${formatDate(page.submitted_at)}` : 'Не отправлялась'}
              {page.published_at ? ` · опубликована ${formatDate(page.published_at)}` : ''}
            </div>
            <button
              type="button"
              disabled={busy || !dirty}
              onClick={save}
              className="w-full text-sm px-4 py-2 rounded-lg border border-gray-300 disabled:opacity-40"
            >
              Сохранить правки
            </button>
            <button
              type="button"
              disabled={busy || !canDecide}
              onClick={approve}
              className="w-full text-sm px-4 py-2 rounded-lg bg-green-600 text-white disabled:opacity-40"
            >
              Опубликовать
            </button>
            <textarea
              rows={3}
              className={input}
              placeholder="Что поправить партнёру"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
            <button
              type="button"
              disabled={busy || !canDecide || !comment.trim()}
              onClick={() => run(() => partnerPagesAdminAPI.requestChanges(partnerId, comment.trim()), 'Вернули партнёру с комментарием')}
              className="w-full text-sm px-4 py-2 rounded-lg border border-amber-500 text-amber-700 disabled:opacity-40"
            >
              Вернуть с комментарием
            </button>
            {page.moderator_comment ? <div className="text-xs text-gray-600">Последний комментарий: {page.moderator_comment}</div> : null}
          </Box>

          <ReviewThread type="page" id={partnerId} version={historyVersion} />

          <MergeHistory
            load={() => partnerPagesAdminAPI.history(partnerId)}
            version={historyVersion}
            onRolledBack={() => {
              setNotice('Откатили: на сайте прежняя страница');
              load();
            }}
          />
        </div>
      </div>
    </Layout>
  );
}
