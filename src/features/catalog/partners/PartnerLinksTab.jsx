import { useCallback, useEffect, useMemo, useState } from 'react';
import { partnerReportsAPI, partnersAdminAPI } from '../../../api/partners';
import { Field, TextInput } from '../../../components/ui/FormField';
import { parseApiError } from '../../../utils/apiError';
import FormErrorAlert from '../shared/components/FormErrorAlert';
import { downloadBlob, formatDate } from './partnerFormat';

const BUTTON = 'px-3 py-1.5 text-xs font-medium rounded-md border border-aspectum-border bg-aspectum-surface hover:bg-aspectum-surface-muted disabled:opacity-50';
const PERIOD_BUTTON = 'px-3 py-2 text-sm font-medium rounded-lg border border-aspectum-border bg-aspectum-surface hover:bg-aspectum-surface-muted disabled:opacity-50';
const PRIMARY = 'px-3 py-2 text-sm font-medium rounded-lg bg-aspectum-primary text-aspectum-on-accent hover:bg-aspectum-primary-hover disabled:opacity-50';
const DEVICE_LABELS = { ios: 'iPhone', android: 'Android', desktop: 'компьютер', other: 'другое' };
// Свой код: как у сервера — 6–8 знаков, заглавные латинские буквы и цифры без I, O, 0, 1.
const CUSTOM_CODE_RE = /^[A-HJ-NP-Z2-9]{6,8}$/;

function LinkQr({ partnerId, code }) {
  const [url, setUrl] = useState('');

  useEffect(() => {
    let objectUrl = '';
    let cancelled = false;
    partnerReportsAPI
      .linkQr(partnerId, code, 'png')
      .then((response) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(response.data);
        setUrl(objectUrl);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [partnerId, code]);

  return (
    <div className="w-28 h-28 shrink-0 rounded-lg border border-aspectum-border bg-white grid place-items-center overflow-hidden">
      {url ? <img src={url} alt={`QR ${code}`} className="w-full h-full object-contain" /> : <span className="text-xs text-neutral-700">QR…</span>}
    </div>
  );
}

// День отчёта приходит строкой ГГГГ-ММ-ДД в поясе сервера: new Date() прочёл
// бы её как полночь UTC и западнее Гринвича показал бы предыдущий день.
function formatDay(value) {
  const [year, month, day] = String(value || '').split('-');
  return year && month && day ? `${day}.${month}.${year}` : '—';
}

// Переходы по дням: столбики по высоте, подпись — при наведении.
function DailyBars({ days }) {
  const max = Math.max(1, ...days.map((day) => day.visits));
  return (
    <div>
      <div className="flex gap-px h-24 border-b border-aspectum-border">
        {days.map((day) => (
          <div
            key={day.date}
            className="flex-1 h-full flex flex-col justify-end"
            title={`${formatDay(day.date)}: переходов ${day.visits}, клиентов ${day.clients}`}
          >
            {day.visits > 0 ? (
              <div
                className="bg-aspectum-info-strong/80 rounded-t-sm"
                style={{ height: `${Math.max(4, (day.visits / max) * 100)}%` }}
              />
            ) : null}
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-aspectum-text-subtle">
        <span>{days.length ? formatDay(days[0].date) : ''}</span>
        <span>{days.length ? formatDay(days[days.length - 1].date) : ''}</span>
      </div>
    </div>
  );
}

function LinkRow({ partnerId, link, onChanged, onError }) {
  const [label, setLabel] = useState(link.label);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => setLabel(link.label), [link.label]);

  const save = async (patch) => {
    try {
      setBusy(true);
      await partnersAdminAPI.updateLink(partnerId, link.id, patch);
      await onChanged();
    } catch (err) {
      onError(parseApiError(err, 'Не удалось сохранить ссылку'));
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const download = async (type) => {
    try {
      const response = await partnerReportsAPI.linkQr(partnerId, link.code, type, true);
      downloadBlob(`aspectum-qr-${link.code}.${type}`, response.data);
    } catch (err) {
      onError(parseApiError(err, 'Не удалось скачать QR'));
    }
  };

  const devices = Object.entries(link.devices || {})
    .filter(([, count]) => count > 0)
    .map(([device, count]) => `${DEVICE_LABELS[device] || device} ${count}`)
    .join(' · ');

  return (
    <div className={`flex flex-wrap gap-4 items-start border-t border-aspectum-border-subtle pt-3 ${link.is_active ? '' : 'opacity-60'}`}>
      <LinkQr partnerId={partnerId} code={link.code} />
      <div className="min-w-0 flex-1 space-y-2 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-lg font-semibold tracking-wider">{link.code}</span>
          {!link.is_active ? <span className="text-xs rounded bg-aspectum-surface-subtle px-2 py-0.5 text-aspectum-text-subtle">выключена</span> : null}
        </div>
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            save({ label });
          }}
        >
          <TextInput
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Подпись: где стоит табличка"
            maxLength={120}
          />
          {label !== link.label ? (
            <button type="submit" className={BUTTON} disabled={busy}>Сохранить подпись</button>
          ) : null}
        </form>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs text-aspectum-text-subtle break-all">{link.url}</span>
          <button type="button" className={BUTTON} onClick={copy}>{copied ? 'Скопировано' : 'Скопировать ссылку'}</button>
        </div>
        <div className="text-xs text-aspectum-text-subtle">
          За период: переходов <b>{link.visits}</b>, клиентов <b>{link.clients}</b> · всего: переходов {link.visits_total},
          клиентов {link.clients_total}
          {devices ? ` · ${devices}` : ''}
          {link.last_visit_at ? ` · последний переход ${formatDate(link.last_visit_at, true)}` : ''}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={BUTTON} onClick={() => download('svg')}>QR для печати (SVG)</button>
          <button type="button" className={BUTTON} onClick={() => download('png')}>QR картинкой (PNG)</button>
          <button type="button" className={BUTTON} disabled={busy} onClick={() => save({ is_active: !link.is_active })}>
            {link.is_active ? 'Выключить' : 'Включить'}
          </button>
        </div>
      </div>
    </div>
  );
}

// QR-ссылки стоек партнёра (AspectumAPI docs/PARTNER_LINKS.md): короткий адрес
// /q/<код> на табличке. Переход считается, а кто после него вошёл или
// зарегистрировался, закрепляется за партнёром, как по партнёрскому коду.
export default function PartnerLinksTab({ partnerId }) {
  const [period, setPeriod] = useState({ from: '', to: '' });
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);
  const [form, setForm] = useState({ label: '', code: '' });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(null);
      const response = await partnersAdminAPI.links(partnerId, {
        from: period.from || undefined,
        to: period.to || undefined,
      });
      setReport(response.data);
    } catch (err) {
      setError(parseApiError(err, 'Не удалось загрузить ссылки'));
    }
  }, [partnerId, period]);

  useEffect(() => {
    load();
  }, [load]);

  const codeError = useMemo(
    () => (form.code && !CUSTOM_CODE_RE.test(form.code) ? '6–8 знаков: заглавные латинские буквы и цифры без I, O, 0, 1' : ''),
    [form.code],
  );

  const create = async (e) => {
    e.preventDefault();
    if (codeError) return;
    try {
      setBusy(true);
      setError(null);
      await partnersAdminAPI.createLink(partnerId, { label: form.label.trim(), code: form.code });
      setForm({ label: '', code: '' });
      await load();
    } catch (err) {
      setError(parseApiError(err, 'Не удалось создать ссылку'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <FormErrorAlert message={error} />
      <div className="rounded-xl border border-aspectum-border bg-aspectum-surface p-4 space-y-3">
        <div className="text-sm font-medium text-aspectum-text-strong">Новая QR-ссылка</div>
        <p className="text-xs text-aspectum-text-subtle">
          Одна ссылка — одна табличка (стойка): ресепшн, ресторан, номер. Человек сканирует QR, переход считается, а
          если после этого он входит или регистрируется — становится клиентом партнёра (один раз на аккаунт, как по
          партнёрскому коду). Ссылки не удаляются: выключенная ведёт на сайт, но не считает и не закрепляет.
        </p>
        <form onSubmit={create} className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <Field label="Подпись">
            <TextInput
              value={form.label}
              onChange={(e) => setForm((prev) => ({ ...prev, label: e.target.value }))}
              placeholder="Ресепшн"
              maxLength={120}
            />
          </Field>
          <Field label="Свой код (необязательно)" error={codeError}>
            <TextInput
              value={form.code}
              onChange={(e) => setForm((prev) => ({ ...prev, code: e.target.value.toUpperCase().trim() }))}
              placeholder="подберём сами"
              maxLength={8}
            />
          </Field>
          <div>
            <button type="submit" className={PRIMARY} disabled={busy || Boolean(codeError)}>Создать ссылку</button>
          </div>
        </form>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <Field label="С">
          <TextInput type="date" value={period.from} onChange={(e) => setPeriod((p) => ({ ...p, from: e.target.value }))} />
        </Field>
        <Field label="По">
          <TextInput type="date" value={period.to} onChange={(e) => setPeriod((p) => ({ ...p, to: e.target.value }))} />
        </Field>
        <button type="button" className={PERIOD_BUTTON} onClick={() => setPeriod({ from: '', to: '' })}>Последние 30 дней</button>
      </div>

      {report && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              ['Переходов за период', report.totals.visits],
              ['Клиентов за период', report.totals.clients],
              ['Переходов всего', report.totals.visits_total],
              ['Клиентов всего', report.totals.clients_total],
            ].map(([title, value]) => (
              <div key={title} className="rounded-xl border border-aspectum-border bg-aspectum-surface p-4">
                <div className="text-xs uppercase tracking-wide text-aspectum-text-subtle">{title}</div>
                <div className="mt-1 text-lg font-semibold text-aspectum-text">{value}</div>
              </div>
            ))}
          </div>
          {report.by_day.length > 0 && (
            <div className="rounded-xl border border-aspectum-border bg-aspectum-surface p-4">
              <div className="mb-2 text-sm font-medium text-aspectum-text-strong">
                Переходы по дням ({formatDay(report.period.from)} — {formatDay(report.period.to)})
              </div>
              <DailyBars days={report.by_day} />
            </div>
          )}
          <div className="rounded-xl border border-aspectum-border bg-aspectum-surface p-4 space-y-3">
            <div className="text-sm font-medium text-aspectum-text-strong">Ссылки партнёра</div>
            {report.links.length === 0 ? (
              <p className="text-sm text-aspectum-text-subtle">Ссылок пока нет — создайте первую выше.</p>
            ) : (
              report.links.map((link) => (
                <LinkRow key={link.id} partnerId={partnerId} link={link} onChanged={load} onError={setError} />
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}
