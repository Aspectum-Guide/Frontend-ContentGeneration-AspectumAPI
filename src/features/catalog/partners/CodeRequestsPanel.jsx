import { useCallback, useEffect, useState } from 'react';
import { partnersAdminAPI } from '../../../api/partners';
import { parseApiError } from '../../../utils/apiError';
import FormErrorAlert from '../shared/components/FormErrorAlert';
import { CODE_REQUEST_KINDS, CODE_REQUEST_STATUSES, formatDate } from './partnerFormat';

const BUTTON = 'px-3 py-1.5 text-sm font-medium rounded-lg border border-aspectum-border bg-aspectum-surface hover:bg-aspectum-surface-muted disabled:opacity-50';

function RequestRow({ request, onClose, busy }) {
  const [note, setNote] = useState('');
  const open = request.status === 'open';
  return (
    <li className="rounded-lg border border-aspectum-border p-3 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-medium text-aspectum-text">
          {CODE_REQUEST_KINDS[request.kind] || request.kind} · {request.quantity}
        </span>
        <span className="text-aspectum-text-subtle">{formatDate(request.created_at, true)}</span>
        <span className={open ? 'font-medium text-amber-700' : 'text-aspectum-text-subtle'}>
          {CODE_REQUEST_STATUSES[request.status] || request.status}
        </span>
      </div>
      {request.comment ? <p className="mt-1 text-aspectum-text">Комментарий: {request.comment}</p> : null}
      {!open && request.note ? <p className="mt-1 text-aspectum-text-subtle">Ответ: {request.note}</p> : null}
      {open && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ответ партнёру (необязательно)"
            className="min-w-[16rem] flex-1 px-3 py-1.5 border border-aspectum-border rounded-lg text-sm"
          />
          <button type="button" className={BUTTON} disabled={busy} onClick={() => onClose(request.id, 'done', note)}>Выполнено</button>
          <button type="button" className={BUTTON} disabled={busy} onClick={() => onClose(request.id, 'rejected', note)}>Отклонить</button>
        </div>
      )}
    </li>
  );
}

// Заявки партнёра на коды и QR-стойки; показываем, только если они есть.
export default function CodeRequestsPanel({ partnerId, onChanged }) {
  const [items, setItems] = useState([]);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await partnersAdminAPI.listCodeRequests({ partner: partnerId });
      const data = response?.data;
      setItems(Array.isArray(data?.results) ? data.results : []);
    } catch (err) {
      setError(parseApiError(err, 'Не удалось загрузить заявки на коды'));
    }
  }, [partnerId]);

  useEffect(() => {
    load();
  }, [load]);

  const close = async (id, status, note) => {
    try {
      setBusy(true);
      setError(null);
      await partnersAdminAPI.closeCodeRequest(id, { status, note });
      await load();
      onChanged?.();
    } catch (err) {
      setError(parseApiError(err, 'Не удалось закрыть заявку'));
    } finally {
      setBusy(false);
    }
  };

  if (!items.length && !error) return null;
  return (
    <section className="mb-4 rounded-xl border border-aspectum-border bg-aspectum-surface p-4">
      <h2 className="text-base font-semibold text-aspectum-text">Заявки на коды и QR-стойки</h2>
      <p className="mt-1 text-xs text-aspectum-text-subtle">
        Выпустите коды/стойки как обычно (вкладки «Коды» / «QR-ссылки»), затем закройте заявку — партнёр увидит ответ в кабинете.
      </p>
      <FormErrorAlert message={error} />
      <ul className="mt-3 space-y-2">
        {items.map((request) => <RequestRow key={request.id} request={request} onClose={close} busy={busy} />)}
      </ul>
    </section>
  );
}
