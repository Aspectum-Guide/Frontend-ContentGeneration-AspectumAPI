// Деньги в реестре хранятся в копейках/центах.
export function formatMoney(minor, currency) {
  if (minor === null || minor === undefined) return '—';
  const value = Number(minor) / 100;
  try {
    return new Intl.NumberFormat('ru-RU', {
      style: 'currency',
      currency: currency || 'RUB',
      minimumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency || ''}`.trim();
  }
}

export function formatDate(value, withTime = false) {
  if (!value) return '—';
  const date = new Date(value);
  return withTime
    ? date.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : date.toLocaleDateString('ru-RU');
}

export function downloadTextFile(filename, text, type = 'text/csv;charset=utf-8') {
  downloadBlob(filename, new Blob([text], { type }));
}

export function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const PARTNER_STATUSES = [
  { value: 'active', label: 'Активен' },
  { value: 'suspended', label: 'Приостановлен' },
];

// Форма партнёра. Самозанятого с ИНН сохраняем, только если ФНС подтвердила
// статус; без ИНН — без проверки, но заявку на выплату без ИНН не принять.
export const LEGAL_FORMS = [
  { value: 'company', label: 'Организация (ООО, АО)', innHint: '10 цифр' },
  { value: 'sole_proprietor', label: 'ИП', innHint: '12 цифр' },
  { value: 'self_employed', label: 'Самозанятый (НПД)', innHint: '12 цифр; если указан — при сохранении проверим статус в ФНС' },
  { value: 'foreign', label: 'Иностранная организация', innHint: 'если есть российский — 10 цифр' },
];

export function legalFormLabel(value) {
  return LEGAL_FORMS.find((item) => item.value === value)?.label || 'Форма не указана';
}

// Последний ответ ФНС о статусе самозанятого: проверяем при сохранении карточки и при заявке на выплату.
export const NPD_STATUS = {
  active: { label: 'Статус подтверждён ФНС', tone: 'success' },
  not_registered: { label: 'ФНС: статус не действует', tone: 'danger' },
  error: { label: 'ФНС: проверить не удалось', tone: 'warning' },
};

export const PAYOUT_STATUSES = {
  requested: { label: 'Ждёт выплаты', tone: 'warning' },
  paid: { label: 'Выплачена', tone: 'success' },
  rejected: { label: 'Отклонена', tone: 'neutral' },
};

export const MEMBER_STATUS_LABELS = {
  invited: 'Приглашён',
  active: 'Есть доступ',
  revoked: 'Доступ отозван',
};

// Роль в кабинете партнёра. Значения manager и staff прежние (их понимают
// выпущенные приложения), подписи — как в кабинете. Владельца назначаем мы,
// остальных владелец может пригласить сам.
export const MEMBER_ROLES = [
  { value: 'manager', label: 'Владелец', hint: 'весь кабинет: продажи и выплаты, коды, страница, гости, сотрудники и реквизиты' },
  { value: 'editor', label: 'Менеджер', hint: 'страница, предложения, расписание, гости, переписка, отзывы и коды — без денег' },
  { value: 'accountant', label: 'Бухгалтер', hint: 'продажи, выплаты, документы, коды и QR' },
  { value: 'staff', label: 'Контролёр', hint: 'сканер билетов, гости на сегодня и переписка с гостями' },
  { value: 'guide', label: 'Гид', hint: 'гости, сканер билетов и переписка с гостями' },
];

export const MEMBER_ROLE_LABELS = Object.fromEntries(MEMBER_ROLES.map((role) => [role.value, role.label]));

/** Места сотрудника для таблицы: пусто — все места партнёра. */
export function memberPlacesText(member) {
  const places = Array.isArray(member?.places) ? member.places : [];
  if (!places.length) return 'Все места';
  return places.map((place) => place?.name || place?.title || '—').join(', ');
}

// Тип организации (возможности кабинета). Пусто — сервер определяет сам:
// есть предложения — продаёт, есть места или музей — музей, задана комиссия или
// есть QR-стойки и клиенты — приводит гостей, подключил партнёров — агент.
export const CAPABILITIES = [
  { value: 'sells', label: 'Продаёт билеты и экскурсии' },
  { value: 'museum', label: 'Музей' },
  { value: 'referrer', label: 'Приводит гостей по кодам и QR' },
  { value: 'agent', label: 'Подключает партнёров' },
];

/** Типы через запятую; inline — со строчной буквы, для середины фразы («QR» не трогаем). */
export function capabilitiesText(values, { inline = false } = {}) {
  const list = Array.isArray(values) ? values : [];
  return CAPABILITIES
    .filter((item) => list.includes(item.value))
    .map((item) => (inline ? item.label.charAt(0).toLowerCase() + item.label.slice(1) : item.label))
    .join(', ');
}

// Выплаты партнёру его денег с продаж: по запросу или заявка создаётся сама.
export const PAYOUT_SCHEDULES = [
  { value: '', label: 'По запросу партнёра' },
  { value: 'weekly', label: 'Каждую неделю' },
  { value: 'monthly', label: 'Каждый месяц' },
];

export function payoutScheduleLabel(value) {
  return PAYOUT_SCHEDULES.find((item) => item.value === (value || ''))?.label || value;
}

// Заявка на новую организацию из кабинета («Добавить организацию»).
export const APPLICATION_STATUSES = {
  new: { label: 'Новая', tone: 'warning' },
  approved: { label: 'Одобрена', tone: 'success' },
  rejected: { label: 'Отклонена', tone: 'neutral' },
};

// Заявка на подключение системы бронирования; ответ (note) партнёр видит в кабинете.
export const INTEGRATION_STATUSES = {
  new: { label: 'Новая', tone: 'warning' },
  in_progress: { label: 'В работе', tone: 'info' },
  connected: { label: 'Подключено', tone: 'success' },
  declined: { label: 'Не подключаем', tone: 'neutral' },
};

// Название из мультиязычного словаря (как в каталоге: сначала русский).
export function pickTitle(value) {
  if (!value || typeof value !== 'object') return String(value || '');
  return value.ru || value.en || Object.values(value).find(Boolean) || '';
}

// Срок начислений: 1200 мес. — бессрочно.
export const UNLIMITED_MONTHS = 1200;

export function formatAttributionMonths(months, suffix = '') {
  if (Number(months) >= UNLIMITED_MONTHS) return 'бессрочно';
  return `${months}${suffix}`;
}

export const CODE_REQUEST_KINDS = { codes: 'Партнёрские коды', stands: 'QR-стойки' };
export const CODE_REQUEST_STATUSES = { open: 'Открыта', done: 'Выполнена', rejected: 'Отклонена' };

/** Список заявок ({ count, page, page_size, results, counts }) в одном виде; пустой ответ — пустой список. */
export function requestListState(data) {
  return {
    results: Array.isArray(data?.results) ? data.results : [],
    count: Number(data?.count) || 0,
    page: Number(data?.page) || 1,
    pageSize: Number(data?.page_size) || 50,
    counts: data?.counts && typeof data.counts === 'object' ? data.counts : {},
  };
}
