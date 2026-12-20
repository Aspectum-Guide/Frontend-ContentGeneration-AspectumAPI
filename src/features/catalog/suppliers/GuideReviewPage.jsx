import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { partnerGuidesAdminAPI } from '../../../api/partners';
import Layout from '../../../components/Layout';
import { parseApiError } from '../../../utils/apiError';
import MergeHistory from './MergeHistory';
import ModerationDiff from './ModerationDiff';
import ReviewThread from './ReviewThread';
import {
  KIND_LABELS,
  errorCode,
  errorUnits,
  moderationErrorText,
  resolutionsFor,
  staleLabel,
  unitLabel,
  unresolvedConflicts,
} from './moderation';
import { TOUR_STATUSES, formatDate, pickText } from './tourFormat';

const input = 'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm';

function Box({ title, children }) {
  return (
    <section className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
      <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
      {children}
    </section>
  );
}

function formatDuration(seconds) {
  const total = Math.round(Number(seconds) || 0);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/**
 * Правка гида места или экспоната музея: название, описание, этикетка и
 * тексты глав. «Было → стало» по частям и языкам с выбором версии при
 * конфликте, «Опубликовать» / «Вернуть с комментарием», история с откатом,
 * переписка с партнёром. Звук после правки текста сам не меняется: языки с
 * пометкой «нужна переозвучка» экспонату можно переозвучить кнопкой.
 * Своя запись партнёра (draft.own_audio) слушается здесь до одобрения — это тот
 * же MP3, который при публикации станет дорожкой языка.
 */
export default function GuideReviewPage() {
  const { draftId } = useParams();
  const [guide, setGuide] = useState(null);
  const [diff, setDiff] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [comment, setComment] = useState('');
  const [resolutions, setResolutions] = useState({});
  const [highlight, setHighlight] = useState([]);
  const [historyVersion, setHistoryVersion] = useState(0);
  const [chapter, setChapter] = useState(0);
  const [lang, setLang] = useState('ru');

  const load = useCallback(async () => {
    try {
      setError(null);
      const [detail, changes] = await Promise.all([
        partnerGuidesAdminAPI.get(draftId),
        partnerGuidesAdminAPI.diff(draftId),
      ]);
      setGuide(detail.data);
      setDiff(changes.data);
      const langs = detail.data?.languages || [];
      setLang((current) => (langs.includes(current) ? current : langs[0] || 'ru'));
    } catch (err) {
      setError(parseApiError(err, 'Не удалось загрузить правку гида'));
    }
  }, [draftId]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (fn, okText) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await fn();
      await load();
      if (okText) setNotice(typeof okText === 'function' ? okText(result) : okText);
      setHighlight([]);
      setHistoryVersion((v) => v + 1);
      return true;
    } catch (err) {
      setError(moderationErrorText(err));
      if (errorCode(err) === 'conflicts') setHighlight(errorUnits(err));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const approve = async () => {
    const open = unresolvedConflicts(diff?.rows, resolutions);
    if (open.length) {
      setHighlight(open);
      setError(`Выберите версию в конфликтах: ${open.map(unitLabel).join(', ')}.`);
      return;
    }
    const resolved = resolutionsFor(diff?.rows, resolutions);
    const ok = await run(
      () => partnerGuidesAdminAPI.approve(draftId, Object.keys(resolved).length ? { resolutions: resolved } : {}),
      (response) => {
        const stale = response?.data?.voicing_stale || [];
        return stale.length
          ? `Опубликовано. Текст глав новее звука (${staleLabel(stale)}) — нужна переозвучка.`
          : 'Опубликовано';
      }
    );
    if (ok) setResolutions({});
  };

  const voice = () =>
    run(
      () => partnerGuidesAdminAPI.voice(draftId),
      (response) => `Озвучка запущена (${staleLabel(response?.data?.queued)}). Пометка снимется, когда появится новый звук.`
    );

  if (!guide) {
    return (
      <Layout>
        <div className="p-6 text-sm text-gray-500">{error || 'Загружаем…'}</div>
      </Layout>
    );
  }

  const draft = guide.draft || {};
  const status = TOUR_STATUSES[draft.status] || { label: draft.status || 'нет правки', className: 'bg-gray-100' };
  const canDecide = ['submitted', 'draft', 'changes_requested'].includes(draft.status);
  const content = draft.status && draft.status !== 'published' ? draft.data : guide.live;
  const chapters = content?.chapters || [];
  const current = chapters[Math.min(chapter, Math.max(0, chapters.length - 1))];
  const stale = guide.voicing_stale || [];
  const audio = guide.audio?.[lang];
  const recordings = draft.own_audio || {};
  const recording = recordings[lang];
  const title = pickText(guide.live?.title, 'ru') || 'Без названия';

  return (
    <Layout>
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <Link to="/catalog/suppliers" className="text-sm text-gray-500 hover:text-gray-900">
          ← Поставщики
        </Link>
        <h1 className="text-xl font-semibold text-gray-900 flex-1 min-w-0 truncate">
          {KIND_LABELS[guide.kind] || 'Гид'}: {title}
        </h1>
        <span className="text-sm text-gray-500">{guide.partner_name}</span>
        <span className={`text-xs px-2 py-0.5 rounded-full ${status.className}`}>{status.label}</span>
      </div>

      {error && <div className="mb-3 p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>}
      {notice && <div className="mb-3 p-3 rounded-lg bg-green-50 text-green-700 text-sm">{notice}</div>}
      {stale.length ? (
        <div className="mb-3 p-3 rounded-lg bg-amber-50 text-amber-900 text-sm flex flex-wrap items-center gap-3">
          <span className="flex-1 min-w-0">
            Нужна переозвучка: {staleLabel(stale)}. Текст глав уже новее звука — гости слышат прежний вариант.
          </span>
          {guide.kind === 'exhibit' ? (
            <button
              type="button"
              disabled={busy}
              onClick={voice}
              className="text-sm px-3 py-1.5 rounded-lg bg-amber-600 text-white disabled:opacity-40"
            >
              Переозвучить
            </button>
          ) : (
            <span className="text-xs">Гид места переозвучивают в студии генерации.</span>
          )}
        </div>
      ) : null}

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-4">
        <div className="space-y-4">
          <ModerationDiff
            diff={diff}
            resolutions={resolutions}
            highlight={highlight}
            onResolve={(unit, choice) => {
              setResolutions((prev) => ({ ...prev, [unit]: choice }));
              setHighlight((prev) => prev.filter((u) => u !== unit));
            }}
          />

          <Box title={draft.status && draft.status !== 'published' ? 'Гид в правке партнёра' : 'Гид на сайте'}>
            <div className="flex flex-wrap gap-4">
              {guide.image ? (
                <img src={guide.image} alt="" className="w-40 h-28 rounded-lg object-cover bg-gray-100" />
              ) : null}
              <div className="min-w-0 flex-1 space-y-1 text-sm">
                <div className="font-semibold text-gray-900">{pickText(content?.title, lang)}</div>
                {guide.hall ? <div className="text-xs text-gray-500">Зал {guide.hall}</div> : null}
                {content?.info && Object.keys(content.info).length ? (
                  <div className="text-xs text-gray-600">
                    {[
                      pickText(content.info.author, lang),
                      content.info.author_life,
                      content.info.date,
                      pickText(content.info.technique, lang),
                      content.info.size ? `${content.info.size.w} × ${content.info.size.h} см` : '',
                      content.info.inventory ? `инв. ${content.info.inventory}` : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                ) : null}
                <div className="text-xs text-gray-500">Начали слушать: {guide.listeners || 0}</div>
              </div>
            </div>
            {pickText(content?.description, lang) ? (
              <p className="text-sm text-gray-700 whitespace-pre-wrap">{pickText(content?.description, lang)}</p>
            ) : null}

            <div className="flex flex-wrap gap-2">
              {(guide.languages || []).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`text-xs px-3 py-1 rounded-full border ${
                    lang === code ? 'bg-aspectum-primary text-white border-aspectum-primary' : 'bg-white border-gray-300 text-gray-700'
                  }`}
                >
                  {code.toUpperCase()}
                  {stale.includes(code) ? ' · нужна переозвучка' : ''}
                  {recordings[code] ? ' · своя запись' : ''}
                </button>
              ))}
            </div>
            {recording ? (
              <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 space-y-2">
                <div className="text-sm font-semibold text-gray-900">
                  Своя запись партнёра, на проверке
                  <span className="ml-2 text-xs font-normal text-gray-500">
                    {recording.name} · {formatDuration(recording.duration_seconds)}
                  </span>
                </div>
                <audio controls preload="none" src={recording.url} className="w-full">
                  <track kind="captions" />
                </audio>
                {chapters.length > 1 ? (
                  <div className="text-xs text-gray-600 flex flex-wrap gap-x-3 gap-y-1">
                    {chapters
                      .filter((item) => recording.starts?.[item.id] != null)
                      .map((item) => (
                        <span key={item.id}>
                          {chapters.indexOf(item) + 1}. {pickText(item.title, lang) || 'Глава'} с{' '}
                          {formatDuration(recording.starts[item.id])}
                        </span>
                      ))}
                  </div>
                ) : null}
                <div className="text-xs text-gray-500">
                  После публикации эта запись станет звуком гида на этом языке. Прежний звук останется в медиатеке.
                </div>
              </div>
            ) : null}
            {audio?.url ? (
              <div className="space-y-1">
                {recording ? <div className="text-xs text-gray-500">Сейчас у гостей:</div> : null}
                <audio controls preload="none" src={audio.url} className="w-full">
                  <track kind="captions" />
                </audio>
                {audio.own ? <div className="text-xs text-gray-500">Гости слушают запись партнёра.</div> : null}
              </div>
            ) : (
              <div className="text-xs text-gray-400">Звука на этом языке нет.</div>
            )}
            {chapters.length ? (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1">
                  {chapters.map((item, index) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setChapter(index)}
                      className={`text-xs px-2.5 py-1 rounded-lg border ${
                        index === chapter ? 'bg-gray-900 text-white border-gray-900' : 'bg-white border-gray-300 text-gray-700'
                      }`}
                    >
                      {index + 1}. {pickText(item.title, lang) || 'Глава'}
                    </button>
                  ))}
                </div>
                {current ? (
                  <div className="rounded-lg bg-gray-50 p-3 text-sm text-gray-800 whitespace-pre-wrap">
                    {current.start?.[lang] != null ? (
                      <div className="text-[11px] text-gray-500 mb-1">
                        с {formatDuration(current.start[lang])}, {formatDuration(current.duration?.[lang])}
                      </div>
                    ) : null}
                    {current.text?.[lang] || <span className="text-gray-400">Текста на этом языке нет.</span>}
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="text-xs text-gray-400">Аудиогида нет.</div>
            )}
          </Box>
        </div>

        <div className="space-y-4">
          <Box title="Решение">
            <div className="text-xs text-gray-500">
              {draft.submitted_at ? `Отправлено ${formatDate(draft.submitted_at)}` : 'Не отправлялось'}
              {draft.reviewed_at ? ` · решение ${formatDate(draft.reviewed_at)}` : ''}
            </div>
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
              disabled={busy || draft.status !== 'submitted' || !comment.trim()}
              onClick={async () => {
                const ok = await run(
                  () => partnerGuidesAdminAPI.requestChanges(draftId, comment.trim()),
                  'Вернули партнёру с комментарием'
                );
                if (ok) setComment('');
              }}
              className="w-full text-sm px-4 py-2 rounded-lg border border-amber-500 text-amber-700 disabled:opacity-40"
            >
              Вернуть с комментарием
            </button>
            {draft.moderator_comment ? (
              <div className="text-xs text-gray-600">Последний комментарий: {draft.moderator_comment}</div>
            ) : null}
          </Box>

          <ReviewThread type="guide" id={draftId} version={historyVersion} />

          <MergeHistory
            load={() => partnerGuidesAdminAPI.history(draftId)}
            version={historyVersion}
            onRolledBack={() => {
              setNotice('Откатили: на сайте прежний гид');
              load();
            }}
          />
        </div>
      </div>
    </Layout>
  );
}
