// Модерация правок партнёров: «было → стало» по частям, конфликты, откат,
// предпросмотр на сайте. Сервер — AspectumAPI PartnersAPI (docs/PARTNER_STUDIO.md).
import { runtimeConfig, isRuContour } from '../../../config/runtime';
import { TEXT_LANGS, pickText } from './tourFormat';

// Подписи частей карточки (те же ключи, что у сервера: services/merge.py).
export const UNIT_LABELS = {
  title: 'Название',
  description: 'Описание',
  city: 'Город',
  meeting: 'Место встречи / адрес',
  info: 'Коротко, часы, «Важно знать»',
  cover: 'Обложка',
  gallery: 'Фото',
  itinerary: 'Маршрут',
  inclusions: 'Что включено',
  tickets: 'Билеты и цены',
  page_description: 'Описание',
  logo: 'Логотип',
  page_cover: 'Обложка',
  photos: 'Фото',
  places: 'Места',
  crops: 'Кадры фото',
};

export const KIND_LABELS = {
  tour: 'Экскурсия',
  admission: 'Входной билет',
  page: 'Страница партнёра',
  place: 'Гид места',
  exhibit: 'Экспонат',
  guide: 'Гид',
};

// ── гиды мест и экспонатов ────────────────────────────────────────────────────

// Части гида с сервера: title.ru, description.en, info.author.ru, info.date,
// info.size, chapters.<id главы>.text.ru (services/guides.py).
const GUIDE_FIELDS = {
  title: 'Название',
  description: 'Описание',
  'info.author': 'Автор',
  'info.author_life': 'Годы жизни автора',
  'info.date': 'Датировка',
  'info.technique': 'Материал и техника',
  'info.size': 'Размер, см',
  'info.inventory': 'Инвентарный номер',
  audio: 'Своя запись',
};

export const isGuideUnit = (unit) => typeof unit === 'string' && unit.includes('.');

/** «Глава: текст · EN», «Датировка», «Название · RU». */
export function guideUnitLabel(unit) {
  const parts = String(unit || '').split('.');
  let label;
  let lang = null;
  if (parts[0] === 'chapters' && parts.length === 4) {
    label = parts[2] === 'title' ? 'Глава: название' : 'Глава: текст';
    lang = parts[3];
  } else if (parts[0] === 'info') {
    label = GUIDE_FIELDS[`info.${parts[1]}`] || unit;
    lang = parts[2] || null;
  } else {
    label = GUIDE_FIELDS[parts[0]] || unit;
    lang = parts[1] || null;
  }
  return lang ? `${label} · ${lang.toUpperCase()}` : label;
}

/** Значение части гида строкой: размер — «54 × 75», остальное как есть. */
export function guideValueText(unit, value) {
  if (value == null) return '';
  if (String(unit).endsWith('info.size') && typeof value === 'object') {
    return [value.w, value.h].filter((n) => n != null).join(' × ');
  }
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

/** Языки, где текст гида новее звука, — подписью «RU, EN». */
export const staleLabel = (langs) => (langs || []).map((lang) => String(lang).toUpperCase()).join(', ');

// Части, где значение — фото (id или список id).
export const PHOTO_UNITS = new Set(['cover', 'gallery', 'logo', 'page_cover', 'photos']);
const SINGLE_PHOTO_UNITS = new Set(['cover', 'logo', 'page_cover']);
// Многоязычные тексты.
const TEXT_UNITS = new Set(['title', 'description', 'page_description']);

export const unitLabel = (unit) => UNIT_LABELS[unit] || (isGuideUnit(unit) ? guideUnitLabel(unit) : unit);

export const isPhotoUnit = (unit) => PHOTO_UNITS.has(unit);
export const isSinglePhotoUnit = (unit) => SINGLE_PHOTO_UNITS.has(unit);
export const isTextUnit = (unit) => TEXT_UNITS.has(unit);

const LANG_SHORT = Object.fromEntries(TEXT_LANGS.map((item) => [item.code, item.code.toUpperCase()]));

// ── сравнение текста ──────────────────────────────────────────────────────────

// Слова, пробелы и знаки препинания отдельными кусками: подсветка по словам,
// пробелы не теряются, а «Волге.» → «Волге с 2010 года.» не зачёркивает слово из-за точки.
export function tokenize(text) {
  return String(text || '').match(/\s+|[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu) || [];
}

// Больше этого (слов × слов) не считаем по словам: покажем «было» и «стало» целиком.
const MAX_DIFF_CELLS = 4_000_000;

/**
 * Разница двух последовательностей (наибольшая общая подпоследовательность):
 * [{ type: 'same' | 'del' | 'add', text }]. Соседние куски одного типа склеены.
 */
export function diffSequences(before, after, join = '') {
  const a = before || [];
  const b = after || [];
  if (a.length * b.length > MAX_DIFF_CELLS) {
    return [
      ...(a.length ? [{ type: 'del', text: a.join(join) }] : []),
      ...(b.length ? [{ type: 'add', text: b.join(join) }] : []),
    ];
  }
  const n = a.length;
  const m = b.length;
  const width = m + 1;
  const table = new Uint32Array((n + 1) * width);
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      table[i * width + j] = a[i] === b[j]
        ? table[(i + 1) * width + j + 1] + 1
        : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
    }
  }
  const out = [];
  const push = (type, text) => {
    const last = out[out.length - 1];
    if (last && last.type === type) last.text = `${last.text}${join}${text}`;
    else out.push({ type, text });
  };
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      push('same', a[i]);
      i += 1;
      j += 1;
    } else if (table[(i + 1) * width + j] >= table[i * width + j + 1]) {
      push('del', a[i]);
      i += 1;
    } else {
      push('add', b[j]);
      j += 1;
    }
  }
  while (i < n) push('del', a[i++]);
  while (j < m) push('add', b[j++]);
  return out;
}

/**
 * Разница по словам. Пробел между двумя изменёнными словами не считаем
 * общим: иначе «один день → несколько часов» распадается на чересполосицу
 * «один | несколько | день | часов». Внутри изменённого куска сначала
 * зачёркнутое, потом новое.
 */
export function diffWords(before, after) {
  const parts = diffSequences(tokenize(before), tokenize(after));
  const out = [];
  let del = '';
  let add = '';
  const flush = () => {
    if (del) out.push({ type: 'del', text: del });
    if (add) out.push({ type: 'add', text: add });
    del = '';
    add = '';
  };
  parts.forEach((part, index) => {
    const between = index > 0 && index < parts.length - 1 && parts[index - 1].type !== 'same' && parts[index + 1].type !== 'same';
    if (part.type === 'same' && !(between && !part.text.trim())) {
      flush();
      out.push({ ...part });
      return;
    }
    if (part.type !== 'add') del += part.text;
    if (part.type !== 'del') add += part.text;
  });
  flush();
  return out;
}

export const diffLines = (before, after) =>
  diffSequences(before || [], after || [], '\n').flatMap((part) =>
    part.text.split('\n').map((text) => ({ type: part.type, text }))
  );

/** Многоязычный текст: только языки, где есть разница, — [{ lang, label, parts }]. */
export function textChanges(before, after) {
  const old = before || {};
  const next = after || {};
  const langs = [...new Set([...Object.keys(old), ...Object.keys(next)])];
  const order = TEXT_LANGS.map((item) => item.code);
  langs.sort((x, y) => (order.indexOf(x) + 1 || 99) - (order.indexOf(y) + 1 || 99));
  return langs
    .filter((lang) => (old[lang] || '') !== (next[lang] || ''))
    .map((lang) => ({ lang, label: LANG_SHORT[lang] || lang.toUpperCase(), parts: diffWords(old[lang], next[lang]) }));
}

// ── части карточки строками ───────────────────────────────────────────────────

export function formatPrice(price, currency) {
  const number = Number(price);
  if (!Number.isFinite(number)) return `${price || ''} ${currency || ''}`.trim();
  const amount = number.toLocaleString('ru-RU', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  const sign = { RUB: '₽', EUR: '€', USD: '$' }[currency] || currency || '';
  return `${amount} ${sign}`.trim();
}

/**
 * Билеты: что поменялось по-человечески. Пары по порядку: то же название —
 * «цена было → стало», иначе «убран» / «новый».
 */
export function ticketChanges(before, after) {
  const old = before || [];
  const next = after || [];
  const changes = [];
  const count = Math.max(old.length, next.length);
  for (let index = 0; index < count; index += 1) {
    const a = old[index];
    const b = next[index];
    const nameA = a ? pickText(a.name) : '';
    const nameB = b ? pickText(b.name) : '';
    if (a && b && nameA === nameB) {
      const priceA = formatPrice(a.price, a.currency);
      const priceB = formatPrice(b.price, b.currency);
      if (priceA !== priceB) changes.push({ type: 'price', name: nameB, from: priceA, to: priceB });
      else if (JSON.stringify(a.name) !== JSON.stringify(b.name)) changes.push({ type: 'rename', name: nameB, from: nameA, to: nameB });
      continue;
    }
    if (a) changes.push({ type: 'del', name: nameA, from: formatPrice(a.price, a.currency) });
    if (b) changes.push({ type: 'add', name: nameB, to: formatPrice(b.price, b.currency) });
  }
  return changes;
}

/**
 * Значение части списком строк (для сравнения строками). ``ctx`` — как
 * назвать город и места: { cityName(id), placeName(id), lang }.
 */
export function unitLines(unit, value, ctx = {}) {
  const lang = ctx.lang || 'ru';
  if (value == null) return [];
  switch (unit) {
    case 'city':
      return [ctx.cityName?.(value) || String(value)];
    case 'meeting': {
      const lines = [];
      if (value.address) lines.push(value.address);
      if (value.lat != null && value.lon != null) lines.push(`Точка: ${value.lat}, ${value.lon}`);
      return lines;
    }
    case 'info':
      return (value || []).flatMap((block) => {
        const name = pickText(block.name, lang);
        const text = pickText(block.description, lang);
        return [`${name}:`, ...String(text || '').split('\n').map((line) => `  ${line}`)];
      });
    case 'itinerary':
      return (value || []).map((step, index) => {
        const minutes = step.duration_minutes ? ` (${step.duration_minutes} мин)` : '';
        const about = pickText(step.description, lang);
        return `${index + 1}. ${pickText(step.name, lang)}${minutes}${about ? ` — ${about}` : ''}`;
      });
    case 'inclusions':
      return [
        ...((value.included || []).map((item) => `Включено: ${pickText(item, lang)}`)),
        ...((value.excluded || []).map((item) => `Не включено: ${pickText(item, lang)}`)),
      ];
    case 'tickets':
      return (value || []).map((ticket) => `${pickText(ticket.name, lang)} — ${formatPrice(ticket.price, ticket.currency)}`);
    case 'places':
      return (value || []).map((id) => ctx.placeName?.(id) || `место ${String(id).slice(0, 8)}`);
    default:
      return Array.isArray(value) ? value.map(String) : [typeof value === 'object' ? JSON.stringify(value) : String(value)];
  }
}

/** Фото до и после: [{ id, state: 'same' | 'add' | 'del' }] (для галереи). */
export function photoChanges(before, after) {
  const old = Array.isArray(before) ? before : before ? [before] : [];
  const next = Array.isArray(after) ? after : after ? [after] : [];
  const oldSet = new Set(old);
  const nextSet = new Set(next);
  return [
    ...next.map((id) => ({ id, state: oldSet.has(id) ? 'same' : 'add' })),
    ...old.filter((id) => !nextSet.has(id)).map((id) => ({ id, state: 'del' })),
  ];
}

// ── конфликты ─────────────────────────────────────────────────────────────────

export const conflictUnits = (rows) => (rows || []).filter((row) => row.conflict).map((row) => row.unit);

/** Конфликты, по которым модератор ещё не выбрал версию. */
export const unresolvedConflicts = (rows, resolutions) =>
  conflictUnits(rows).filter((unit) => !['partner', 'live'].includes(resolutions?.[unit]));

/** Решения только по текущим конфликтам — лишнее сервер не ждёт. */
export function resolutionsFor(rows, resolutions) {
  const out = {};
  for (const unit of conflictUnits(rows)) {
    if (resolutions?.[unit] === 'partner' || resolutions?.[unit] === 'live') out[unit] = resolutions[unit];
  }
  return out;
}

/** Части из ответа 409 (conflicts / changed_since). */
export function errorUnits(error) {
  const fields = error?.response?.data?.fields;
  return fields && typeof fields === 'object' ? Object.keys(fields) : [];
}

export const errorCode = (error) => error?.response?.data?.code || null;

/** Понятный текст ошибки одобрения или отката. */
export function moderationErrorText(error, fallback = 'Не получилось') {
  const code = errorCode(error);
  const units = errorUnits(error).map(unitLabel).join(', ');
  switch (code) {
    case 'conflicts':
      return `Эти части поменяли и партнёр, и мы: ${units}. Выберите в строках выше, чья версия остаётся.`;
    case 'changed_since':
      return `Откатить нельзя: после одобрения уже меняли ${units.toLowerCase()}. Откат затёр бы эти правки.`;
    case 'not_latest':
      return 'Откатить можно только последнее одобрение.';
    case 'first_publication':
      return 'Это первая публикация — откатывать некуда. Предложение можно снять с платформы.';
    case 'not_rollbackable':
      return 'Это одобрение уже откатили.';
    default: {
      const detail = error?.response?.data?.detail;
      return `${detail || error?.message || fallback}${units && code !== 'incomplete' ? `: ${units}` : ''}`;
    }
  }
}

// ── очередь ───────────────────────────────────────────────────────────────────

/** Старые заявки сверху; без даты отправки — в конец. */
export function sortQueue(items) {
  return [...(items || [])].sort((a, b) => {
    const x = a.submitted_at || '9999';
    const y = b.submitted_at || '9999';
    return x < y ? -1 : x > y ? 1 : 0;
  });
}

export const queueItemPath = (item) => {
  if (item.type === 'page') return `/catalog/suppliers/pages/${item.partner_id}`;
  if (item.type === 'guide') return `/catalog/suppliers/guides/${item.id}`;
  return `/catalog/suppliers/${item.id}`;
};

/** Куда ведёт нить переписки: правка — её страница модерации, музей и общее — страница нити. */
export function threadPath(thread) {
  if (thread.type === 'tour') return `/catalog/suppliers/${thread.id}`;
  if (thread.type === 'guide') return `/catalog/suppliers/guides/${thread.id}`;
  if (thread.type === 'page') return `/catalog/suppliers/pages/${thread.partner_id || thread.id}`;
  return `/catalog/suppliers/threads/${thread.type}/${thread.id}?partner=${thread.partner_id}`;
}

export const THREAD_LABELS = {
  tour: 'Предложение',
  page: 'Страница',
  guide: 'Гид',
  museum: 'Музей: план, модель, скан',
  general: 'Общий вопрос',
};

/** Размер файла по-человечески: 2,4 МБ. */
export function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n >= 1024 * 1024) return `${(n / 1024 / 1024).toLocaleString('ru-RU', { maximumFractionDigits: 1 })} МБ`;
  if (n >= 1024) return `${Math.round(n / 1024)} КБ`;
  return `${n} Б`;
}

// ── предпросмотр на сайте ─────────────────────────────────────────────────────

export const PREVIEW_READY = 'aspectum-preview:ready';
export const PREVIEW_DATA = 'aspectum-preview:data';
export const PHONE_WIDTH = 390;
export const PHONE_HEIGHT = 780;
export const DESKTOP_WIDTH = 1280;
export const DESKTOP_HEIGHT = 800;

function toOrigin(raw) {
  try {
    return new URL(String(raw)).origin;
  } catch {
    return null;
  }
}

/**
 * Адрес сайта, который показывает предпросмотр. Порядок: настройка
 * контейнера (``window.__APP_CONFIG__.siteUrl``), переменная сборки
 * ``VITE_SITE_URL``, адрес админки без ``admin.``
 * (admin.dev3.aspectum-guide.ru → dev3.aspectum-guide.ru), локально — сайт
 * из ``npm run web`` (vite слушает 127.0.0.1:5173), иначе боевой сайт контура.
 * Один образ админки обслуживает разные стенды, поэтому адрес по умолчанию
 * выводится из адреса админки, а не зашивается при сборке.
 */
// Хосты, где сайт живёт не на «адресе админки без admin.»: на dev3 корень
// dev3.aspectum-guide.ru — это API, а сайт — dev3-webport.
const SITE_BY_ADMIN_HOST = {
  'admin.dev3.aspectum-guide.ru': 'https://dev3-webport.aspectum-guide.ru',
};

export function previewSiteOrigin(
  config = runtimeConfig(),
  location = typeof window !== 'undefined' ? window.location : { protocol: 'https:', hostname: '' },
  env = import.meta.env || {}
) {
  const explicit = toOrigin(config?.siteUrl) || toOrigin(env?.VITE_SITE_URL);
  if (explicit) return explicit;
  const host = String(location?.hostname || '');
  const protocol = location?.protocol === 'http:' ? 'http:' : 'https:';
  if (host === 'localhost' || host === '127.0.0.1') return 'http://127.0.0.1:5173';
  if (SITE_BY_ADMIN_HOST[host]) return SITE_BY_ADMIN_HOST[host];
  if (host.startsWith('admin.')) return `${protocol}//${host.slice('admin.'.length)}`;
  return isRuContour(config, host) ? 'https://aspectum-guide.ru' : 'https://aspectum-guide.com';
}

export const previewPath = (kind) => (kind === 'page' ? '/preview/partner' : '/preview/event');

export function previewUrl(origin, kind, lang = 'ru') {
  const url = new URL(previewPath(kind), origin);
  url.searchParams.set('lang', lang);
  url.searchParams.set('embed', '1');
  return url.toString();
}

/** Сообщение с данными для страницы предпросмотра сайта (протокол — docs/PARTNER_STUDIO.md). */
export function buildPreviewMessage({ kind, lang, card, photoMeta, information, partner, places }) {
  const message = {
    type: PREVIEW_DATA,
    kind: kind || 'tour',
    lang: lang || 'ru',
    card: card || {},
    photo_meta: photoMeta || {},
    information: information || [],
    partner: partner || null,
  };
  if (places) message.places = places;
  return message;
}

/** Это «готов» от нашего iframe, а не чужое сообщение. */
export const isPreviewReady = (event, origin, frameWindow) =>
  Boolean(event && event.origin === origin && event.data?.type === PREVIEW_READY && (!frameWindow || event.source === frameWindow));
