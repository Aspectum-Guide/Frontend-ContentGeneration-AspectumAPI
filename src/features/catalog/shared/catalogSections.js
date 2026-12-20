export const CONTENT_CATALOG_SECTION = {
  id: 'content',
  title: 'Контент',
  description: 'Города, ивенты, теги и медиа',
  badge: 'CONTENT',
  badgeClass: 'bg-aspectum-violet-muted text-aspectum-violet',
  items: [
    { to: '/catalog/cities', title: 'Города', description: 'Контент, карта, теги города', icon: '🏙️' },
    { to: '/catalog/events', title: 'Ивенты', description: 'События, видимость, букинг', icon: '🎪' },
    { to: '/catalog/authors', title: 'Авторы', description: 'Профили авторов контента', icon: '✍️' },
    { to: '/catalog/users', title: 'Пользователи', description: 'Аккаунты, роли, сброс пароля', icon: '👤' },
    { to: '/catalog/tags', title: 'Теги и фильтры', description: 'Теги городов и событий', icon: '🏷️' },
    { to: '/catalog/audio-guides', title: 'Аудиогиды', description: 'Треки по языкам, загрузка MP3', icon: '🎧' },
    { to: '/catalog/interactive-locations', title: 'Интерактивные локации', description: 'Опубликованные IL из сессий, тогл видимости', icon: '📍' },
    { to: '/catalog/photos', title: 'Фотографии', description: 'Медиа (изображения)', icon: '🖼️' },
    { to: '/catalog/product-analytics', title: 'Продуктовая аналитика', description: 'События приложения: экраны, карта, аудио, paywall', icon: '📈' },
  ],
};

export const BOOKING_REFERENCE_ITEMS = [
  { to: '/catalog/ticket-types', title: 'Типы билетов', description: 'Глобальный каталог типов с кодами', icon: '🎟️' },
  { to: '/catalog/slot-availabilities', title: 'Слоты', description: 'Доступные слоты по времени и ивенту', icon: '🕒' },
  { to: '/catalog/ticket-prices', title: 'Цены слотов', description: 'Цены по слотам и типам билетов', icon: '💶' },
  { to: '/catalog/base-prices', title: 'Базовые цены', description: 'Fallback-цены ивент × тип для ценового движка', icon: '💰' },
  { to: '/catalog/pricing-rules', title: 'Правила цен', description: 'Цены по дням недели, датам и времени', icon: '📋' },
];

export const BOOKING_OPS_ITEMS = [
  { to: '/catalog/suppliers', title: 'Поставщики', description: 'Правки партнёров: экскурсии, входные билеты, страницы — модерация и публикация', icon: '🗂️' },
  { to: '/catalog/booking-setup', title: 'Настройка продаж', description: 'Мастер: типы, слоты, цены, готовность к shop', icon: '🧭' },
  { to: '/catalog/external-products/linking', title: 'Привязка внешних продуктов', description: 'Слить продукты поставщика с событиями или создать события', icon: '🔗' },
  { to: '/catalog/external-products', title: 'Внешние продукты', description: 'Каталог поставщика и проверка live availability', icon: '🌐' },
  { to: '/catalog/analytics', title: 'Аналитика', description: 'Выручка и резервации по типам и ивентам', icon: '📊' },
  { to: '/catalog/reservations', title: 'Резервации', description: 'Подтверждённые бронирования', icon: '🧾' },
];

export const BOOKING_CATALOG_SECTION = {
  id: 'booking',
  title: 'Букинг',
  description: 'Настройка и управление продажами билетов',
  badge: 'BOOKING',
  badgeClass: 'bg-aspectum-primary-muted text-aspectum-primary-hover',
  items: [...BOOKING_OPS_ITEMS, ...BOOKING_REFERENCE_ITEMS],
};

export const SUBSCRIPTION_CATALOG_SECTION = {
  id: 'subscription',
  title: 'Подписки',
  description: 'Полный цикл подписок без Django admin: типы, коды, логи, пользователи, IAP',
  badge: 'SUBSCRIPTION',
  badgeClass: 'bg-aspectum-success-muted text-aspectum-success-strong',
  items: [
    { to: '/catalog/subscription-types', title: 'Типы подписки', description: 'Пакеты + привязка городов и событий', icon: '🧩' },
    { to: '/catalog/activation-codes', title: 'Коды активации', description: 'CRUD и массовая генерация кодов', icon: '🔐' },
    { to: '/catalog/apple-codes', title: 'Коды Apple', description: 'Коды App Store для iPhone (глобальная версия): продукты, предложения, партии', icon: '🍏' },
    { to: '/catalog/partners', title: 'Партнёры', description: 'Партнёры, их коды, клиенты, покупки и комиссия', icon: '🤝' },
    { to: '/catalog/partner-applications', title: 'Заявки на организацию', description: 'Новые организации из кабинета партнёра: одобрить или отклонить', icon: '📝' },
    { to: '/catalog/partner-integrations', title: 'Заявки на подключение', description: 'Подключение систем бронирования партнёров: статус и ответ', icon: '🔌' },
    { to: '/catalog/code-usage-logs', title: 'Логи активации', description: 'Журнал использования кодов (read-only)', icon: '📜' },
    { to: '/catalog/user-subscriptions', title: 'Подписки пользователей', description: 'Поиск по email, выдача/отзыв доступа', icon: '👤' },
    { to: '/catalog/city-subscriptions', title: 'Все подписки на города', description: 'Глобальный список CitySubscription', icon: '🏙️' },
    { to: '/catalog/iap-purchases', title: 'IAP покупки', description: 'Apple/Google purchases, premium status', icon: '🛒' },
  ],
};

export const CATALOG_SECTIONS = [
  CONTENT_CATALOG_SECTION,
  BOOKING_CATALOG_SECTION,
  SUBSCRIPTION_CATALOG_SECTION,
];

export const BOOKING_CATALOG_SECTIONS = [
  {
    id: 'booking-refs',
    title: 'Справочники',
    description: 'CRUD по сущностям BookingAPI — как города и ивенты для контента',
    badge: 'API',
    badgeClass: 'bg-aspectum-info-muted text-aspectum-info-strong',
    items: BOOKING_REFERENCE_ITEMS,
  },
  {
    id: 'llm-api-refs',
    title: 'LLM API',
    description: 'Ключи провайдеров и использование моделей',
    badge: 'LLM',
    badgeClass: 'bg-aspectum-violet-muted text-aspectum-violet',
    items: [
      { to: '/catalog/llm/keys', title: 'Ключи LLM API', description: 'Управление API keys и лимитами', icon: '🔑' },
      { to: '/catalog/llm/usage', title: 'Использование моделей', description: 'Tokens, requests и стоимость по моделям', icon: '📈' },
    ],
  },
  {
    id: 'booking-ops',
    title: 'Операции',
    description: 'Настройка продаж, отчёты и бронирования',
    badge: 'OPS',
    badgeClass: 'bg-aspectum-primary-muted text-aspectum-primary-hover',
    items: BOOKING_OPS_ITEMS,
  },
];
