import { useState } from 'react';
import { StatusBadge } from '@aspectum/admin-ui-web';
import { partnersAdminAPI } from '../../../api/partners';
import { parseApiError } from '../../../utils/apiError';
import { NPD_STATUS, formatDate } from './partnerFormat';

const SMALL_BUTTON = 'px-2.5 py-1 text-xs font-medium rounded-md border border-aspectum-border bg-aspectum-surface hover:bg-aspectum-surface-muted disabled:opacity-50';

// Статус самозанятого по ФНС: сервер проверяет при сохранении карточки и раз в сутки,
// здесь — последний ответ и проверка «сейчас» перед выплатой.
export default function NpdStatusPanel({ partner, onUpdated }) {
  const [checking, setChecking] = useState(false);
  const [note, setNote] = useState(null);

  if (partner.legal_form !== 'self_employed') return null;

  const info = NPD_STATUS[partner.npd_status];

  const check = async () => {
    try {
      setChecking(true);
      setNote(null);
      const response = await partnersAdminAPI.npdCheck(partner.id);
      const { result } = response.data;
      if (result?.retryable) setNote(result.message);
      onUpdated?.(response.data.partner);
    } catch (err) {
      setNote(parseApiError(err, 'Не удалось проверить статус в ФНС'));
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="mb-4 rounded-xl border border-aspectum-border bg-aspectum-surface p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        {info
          ? <StatusBadge tone={info.tone}>{info.label}</StatusBadge>
          : <StatusBadge tone="neutral">{partner.inn ? 'Статус в ФНС ещё не проверен' : 'Нет ИНН — статус не проверить'}</StatusBadge>}
        {partner.npd_checked_at && (
          <span className="text-aspectum-text-subtle">проверено {formatDate(partner.npd_checked_at, true)}</span>
        )}
        {partner.npd_check_available && partner.inn && (
          <button type="button" className={SMALL_BUTTON} onClick={check} disabled={checking}>
            {checking ? 'Проверяем…' : 'Проверить в ФНС'}
          </button>
        )}
      </div>
      {partner.npd_message && <p className="mt-1 text-aspectum-text-subtle">ФНС: {partner.npd_message}</p>}
      {partner.npd_status === 'not_registered' && (
        <p className="mt-1 text-aspectum-danger-strong">
          Платить как самозанятому нельзя: без статуса выплата — как физлицу, с НДФЛ и взносами.
        </p>
      )}
      {!partner.npd_check_available && (
        <p className="mt-1 text-aspectum-text-subtle">Проверка в ФНС работает только на RU-сервере.</p>
      )}
      {note && <p className="mt-1 text-aspectum-warning-strong">{note}</p>}
      <p className="mt-1 text-aspectum-text-muted">
        Перед каждой выплатой нажмите «Проверить в ФНС» и возьмите у партнёра чек из «Мой налог».
      </p>
    </div>
  );
}
