import { useState } from 'react';
import { partnersAdminAPI } from '../../../api/partners';
import { parseApiError } from '../../../utils/apiError';
import FormErrorAlert from '../shared/components/FormErrorAlert';
import { PARTNER_LANGS } from './partnerLangs';
import {
  MEMBER_ROLE_LABELS,
  MEMBER_ROLES,
  MEMBER_STATUS_LABELS,
  formatDate,
  memberPlacesText,
} from './partnerFormat';

const BUTTON = 'px-3 py-2 text-sm font-medium rounded-lg border border-aspectum-border bg-aspectum-surface hover:bg-aspectum-surface-muted disabled:opacity-50';
const SMALL_BUTTON = 'px-2.5 py-1 text-xs font-medium rounded-md border border-aspectum-border bg-aspectum-surface hover:bg-aspectum-surface-muted disabled:opacity-50';
const PRIMARY = 'px-3 py-2 text-sm font-medium rounded-lg bg-aspectum-primary text-aspectum-on-accent hover:bg-aspectum-primary-hover disabled:opacity-50';
const SELECT = 'px-3 py-2 border border-aspectum-border rounded-lg text-sm';

const roleHint = (value) => MEMBER_ROLES.find((role) => role.value === value)?.hint || '';

/** Роль сотрудника и места, которыми он ограничен; пусто — все места партнёра. */
function MemberEditor({ partner, member, onSaved, onCancel }) {
  const places = partner.places || [];
  const [role, setRole] = useState(member.role || 'staff');
  const [chosen, setChosen] = useState(() => (member.places || []).map((place) => String(place.id)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const toggle = (id) => setChosen((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));

  const save = async () => {
    try {
      setBusy(true);
      setError(null);
      await partnersAdminAPI.updateMember(partner.id, member.id, { role, places: chosen });
      onSaved();
    } catch (err) {
      setError(parseApiError(err, 'Не удалось изменить доступ'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3 rounded-lg bg-aspectum-surface-muted p-3">
      <FormErrorAlert message={error} />
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Роль" value={role} onChange={(e) => setRole(e.target.value)} className={SELECT}>
          {MEMBER_ROLES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
        <span className="text-xs text-aspectum-text-subtle">{roleHint(role)}</span>
      </div>
      <div>
        <div className="text-sm font-medium text-aspectum-text">Места</div>
        {places.length ? (
          <>
            <p className="text-xs text-aspectum-text-subtle">
              Ничего не отмечено — все места. Иначе сотрудник видит брони, расписание и стойки только отмеченных мест.
            </p>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
              {places.map((place) => (
                <label key={place.id} className="inline-flex items-center gap-2 text-sm text-aspectum-text">
                  <input type="checkbox" checked={chosen.includes(String(place.id))} onChange={() => toggle(String(place.id))} />
                  {place.name}{place.city ? ` · ${place.city}` : ''}
                </label>
              ))}
            </div>
          </>
        ) : (
          <p className="text-xs text-aspectum-text-subtle">У партнёра нет мест на странице — сотрудник видит все его предложения.</p>
        )}
      </div>
      <div className="flex gap-2">
        <button type="button" className={PRIMARY} disabled={busy} onClick={save}>Сохранить</button>
        <button type="button" className={BUTTON} disabled={busy} onClick={onCancel}>Отмена</button>
      </div>
    </div>
  );
}

// Доступ к кабинету: приглашение, роли и места сотрудников, отзыв доступа.
export default function PartnerMembersTab({ partner, onChanged }) {
  const [email, setEmail] = useState('');
  // Язык готового текста приглашения — язык партнёра.
  const [inviteLang, setInviteLang] = useState('ru');
  const [inviteRole, setInviteRole] = useState('manager');
  const [inviteText, setInviteText] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const members = partner.members || [];
  // Старый сервер не отдаёт места партнёра и не умеет менять роль — тогда без колонки «Места» и правки.
  const placesKnown = Array.isArray(partner.places);

  const invite = async (e) => {
    e.preventDefault();
    try {
      setBusy(true);
      setError(null);
      const response = await partnersAdminAPI.invite(partner.id, email.trim(), inviteLang, inviteRole);
      setInviteText(response.data.invite_text);
      setEmail('');
      onChanged();
    } catch (err) {
      setError(parseApiError(err, 'Не удалось пригласить'));
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (member) => {
    if (!window.confirm(`Отозвать доступ ${member.email}?`)) return;
    try {
      await partnersAdminAPI.revokeMember(partner.id, member.id);
      onChanged();
    } catch (err) {
      setError(parseApiError(err, 'Не удалось отозвать доступ'));
    }
  };

  const columns = placesKnown ? 7 : 6;

  return (
    <div className="space-y-4">
      <FormErrorAlert message={error} />
      <form onSubmit={invite} className="rounded-xl border border-aspectum-border bg-aspectum-surface p-4 space-y-3">
        <div className="text-sm font-medium text-aspectum-text-strong">Предоставить доступ к кабинету</div>
        <p className="text-xs text-aspectum-text-subtle">
          Доступ получит пользователь, который войдёт в Аспектум с этим адресом электронной почты и подтвердит его.
          Если учётная запись уже существует, доступ предоставляется сразу. Приглашение отправляется вручную: ниже
          появится готовый текст. Владельца назначаем мы; менеджера, бухгалтера, контролёра и гида владелец может
          пригласить сам (раздел «Сотрудники» кабинета).
        </p>
        <div className="flex flex-wrap gap-2">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="manager@partner.ru"
            className="flex-1 min-w-[16rem] px-3 py-2 border border-aspectum-border rounded-lg text-sm"
          />
          <select
            aria-label="Роль приглашённого"
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value)}
            title={roleHint(inviteRole)}
            className={SELECT}
          >
            {MEMBER_ROLES.map((role) => (
              <option key={role.value} value={role.value}>{role.label}</option>
            ))}
          </select>
          <select
            value={inviteLang}
            onChange={(e) => setInviteLang(e.target.value)}
            title="Язык текста приглашения"
            className={SELECT}
          >
            {PARTNER_LANGS.map((lang) => (
              <option key={lang.value} value={lang.value}>{lang.label}</option>
            ))}
          </select>
          <button type="submit" className={PRIMARY} disabled={busy}>Пригласить</button>
        </div>
        <p className="text-xs text-aspectum-text-subtle">
          {MEMBER_ROLE_LABELS[inviteRole]}: {roleHint(inviteRole)}.
          {placesKnown ? ' Ограничить местами можно после приглашения — кнопка «Изменить» в списке.' : ''}
        </p>
        {inviteText && (
          <div className="rounded-lg bg-aspectum-surface-muted border border-aspectum-border p-3 text-sm space-y-2">
            <div className="whitespace-pre-wrap">{inviteText}</div>
            <button type="button" className={BUTTON} onClick={() => navigator.clipboard?.writeText(inviteText)}>
              Скопировать текст
            </button>
          </div>
        )}
      </form>

      <div className="overflow-x-auto rounded-xl border border-aspectum-border bg-aspectum-surface p-4">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-aspectum-text-subtle">
              <th className="py-1 pr-3">Почта</th>
              <th className="py-1 pr-3">Роль</th>
              {placesKnown && <th className="py-1 pr-3">Места</th>}
              <th className="py-1 pr-3">Статус</th>
              <th className="py-1 pr-3">Приглашён</th>
              <th className="py-1 pr-3">Вошёл</th>
              <th className="py-1" />
            </tr>
          </thead>
          <tbody>
            {members.map((member) => {
              const active = member.status !== 'revoked';
              return [
                <tr key={member.id} className="border-t border-aspectum-border-subtle">
                  <td className="py-1 pr-3">{member.email}</td>
                  <td className="py-1 pr-3">{MEMBER_ROLE_LABELS[member.role] || member.role || MEMBER_ROLE_LABELS.manager}</td>
                  {placesKnown && <td className="py-1 pr-3 text-aspectum-text-subtle">{memberPlacesText(member)}</td>}
                  <td className="py-1 pr-3">{MEMBER_STATUS_LABELS[member.status] || member.status}</td>
                  <td className="py-1 pr-3">{formatDate(member.created_at)}</td>
                  <td className="py-1 pr-3">{member.accepted_at ? formatDate(member.accepted_at) : '—'}</td>
                  <td className="py-1 text-right whitespace-nowrap">
                    {active && placesKnown && (
                      <button
                        type="button"
                        className={`${SMALL_BUTTON} mr-2`}
                        onClick={() => setEditingId(editingId === member.id ? null : member.id)}
                      >
                        Изменить
                      </button>
                    )}
                    {active && (
                      <button type="button" className="text-xs text-aspectum-danger-strong hover:underline" onClick={() => revoke(member)}>
                        Отозвать
                      </button>
                    )}
                  </td>
                </tr>,
                editingId === member.id && active ? (
                  <tr key={`${member.id}-edit`}>
                    <td colSpan={columns} className="pb-2">
                      <MemberEditor
                        partner={partner}
                        member={member}
                        onCancel={() => setEditingId(null)}
                        onSaved={() => { setEditingId(null); onChanged(); }}
                      />
                    </td>
                  </tr>
                ) : null,
              ];
            })}
            {!members.length && (
              <tr><td colSpan={columns} className="py-2 text-aspectum-text-subtle">Доступ к кабинету пока не предоставлен.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
