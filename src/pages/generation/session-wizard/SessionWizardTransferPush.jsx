import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, Panel, SectionHeader } from '@aspectum/admin-ui-web';
import { transferAPI } from '../../../api/generation';
import { parseApiError } from '../../../utils/apiError';

// Статусы, при которых запуск ещё работает и его надо поллить.
const ACTIVE_STATUSES = new Set(['queued', 'validating', 'importing']);
const POLL_MS = 3000;

const STATUS_LABELS = {
  queued: 'В очереди',
  validating: 'Проверка на целевом сервере…',
  review: 'Ждёт подтверждения',
  importing: 'Отправка…',
  done: 'Отправлено',
  failed: 'Ошибка',
};

const conflictLines = (validation) => {
  const conflicts = validation?.conflicts || {};
  const lines = [];
  for (const [kind, label] of [['cities', 'Город'], ['events', 'Событие']]) {
    for (const item of conflicts[kind] || []) {
      const fields = (item.changed_fields || []).join(', ');
      lines.push(`• ${label} «${item.label || item.id}»: ${fields ? `изменятся поля ${fields}` : 'будет обновлён'}`);
    }
  }
  return lines;
};

const statsLine = (result) => {
  const stats = result?.stats || {};
  const parts = Object.entries(stats)
    .filter(([, value]) => Number(value) > 0)
    .map(([key, value]) => `${key}: ${value}`);
  return parts.length ? parts.join(' · ') : null;
};

/**
 * «Отправить в…» — отправка опубликованного контента на другую ноду (прод).
 * Появляется после успешной публикации сессии; если цели не настроены на ноде
 * (TRANSFER_PUSH_TARGETS) или у пользователя нет прав публикатора — не рендерится.
 */
export default function SessionWizardTransferPush({ sessionId, selection }) {
  const cityIds = selection?.city_ids || [];
  const eventIds = selection?.event_ids || [];
  const hasSelection = cityIds.length > 0 || eventIds.length > 0;

  const [targets, setTargets] = useState(null); // null = ещё грузим / недоступно
  const [targetCode, setTargetCode] = useState('');
  const [includeBooking, setIncludeBooking] = useState(false);
  const [run, setRun] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pollTimerRef = useRef(null);
  const pollGeneration = useRef(0);

  const stopPolling = useCallback(() => {
    pollGeneration.current += 1;
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const pollRun = useCallback((runId, previousRun) => {
    stopPolling();
    const generation = pollGeneration.current;
    const tick = async () => {
      try {
        const res = await transferAPI.run(runId);
        if (generation !== pollGeneration.current) return;
        const next = res?.data?.run;
        const waitingForWorker = previousRun && next?.status === previousRun.status
          && next?.updated_at === previousRun.updated_at;
        if (next && !waitingForWorker) setRun(next);
        if (waitingForWorker || (next && ACTIVE_STATUSES.has(next.status))) {
          pollTimerRef.current = setTimeout(tick, POLL_MS);
        }
      } catch {
        if (generation === pollGeneration.current) pollTimerRef.current = setTimeout(tick, POLL_MS);
      }
    };
    pollTimerRef.current = setTimeout(tick, POLL_MS);
  }, [stopPolling]);

  useEffect(() => {
    if (!hasSelection) return undefined;
    let cancelled = false;
    transferAPI.targets()
      .then((res) => {
        if (cancelled) return;
        const list = (res?.data?.targets || []).filter((t) => t.configured);
        setTargets(list);
        if (list.length === 1) setTargetCode(list[0].code);
      })
      .catch(() => {
        // 403 (нет прав публикатора) или цели не настроены — панель скрыта.
        if (!cancelled) setTargets([]);
      });
    return () => { cancelled = true; };
  }, [hasSelection]);

  useEffect(() => stopPolling, [stopPolling]);

  const startRun = async () => {
    if (!targetCode || busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await transferAPI.createRun({
        target_code: targetCode,
        city_ids: cityIds,
        event_ids: eventIds,
        session_id: sessionId,
        conflict_mode: 'update',
        include_booking: eventIds.length > 0 && includeBooking,
      });
      const created = res?.data?.run;
      setRun(created);
      if (created) pollRun(created.id);
    } catch (err) {
      setError(parseApiError(err, 'Не удалось создать отправку'));
    } finally {
      setBusy(false);
    }
  };

  const confirmRun = async () => {
    if (!run || busy) return;
    setBusy(true);
    setError('');
    try {
      await transferAPI.confirm(run.id);
      setRun({ ...run, status: 'importing' });
      pollRun(run.id, run);
    } catch (err) {
      setError(parseApiError(err, 'Не удалось подтвердить отправку'));
    } finally {
      setBusy(false);
    }
  };

  const retryRun = async () => {
    if (!run || busy) return;
    setBusy(true);
    setError('');
    try {
      await transferAPI.retry(run.id);
      setRun({ ...run, status: 'queued' });
      pollRun(run.id, run);
    } catch (err) {
      setError(parseApiError(err, 'Не удалось повторить отправку'));
    } finally {
      setBusy(false);
    }
  };

  if (!hasSelection || !targets || targets.length === 0) {
    return null;
  }

  const status = run?.status;
  const conflicts = conflictLines(run?.validation);
  const warnings = run?.validation?.warnings || [];
  const routes = run?.validation?.standupmsk_routes || [];
  const booking = run?.validation?.booking_counts;
  const stats = status === 'done' ? statsLine(run?.result) : null;

  return (
    <Panel className="p-4 space-y-3">
      <SectionHeader
        title="Отправить на другой сервер"
        description="Опубликованный контент можно отправить на прод-ноду: сначала проверка (цель покажет, что изменится), затем подтверждение."
      />

      {!run && (
        <div className="flex items-center gap-2 flex-wrap">
          <label className="text-sm text-aspectum-text-muted" htmlFor="transfer-target">Куда:</label>
          <select
            id="transfer-target"
            className="border border-aspectum-border rounded-md px-2 py-1.5 text-sm bg-aspectum-surface text-aspectum-text"
            value={targetCode}
            onChange={(e) => setTargetCode(e.target.value)}
          >
            <option value="">— выберите цель —</option>
            {targets.map((t) => (
              <option key={t.code} value={t.code}>{t.title}</option>
            ))}
          </select>
          {eventIds.length > 0 ? (
            <label className="flex items-center gap-2 text-sm text-aspectum-text">
              <input
                type="checkbox"
                checked={includeBooking}
                onChange={(e) => setIncludeBooking(e.target.checked)}
              />
              Перенести сеансы и цены
            </label>
          ) : null}
          <Button type="button" variant="primary" size="md" onClick={startRun} disabled={!targetCode || busy}>
            {busy ? 'Создание…' : 'Проверить перенос'}
          </Button>
        </div>
      )}

      {run && (
        <div className="space-y-2 text-sm">
          <div className="flex items-center gap-2">
            <span className="text-aspectum-text-muted">Статус:</span>
            <span className="font-medium text-aspectum-text">{STATUS_LABELS[status] || status}</span>
          </div>

          {status === 'review' && (
            <>
              {routes.length > 0 ? (
                <div>
                  <div className="font-medium">Маршруты StandupMSK</div>
                  <ul className="list-disc pl-5">
                    {routes.map(({ id, label, venue_id }) => (
                      <li key={id}>{label} — {venue_id == null ? 'снять привязку' : `venue_id ${venue_id}`}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {run.include_booking && booking ? (
                <div>
                  Сеансы: {booking.slots || 0} · Виды билетов: {booking.ticket_types || 0}
                  {' · Цены и правила: '}
                  {(booking.ticket_prices || 0) + (booking.base_prices || 0) + (booking.pricing_rules || 0)}
                  {conflicts.length > 0 && booking.slots > 0 ? (
                    <p className="text-aspectum-text-muted">У совпадающих сеансов обновятся и остатки мест.</p>
                  ) : null}
                </div>
              ) : null}
              {conflicts.length > 0 ? (
                <Alert tone="warning">
                  <div className="space-y-1">
                    <div>На целевом сервере эти объекты уже есть — отправка перезапишет их (ручные правки на проде будут потеряны):</div>
                    {conflicts.map((line) => <div key={line}>{line}</div>)}
                  </div>
                </Alert>
              ) : (
                <Alert tone="info">Конфликтов нет: объекты будут созданы на целевом сервере.</Alert>
              )}
              {warnings.length > 0 && (
                <Alert tone="warning">
                  {warnings.map((w) => <div key={w}>• {w}</div>)}
                </Alert>
              )}
              <div className="flex gap-2 pt-1">
                <Button type="button" variant="outline" size="md" onClick={() => setRun(null)} disabled={busy}>
                  Изменить параметры
                </Button>
                <Button type="button" variant="success" size="md" onClick={confirmRun} disabled={busy}>
                  {busy ? 'Отправка…' : 'Подтвердить отправку'}
                </Button>
              </div>
            </>
          )}

          {status === 'done' && (
            <Alert tone="success">
              Контент отправлен.{stats ? ` ${stats}` : ''}
            </Alert>
          )}

          {status === 'failed' && (
            <Alert tone="danger">
              <div className="space-y-2">
                <div>{run?.error?.message || 'Отправка не удалась.'}</div>
                {run?.error?.retryable && (
                  <Button type="button" variant="outline" size="sm" onClick={retryRun} disabled={busy}>
                    {busy ? 'Повтор…' : 'Повторить (безопасно)'}
                  </Button>
                )}
              </div>
            </Alert>
          )}
        </div>
      )}

      {error && <Alert tone="danger">{error}</Alert>}
    </Panel>
  );
}
