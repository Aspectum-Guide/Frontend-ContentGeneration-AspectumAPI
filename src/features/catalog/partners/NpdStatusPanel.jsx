import { StatusBadge } from '@aspectum/admin-ui-web';
import { NPD_STATUS, formatDate } from './partnerFormat';

// Последний ответ ФНС о статусе самозанятого. Проверяем сами: при сохранении карточки
// (без подтверждённого статуса она не сохранится) и при заявке партнёра на выплату.
export default function NpdStatusPanel({ partner }) {
  if (partner.legal_form !== 'self_employed') return null;
  const info = NPD_STATUS[partner.npd_status];
  if (!info) return null;
  return (
    <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-aspectum-text-subtle">
      <StatusBadge tone={info.tone}>{info.label}</StatusBadge>
      {partner.npd_checked_at && <span>проверено {formatDate(partner.npd_checked_at, true)}</span>}
    </p>
  );
}
