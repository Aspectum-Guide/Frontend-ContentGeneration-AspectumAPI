import { useCallback, useEffect, useRef, useState } from 'react';
import { partnerModerationAPI } from '../../../api/partners';
import { parseApiError } from '../../../utils/apiError';
import { moderationErrorText, unitLabel } from './moderation';
import { formatDate } from './tourFormat';

const ACTIONS = {
  publish: 'Одобрено, слито с каталогом',
  rollback: 'Откат',
};

/**
 * История слияний правок партнёра с каталогом и откат последнего.
 * ``load`` — запрос истории (предложения или страницы); ``version`` — меняется
 * после решений модератора, чтобы история перечиталась.
 */
export default function MergeHistory({ load, version = 0, onRolledBack }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  // Запрос держим в ref: страницы передают новую функцию на каждый рендер.
  const loadRef = useRef(load);
  loadRef.current = load;

  const refresh = useCallback(async () => {
    try {
      const response = await loadRef.current();
      setRows(Array.isArray(response?.data?.results) ? response.data.results : []);
    } catch (err) {
      setError(parseApiError(err, 'Не удалось загрузить историю'));
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh, version]);

  const rollback = async (row) => {
    const parts = (row.labels?.length ? row.labels : row.units.map(unitLabel)).join(', ');
    if (!window.confirm(`Вернуть на сайте прежнюю версию: ${parts}?`)) return;
    setBusy(true);
    setError(null);
    try {
      await partnerModerationAPI.rollback(row.id);
      await refresh();
      onRolledBack?.();
    } catch (err) {
      setError(moderationErrorText(err, 'Не удалось откатить'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
      <h2 className="text-sm font-semibold text-gray-900">История</h2>
      {error && <div className="p-2 rounded-lg bg-red-50 text-red-700 text-xs">{error}</div>}
      {rows === null ? (
        <div className="text-xs text-gray-500">Загружаем…</div>
      ) : rows.length ? (
        <ul className="space-y-2">
          {rows.map((row) => (
            <li key={row.id} className="text-xs text-gray-700 border-l-2 border-gray-200 pl-2">
              <div className="flex items-center justify-between gap-2">
                <span className={row.rolled_back_at ? 'line-through text-gray-400' : 'font-medium'}>
                  {formatDate(row.created_at)} · {ACTIONS[row.action] || row.action}
                </span>
                {row.can_rollback && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => rollback(row)}
                    className="text-xs px-2 py-1 rounded-md border border-red-300 text-red-700 disabled:opacity-40"
                  >
                    Откатить
                  </button>
                )}
              </div>
              <div className="text-gray-500">
                {(row.labels?.length ? row.labels : (row.units || []).map(unitLabel)).join(', ') || 'без изменений'}
                {row.created_by ? ` · ${row.created_by}` : ''}
              </div>
              {Object.keys(row.resolutions || {}).length ? (
                <div className="text-gray-500">
                  Конфликты:{' '}
                  {Object.entries(row.resolutions)
                    .map(([unit, choice]) => `${unitLabel(unit)} — ${choice === 'live' ? 'оставили нашу' : 'взяли партнёра'}`)
                    .join('; ')}
                </div>
              ) : null}
              {row.rolled_back_at ? <div className="text-gray-400">откачено {formatDate(row.rolled_back_at)}</div> : null}
            </li>
          ))}
        </ul>
      ) : (
        <div className="text-xs text-gray-500">Одобрений ещё не было.</div>
      )}
    </div>
  );
}
