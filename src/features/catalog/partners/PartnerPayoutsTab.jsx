import { useCallback, useEffect, useState } from 'react';
import { StatusBadge } from '@aspectum/admin-ui-web';
import { partnerReportsAPI, partnersAdminAPI } from '../../../api/partners';
import { parseApiError } from '../../../utils/apiError';
import FormErrorAlert from '../shared/components/FormErrorAlert';
import { PAYOUT_STATUSES, formatDate, formatMoney, legalFormLabel } from './partnerFormat';

const SMALL_BUTTON = 'px-2.5 py-1 text-xs font-medium rounded-md border border-aspectum-border bg-aspectum-surface hover:bg-aspectum-surface-muted disabled:opacity-50';
const INPUT = 'w-full px-2 py-1 border border-aspectum-border rounded-md text-sm focus:ring-2 focus:ring-aspectum-focus outline-none';

// Заявки партнёра на выплату комиссии. Партнёр создаёт заявку в кабинете на всю
// доступную сумму в валюте; мы переводим деньги вручную и отмечаем заявку здесь.
export default function PartnerPayoutsTab({ partnerId, onChanged }) {
  const [balances, setBalances] = useState([]);
  const [requests, setRequests] = useState([]);
  const [notes, setNotes] = useState({});
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [cabinet, admin] = await Promise.all([
        partnerReportsAPI.payouts(partnerId),
        partnersAdminAPI.payouts({ partner: partnerId }),
      ]);
      setBalances(cabinet.data.balances || []);
      setRequests(admin.data.results || []);
    } catch (err) {
      setError(parseApiError(err, 'Не удалось загрузить заявки на выплату'));
    }
  }, [partnerId]);

  useEffect(() => {
    load();
  }, [load]);

  const process = async (payout, action) => {
    const note = (notes[payout.id] || '').trim();
    if (action === 'reject' && !note) {
      setError('Напишите причину отказа — партнёр её увидит.');
      return;
    }
    try {
      setBusyId(payout.id);
      setError(null);
      if (action === 'paid') await partnersAdminAPI.markPayoutPaid(payout.id, note);
      else await partnersAdminAPI.rejectPayout(payout.id, note);
      setNotes((prev) => ({ ...prev, [payout.id]: '' }));
      await load();
      onChanged?.();
    } catch (err) {
      setError(parseApiError(err, 'Не удалось отметить заявку'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <FormErrorAlert message={error} />

      <section>
        <h2 className="mb-2 text-sm font-semibold text-aspectum-text">Комиссия</h2>
        {balances.length ? (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-aspectum-text-subtle">
                <th className="py-1 pr-4">Валюта</th>
                <th className="py-1 pr-4">Начислено</th>
                <th className="py-1 pr-4">Выплачено</th>
                <th className="py-1 pr-4">Ждёт выплаты</th>
                <th className="py-1 pr-4">Доступно</th>
              </tr>
            </thead>
            <tbody>
              {balances.map((row) => (
                <tr key={row.currency} className="border-t border-aspectum-border">
                  <td className="py-1 pr-4">{row.currency}</td>
                  <td className="py-1 pr-4 tabular-nums">{formatMoney(row.accrued_minor, row.currency)}</td>
                  <td className="py-1 pr-4 tabular-nums">{formatMoney(row.paid_minor, row.currency)}</td>
                  <td className="py-1 pr-4 tabular-nums">{formatMoney(row.pending_minor, row.currency)}</td>
                  <td className="py-1 pr-4 tabular-nums font-medium">{formatMoney(row.available_minor, row.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-sm text-aspectum-text-subtle">Комиссии пока нет.</p>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-aspectum-text">Заявки на выплату</h2>
        {!requests.length && <p className="text-sm text-aspectum-text-subtle">Заявок пока нет. Партнёр создаёт их в кабинете.</p>}
        <div className="space-y-3">
          {requests.map((payout) => {
            const info = PAYOUT_STATUSES[payout.status] || { label: payout.status, tone: 'neutral' };
            const open = payout.status === 'requested';
            return (
              <div key={payout.id} className="rounded-xl border border-aspectum-border bg-aspectum-surface p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-semibold tabular-nums text-aspectum-text">
                    {formatMoney(payout.amount_minor, payout.currency)}
                  </span>
                  <StatusBadge tone={info.tone}>{info.label}</StatusBadge>
                  <span className="text-aspectum-text-subtle">от {formatDate(payout.created_at, true)}</span>
                </div>
                <p className="mt-1 text-aspectum-text-subtle">
                  {legalFormLabel(payout.legal_form)}
                  {payout.legal_name ? ` · ${payout.legal_name}` : ''}
                  {payout.inn ? ` · ИНН ${payout.inn}` : ''}
                  {payout.npd_checked_at ? ` · ФНС подтвердила статус ${formatDate(payout.npd_checked_at, true)}` : ''}
                </p>
                {payout.comment && <p className="mt-1">Комментарий партнёра: {payout.comment}</p>}
                {!open && (
                  <p className="mt-1 text-aspectum-text-subtle">
                    {info.label} {formatDate(payout.processed_at, true)}
                    {payout.processed_by_email ? ` · ${payout.processed_by_email}` : ''}
                    {payout.note ? ` · ${payout.note}` : ''}
                  </p>
                )}
                {open && (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <input
                      className={`${INPUT} max-w-sm`}
                      placeholder="Номер платёжки или причина отказа (партнёр увидит)"
                      value={notes[payout.id] || ''}
                      onChange={(e) => setNotes((prev) => ({ ...prev, [payout.id]: e.target.value }))}
                      maxLength={500}
                    />
                    <button type="button" className={SMALL_BUTTON} disabled={busyId === payout.id} onClick={() => process(payout, 'paid')}>
                      Выплачено
                    </button>
                    <button type="button" className={SMALL_BUTTON} disabled={busyId === payout.id} onClick={() => process(payout, 'reject')}>
                      Отклонить
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
