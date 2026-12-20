import { describe, expect, it } from 'vitest';
import {
  PREVIEW_DATA,
  buildPreviewMessage,
  diffLines,
  diffWords,
  errorUnits,
  formatBytes,
  guideUnitLabel,
  guideValueText,
  isPreviewReady,
  moderationErrorText,
  photoChanges,
  previewSiteOrigin,
  previewUrl,
  queueItemPath,
  resolutionsFor,
  sortQueue,
  staleLabel,
  textChanges,
  threadPath,
  ticketChanges,
  unitLabel,
  unitLines,
  unresolvedConflicts,
} from './moderation';

const conflict409 = (fields, code = 'conflicts') => ({
  response: { status: 409, data: { code, detail: 'Конфликт', fields } },
});

describe('сравнение текста', () => {
  it('подсвечивает слова, а не строки целиком', () => {
    const parts = diffWords('Кремль и набережная за один день', 'Кремль и набережная за несколько часов');
    expect(parts.filter((p) => p.type === 'del').map((p) => p.text.trim())).toEqual(['один день']);
    expect(parts.filter((p) => p.type === 'add').map((p) => p.text.trim())).toEqual(['несколько часов']);
    expect(parts[0]).toEqual({ type: 'same', text: 'Кремль и набережная за ' });
  });

  it('точка у слова не делает слово изменённым', () => {
    expect(diffWords('Прогулки по Волге.', 'Прогулки по Волге с 2010 года.')).toEqual([
      { type: 'same', text: 'Прогулки по Волге' },
      { type: 'add', text: ' с 2010 года' },
      { type: 'same', text: '.' },
    ]);
  });

  it('одинаковый текст — без отметок', () => {
    expect(diffWords('Без изменений', 'Без изменений')).toEqual([{ type: 'same', text: 'Без изменений' }]);
  });

  it('по языкам: только те, где есть разница, в порядке языков админки', () => {
    const changes = textChanges({ en: 'Old', ru: 'Было', de: 'Gleich' }, { en: 'New', ru: 'Стало', de: 'Gleich' });
    expect(changes.map((c) => c.lang)).toEqual(['ru', 'en']);
    expect(changes[0].label).toBe('RU');
  });

  it('строки списка: убранные и добавленные', () => {
    const lines = diffLines(['1. Кремль', '2. Набережная'], ['1. Кремль', '2. Стрелка']);
    expect(lines).toEqual([
      { type: 'same', text: '1. Кремль' },
      { type: 'del', text: '2. Набережная' },
      { type: 'add', text: '2. Стрелка' },
    ]);
  });
});

describe('части карточки', () => {
  it('билеты: цена было → стало, новый и убранный', () => {
    const before = [
      { name: { ru: 'Взрослый' }, price: '1500', currency: 'RUB' },
      { name: { ru: 'Детский' }, price: '700', currency: 'RUB' },
    ];
    const after = [
      { name: { ru: 'Взрослый' }, price: '1700', currency: 'RUB' },
      { name: { ru: 'Пенсионный' }, price: '1200', currency: 'RUB' },
    ];
    const changes = ticketChanges(before, after);
    expect(changes[0]).toMatchObject({ type: 'price', name: 'Взрослый' });
    expect(changes[0].from.replace(/\s/g, ' ')).toBe('1 500 ₽');
    expect(changes[0].to.replace(/\s/g, ' ')).toBe('1 700 ₽');
    expect(changes.slice(1).map((c) => [c.type, c.name])).toEqual([
      ['del', 'Детский'],
      ['add', 'Пенсионный'],
    ]);
  });

  it('фото: оставленные, новые, убранные', () => {
    expect(photoChanges(['a', 'b'], ['b', 'c'])).toEqual([
      { id: 'b', state: 'same' },
      { id: 'c', state: 'add' },
      { id: 'a', state: 'del' },
    ]);
    expect(photoChanges(null, 'x')).toEqual([{ id: 'x', state: 'add' }]);
  });

  it('маршрут, место встречи, «что включено», город и места — строками', () => {
    expect(unitLines('itinerary', [{ name: { ru: 'Кремль' }, duration_minutes: 40 }])).toEqual(['1. Кремль (40 мин)']);
    expect(unitLines('meeting', { address: 'Площадь', lat: 57.6, lon: 39.8 })).toEqual(['Площадь', 'Точка: 57.6, 39.8']);
    expect(unitLines('inclusions', { included: [{ ru: 'Чай' }], excluded: [{ ru: 'Обед' }] })).toEqual([
      'Включено: Чай',
      'Не включено: Обед',
    ]);
    expect(unitLines('city', 'c1', { cityName: () => 'Ярославль' })).toEqual(['Ярославль']);
    expect(unitLines('places', ['e1', 'e2'], { placeName: (id) => (id === 'e1' ? 'Кремль' : null) })).toEqual([
      'Кремль',
      'место e2',
    ]);
  });

  it('подписи частей по-русски, неизвестная часть — как есть', () => {
    expect(unitLabel('tickets')).toBe('Билеты и цены');
    expect(unitLabel('page_cover')).toBe('Обложка');
    expect(unitLabel('something')).toBe('something');
  });
});

describe('конфликты', () => {
  const rows = [
    { unit: 'title', changed: true, conflict: true },
    { unit: 'tickets', changed: true, conflict: false },
    { unit: 'cover', changed: true, conflict: true },
  ];

  it('без выбора — конфликт открыт', () => {
    expect(unresolvedConflicts(rows, {})).toEqual(['title', 'cover']);
    expect(unresolvedConflicts(rows, { title: 'live', cover: 'maybe' })).toEqual(['cover']);
    expect(unresolvedConflicts(rows, { title: 'live', cover: 'partner' })).toEqual([]);
  });

  it('на сервер — решения только по текущим конфликтам', () => {
    expect(resolutionsFor(rows, { title: 'live', cover: 'partner', tickets: 'live', gone: 'partner' })).toEqual({
      title: 'live',
      cover: 'partner',
    });
    expect(resolutionsFor(undefined, { title: 'live' })).toEqual({});
  });

  it('ответ 409: части и понятный текст', () => {
    const error = conflict409({ title: 'conflict', tickets: 'conflict' });
    expect(errorUnits(error)).toEqual(['title', 'tickets']);
    expect(moderationErrorText(error)).toContain('Название, Билеты и цены');
  });

  it('ошибки отката', () => {
    expect(moderationErrorText(conflict409({ gallery: 'changed' }, 'changed_since'))).toContain('уже меняли фото');
    expect(moderationErrorText(conflict409(undefined, 'not_latest'))).toBe('Откатить можно только последнее одобрение.');
    expect(moderationErrorText(conflict409(undefined, 'first_publication'))).toContain('первая публикация');
    expect(moderationErrorText(conflict409(undefined, 'not_rollbackable'))).toContain('уже откатили');
    expect(moderationErrorText({ message: 'Network Error' })).toBe('Network Error');
  });
});

describe('очередь', () => {
  it('старые заявки первыми, без даты — в конце', () => {
    const items = [
      { id: 'b', submitted_at: '2026-12-19T12:05:00Z' },
      { id: 'none', submitted_at: null },
      { id: 'a', submitted_at: '2026-12-18T09:00:00Z' },
    ];
    expect(sortQueue(items).map((item) => item.id)).toEqual(['a', 'b', 'none']);
  });

  it('куда ведёт строка', () => {
    expect(queueItemPath({ type: 'tour', id: 'd1', partner_id: 'p1' })).toBe('/catalog/suppliers/d1');
    expect(queueItemPath({ type: 'page', id: 'p1', partner_id: 'p1' })).toBe('/catalog/suppliers/pages/p1');
  });
});

describe('предпросмотр', () => {
  const at = (hostname, protocol = 'https:') => ({ hostname, protocol });

  it('адрес сайта по адресу админки', () => {
    expect(previewSiteOrigin({}, at('admin.dev3.aspectum-guide.ru'), {})).toBe('https://dev3-webport.aspectum-guide.ru');
    expect(previewSiteOrigin({}, at('admin.aspectum-guide.ru'), {})).toBe('https://aspectum-guide.ru');
    expect(previewSiteOrigin({}, at('admin.aspectum-guide.com'), {})).toBe('https://aspectum-guide.com');
    expect(previewSiteOrigin({}, at('localhost', 'http:'), {})).toBe('http://127.0.0.1:5173');
  });

  it('настройка важнее адреса админки', () => {
    expect(previewSiteOrigin({ siteUrl: 'https://dev3-webport.aspectum-guide.ru/x' }, at('admin.dev3.aspectum-guide.ru'), {})).toBe(
      'https://dev3-webport.aspectum-guide.ru'
    );
    expect(previewSiteOrigin({}, at('localhost', 'http:'), { VITE_SITE_URL: 'http://localhost:5274' })).toBe('http://localhost:5274');
  });

  it('без настройки и без admin. — боевой сайт контура', () => {
    expect(previewSiteOrigin({ contour: 'ru' }, at('new.studio.aspectum-guide.com'), {})).toBe('https://aspectum-guide.ru');
    expect(previewSiteOrigin({ contour: 'global' }, at('new.studio.aspectum-guide.com'), {})).toBe('https://aspectum-guide.com');
  });

  it('страница предпросмотра на сайте', () => {
    expect(previewUrl('https://dev3.aspectum-guide.ru', 'tour', 'en')).toBe('https://dev3.aspectum-guide.ru/preview/event?lang=en&embed=1');
    expect(previewUrl('https://dev3.aspectum-guide.ru', 'admission')).toBe('https://dev3.aspectum-guide.ru/preview/event?lang=ru&embed=1');
    expect(previewUrl('https://dev3.aspectum-guide.ru', 'page')).toBe('https://dev3.aspectum-guide.ru/preview/partner?lang=ru&embed=1');
  });

  it('сообщение по протоколу сайта', () => {
    const message = buildPreviewMessage({
      kind: 'admission',
      lang: 'ru',
      card: { title: { ru: 'Музей' } },
      photoMeta: { p1: { url: '/p1.jpg' } },
      information: [{ name: 'Часы', description: '10–18' }],
      partner: { id: 'p', name: 'Партнёр' },
    });
    expect(message).toEqual({
      type: PREVIEW_DATA,
      kind: 'admission',
      lang: 'ru',
      card: { title: { ru: 'Музей' } },
      photo_meta: { p1: { url: '/p1.jpg' } },
      information: [{ name: 'Часы', description: '10–18' }],
      partner: { id: 'p', name: 'Партнёр' },
    });
  });

  it('«готов» принимаем только от своего iframe и адреса сайта', () => {
    const frame = {};
    const ready = { origin: 'https://dev3.aspectum-guide.ru', data: { type: 'aspectum-preview:ready' }, source: frame };
    expect(isPreviewReady(ready, 'https://dev3.aspectum-guide.ru', frame)).toBe(true);
    expect(isPreviewReady({ ...ready, origin: 'https://evil.example' }, 'https://dev3.aspectum-guide.ru', frame)).toBe(false);
    expect(isPreviewReady({ ...ready, source: {} }, 'https://dev3.aspectum-guide.ru', frame)).toBe(false);
    expect(isPreviewReady({ ...ready, data: { type: 'other' } }, 'https://dev3.aspectum-guide.ru', frame)).toBe(false);
  });
});

describe('гиды мест и экспонатов', () => {
  it('части гида подписаны полем и языком', () => {
    expect(guideUnitLabel('title.ru')).toBe('Название · RU');
    expect(guideUnitLabel('info.date')).toBe('Датировка');
    expect(guideUnitLabel('info.technique.en')).toBe('Материал и техника · EN');
    expect(guideUnitLabel('chapters.5f0c.text.de')).toBe('Глава: текст · DE');
    expect(guideUnitLabel('audio.ru')).toBe('Своя запись · RU');
    expect(guideUnitLabel('chapters.5f0c.title.ru')).toBe('Глава: название · RU');
    expect(unitLabel('description.it')).toBe('Описание · IT');
    // Части предложений и страниц подписаны как раньше.
    expect(unitLabel('title')).toBe('Название');
  });

  it('размер — ширина × высота, пусто — пустая строка', () => {
    expect(guideValueText('info.size', { w: 54, h: 75.5 })).toBe('54 × 75.5');
    expect(guideValueText('title.ru', 'Портрет')).toBe('Портрет');
    expect(guideValueText('info.date', null)).toBe('');
  });

  it('правка гида открывается своей страницей, нити — по типу', () => {
    expect(queueItemPath({ type: 'guide', id: 'g1' })).toBe('/catalog/suppliers/guides/g1');
    expect(threadPath({ type: 'guide', id: 'g1', partner_id: 'p1' })).toBe('/catalog/suppliers/guides/g1');
    expect(threadPath({ type: 'tour', id: 't1', partner_id: 'p1' })).toBe('/catalog/suppliers/t1');
    expect(threadPath({ type: 'page', id: 'p1', partner_id: 'p1' })).toBe('/catalog/suppliers/pages/p1');
    expect(threadPath({ type: 'museum', id: 'm1', partner_id: 'p1' })).toBe('/catalog/suppliers/threads/museum/m1?partner=p1');
  });

  it('языки без переозвучки и размер файла по-человечески', () => {
    expect(staleLabel(['ru', 'en'])).toBe('RU, EN');
    expect(formatBytes(2.5 * 1024 * 1024)).toBe('2,5 МБ');
    expect(formatBytes(2048)).toBe('2 КБ');
  });
});
