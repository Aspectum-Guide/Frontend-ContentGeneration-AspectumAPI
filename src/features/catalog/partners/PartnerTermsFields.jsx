import { Field, TextInput } from '../../../components/ui/FormField';
import { CAPABILITIES, PAYOUT_SCHEDULES, capabilitiesText } from './partnerFormat';
import { toggleCapability } from './partnerTerms';

const SELECT_CLASS = 'w-full px-3 py-2 border border-aspectum-border rounded-lg text-sm focus:ring-2 focus:ring-aspectum-focus outline-none';

/** Доля сервиса с продаж, выплаты и тип организации — блок формы карточки. */
export function CabinetTermsFields({ partner, values, onChange }) {
  const set = (key) => (e) => onChange({ ...values, [key]: e.target.value });
  const detected = capabilitiesText(partner?.effective_capabilities, { inline: true });
  const capabilitiesHint = values.capabilities.length
    ? 'Снимите все отметки, чтобы тип определялся автоматически'
    : `Пусто — определяется автоматически${detected ? `. Сейчас: ${detected}` : ''}`;

  return (
    <div className="space-y-3 rounded-lg border border-aspectum-border p-3">
      <div className="text-sm font-semibold text-aspectum-text">Продажи и кабинет</div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Field
          label="Доля сервиса с продаж, %"
          hint="Удерживаем с каждой оплаченной брони его предложений, остальное выплачиваем партнёру. Пусто — условия не заданы, к выплате не начисляется. Новое значение — для новых продаж"
        >
          <TextInput
            type="number"
            min={0}
            max={100}
            step="0.01"
            value={values.sales_fee_percent}
            onChange={set('sales_fee_percent')}
          />
        </Field>
        <Field label="Выплаты" hint="Каждую неделю или месяц — заявка на всё доступное создаётся сама (по понедельникам или 1-го числа)">
          <select aria-label="Выплаты" value={values.payout_schedule} onChange={set('payout_schedule')} className={SELECT_CLASS}>
            {PAYOUT_SCHEDULES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </Field>
      </div>
      <Field label="Тип организации" hint={capabilitiesHint}>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {CAPABILITIES.map((item) => (
            <label key={item.value} className="inline-flex items-center gap-2 text-sm text-aspectum-text">
              <input
                type="checkbox"
                checked={values.capabilities.includes(item.value)}
                onChange={() => onChange({ ...values, capabilities: toggleCapability(values.capabilities, item.value) })}
              />
              {item.label}
            </label>
          ))}
        </div>
      </Field>
    </div>
  );
}

/** КПП, ОГРН, адрес и банк — для ежемесячного отчёта, акта и выплат. */
export function RequisitesFields({ values, onChange }) {
  const set = (key) => (e) => onChange({ ...values, [key]: e.target.value });

  return (
    <div className="space-y-3 rounded-lg border border-aspectum-border p-3">
      <div className="text-sm font-semibold text-aspectum-text">Реквизиты для отчётов и выплат</div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Field label="КПП" hint="9 цифр, у организаций">
          <TextInput value={values.kpp} onChange={set('kpp')} maxLength={12} inputMode="numeric" />
        </Field>
        <Field label="ОГРН / ОГРНИП" hint="13 цифр, у ИП — 15">
          <TextInput value={values.ogrn} onChange={set('ogrn')} maxLength={20} inputMode="numeric" />
        </Field>
        <Field label="Юридический адрес">
          <TextInput value={values.address} onChange={set('address')} maxLength={300} />
        </Field>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Field label="Банк">
          <TextInput value={values.bank_name} onChange={set('bank_name')} maxLength={200} />
        </Field>
        <Field label="БИК" hint="9 цифр">
          <TextInput value={values.bank_bik} onChange={set('bank_bik')} maxLength={12} inputMode="numeric" />
        </Field>
        <Field label="Расчётный счёт" hint="20 цифр">
          <TextInput value={values.bank_account} onChange={set('bank_account')} maxLength={30} inputMode="numeric" />
        </Field>
        <Field label="Корр. счёт" hint="20 цифр">
          <TextInput value={values.bank_corr_account} onChange={set('bank_corr_account')} maxLength={30} inputMode="numeric" />
        </Field>
      </div>
    </div>
  );
}
