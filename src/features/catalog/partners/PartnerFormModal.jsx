import { useEffect, useState } from 'react';
import { partnersAdminAPI } from '../../../api/partners';
import { Field, FormActions, TextInput, Textarea } from '../../../components/ui/FormField';
import Modal from '../../../components/ui/Modal';
import { parseApiError } from '../../../utils/apiError';
import FormErrorAlert from '../shared/components/FormErrorAlert';
import { agentPatch, agentValues, supportsAgents } from './agent';
import AgentFields from './AgentFields';
import { LEGAL_FORMS, PARTNER_STATUSES, UNLIMITED_MONTHS } from './partnerFormat';
import { CabinetTermsFields, RequisitesFields } from './PartnerTermsFields';
import { supportsTerms, termsPayload, termsValues } from './partnerTerms';

function emptyPartner() {
  return {
    name: '',
    status: 'active',
    commission_percent: '',
    attribution_months: 24,
    contact_name: '',
    contact_email: '',
    contact_phone: '',
    legal_name: '',
    legal_form: '',
    inn: '',
    notes: '',
  };
}

export default function PartnerFormModal({ open, partner, onClose, onSaved }) {
  const [values, setValues] = useState(emptyPartner());
  const [agent, setAgent] = useState(agentValues(null));
  const [terms, setTerms] = useState(termsValues(null));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setValues(partner ? {
      ...emptyPartner(),
      ...partner,
      commission_percent: partner.commission_percent ?? '',
    } : emptyPartner());
    setAgent(agentValues(partner));
    setTerms(termsValues(partner));
  }, [open, partner]);

  // Новый партнёр: поля агента показываем всегда (сервер их примет или
  // проигнорирует); у старой карточки — только если сервер их отдаёт.
  const agentFields = !partner?.id || supportsAgents(partner);
  // Так же условия кабинета и реквизиты: доля с продаж, тип, выплаты, банк.
  const termsFields = !partner?.id || supportsTerms(partner);

  const set = (key) => (e) => setValues((prev) => ({ ...prev, [key]: e.target.value }));
  const unlimited = Number(values.attribution_months) >= UNLIMITED_MONTHS;
  const innHint = LEGAL_FORMS.find((item) => item.value === values.legal_form)?.innHint || '10 или 12 цифр';

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      name: values.name,
      status: values.status,
      commission_percent: values.commission_percent === '' ? null : String(values.commission_percent).replace(',', '.'),
      attribution_months: Number(values.attribution_months) || 24,
      contact_name: values.contact_name || '',
      contact_email: values.contact_email || '',
      contact_phone: values.contact_phone || '',
      legal_name: values.legal_name || '',
      legal_form: values.legal_form || '',
      inn: (values.inn || '').trim(),
      notes: values.notes || '',
      ...(agentFields ? agentPatch(partner, agent) : {}),
      ...(termsFields ? termsPayload(terms) : {}),
    };
    try {
      setSaving(true);
      setError(null);
      const response = partner?.id
        ? await partnersAdminAPI.update(partner.id, payload)
        : await partnersAdminAPI.create(payload);
      onSaved?.(response.data);
    } catch (err) {
      setError(parseApiError(err, 'Не удалось сохранить партнёра'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={partner?.id ? 'Партнёр' : 'Новый партнёр'} size="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormErrorAlert message={error} />

        <Field label="Название" required>
          <TextInput value={values.name} onChange={set('name')} maxLength={200} required />
        </Field>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Field label="Статус" hint="У приостановленного коды не активируются">
            <select
              value={values.status}
              onChange={set('status')}
              className="w-full px-3 py-2 border border-aspectum-border rounded-lg text-sm focus:ring-2 focus:ring-aspectum-focus outline-none"
            >
              {PARTNER_STATUSES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </Field>
          <Field label="Комиссия, %" hint="Пусто — не начисляется. Меняется только для новых продаж">
            <TextInput type="number" min={0} max={100} step="0.01" value={values.commission_percent} onChange={set('commission_percent')} />
          </Field>
          <Field label="Срок начислений, мес." hint="После активации кода. Новое значение — для новых клиентов">
            <TextInput
              type="number"
              min={1}
              max={UNLIMITED_MONTHS - 1}
              value={unlimited ? '' : values.attribution_months}
              onChange={set('attribution_months')}
              disabled={unlimited}
            />
            <label className="mt-2 inline-flex items-center gap-2 text-sm text-aspectum-text">
              <input
                type="checkbox"
                checked={unlimited}
                onChange={(e) => setValues((prev) => ({ ...prev, attribution_months: e.target.checked ? UNLIMITED_MONTHS : 24 }))}
              />
              Бессрочно
            </label>
          </Field>
        </div>

        {termsFields && <CabinetTermsFields partner={partner} values={terms} onChange={setTerms} />}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Field label="Форма" hint="От неё зависит, как платить комиссию">
            <select
              value={values.legal_form || ''}
              onChange={set('legal_form')}
              className="w-full px-3 py-2 border border-aspectum-border rounded-lg text-sm focus:ring-2 focus:ring-aspectum-focus outline-none"
            >
              <option value="">Не указана</option>
              {LEGAL_FORMS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </Field>
          <Field label={values.legal_form === 'self_employed' ? 'ФИО' : 'Юр. название'}>
            <TextInput value={values.legal_name} onChange={set('legal_name')} maxLength={300} />
          </Field>
          <Field label="ИНН" hint={innHint}>
            <TextInput value={values.inn} onChange={set('inn')} maxLength={12} inputMode="numeric" />
          </Field>
        </div>

        {termsFields && <RequisitesFields values={terms} onChange={setTerms} />}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Field label="Контактное лицо">
            <TextInput value={values.contact_name} onChange={set('contact_name')} maxLength={200} />
          </Field>
          <Field label="Почта для связи">
            <TextInput type="email" value={values.contact_email} onChange={set('contact_email')} />
          </Field>
          <Field label="Телефон">
            <TextInput value={values.contact_phone} onChange={set('contact_phone')} maxLength={40} />
          </Field>
        </div>

        {agentFields && <AgentFields open={open} partner={partner} values={agent} onChange={setAgent} />}

        <Field label="Заметки" hint="Видны только нам, партнёру не показываются">
          <Textarea rows={3} value={values.notes} onChange={set('notes')} />
        </Field>

        {saving && values.legal_form === 'self_employed' && (values.inn || '').trim() && (
          <p className="text-sm text-aspectum-text-subtle">Проверяем статус самозанятого в ФНС — это может занять до минуты.</p>
        )}

        <FormActions saving={saving} saveLabel={partner?.id ? 'Сохранить' : 'Создать'} onCancel={onClose} />
      </form>
    </Modal>
  );
}
