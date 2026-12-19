import apiClient from './client';

// Партнёры: управление (только сотрудники) и отчёты, которые видит и сам партнёр.
export const partnersAdminAPI = {
  list: (params) => apiClient.get('/partners/admin/partners/', { params }),
  get: (id) => apiClient.get(`/partners/admin/partners/${id}/`),
  create: (data) => apiClient.post('/partners/admin/partners/', data),
  update: (id, data) => apiClient.patch(`/partners/admin/partners/${id}/`, data),
  /** Партнёры, которых подключил агент (?recruited_by=). */
  listRecruited: (agentId) => apiClient.get('/partners/admin/partners/', { params: { recruited_by: agentId } }),
  // lang — язык готового текста приглашения: ru, en, it, fr, de, es;
  // role — manager (кабинет целиком) или staff (сотрудник на входе: только гости и сканер).
  invite: (id, email, lang = 'ru', role = 'manager') =>
    apiClient.post(`/partners/admin/partners/${id}/invite/`, { email, lang, role }),
  revokeMember: (id, memberId) =>
    apiClient.post(`/partners/admin/partners/${id}/members/${memberId}/revoke/`),
  // Экскурсии партнёра: по ним его сотрудники видят брони и отмечают гостей в приложении «Аспектум Партнёр».
  events: (id) => apiClient.get(`/partners/admin/partners/${id}/events/`),
  addEvent: (id, eventId) => apiClient.post(`/partners/admin/partners/${id}/events/`, { event: eventId }),
  removeEvent: (id, eventId) => apiClient.delete(`/partners/admin/partners/${id}/events/${eventId}/`),
  // QR-ссылки стоек (/q/<код>): список с переходами и клиентами (?from&to), создать, подпись/вкл-выкл.
  links: (id, params) => apiClient.get(`/partners/admin/partners/${id}/links/`, { params }),
  createLink: (id, data) => apiClient.post(`/partners/admin/partners/${id}/links/`, data),
  updateLink: (id, linkId, data) => apiClient.patch(`/partners/admin/partners/${id}/links/${linkId}/`, data),
  // Заявки на выплату комиссии: очередь (?status=requested&partner=<id>) и отметки.
  payouts: (params) => apiClient.get('/partners/admin/payouts/', { params }),
  markPayoutPaid: (payoutId, note) => apiClient.post(`/partners/admin/payouts/${payoutId}/paid/`, { note }),
  rejectPayout: (payoutId, note) => apiClient.post(`/partners/admin/payouts/${payoutId}/rejected/`, { note }),
  ledger: (id) => apiClient.get(`/partners/admin/partners/${id}/ledger/`),
  addAdjustment: (id, data) => apiClient.post(`/partners/admin/partners/${id}/adjustments/`, data),
  // Заявки партнёров на коды и QR-стойки: ?status=open&partner=<id>; закрыть — done | rejected.
  listCodeRequests: (params) => apiClient.get('/partners/admin/code-requests/', { params }),
  closeCodeRequest: (id, body) => apiClient.post(`/partners/admin/code-requests/${id}/close/`, body),
  syncRuns: () => apiClient.get('/partners/admin/ledger/sync/'),
  syncNow: () => apiClient.post('/partners/admin/ledger/sync/'),
};

export const partnerReportsAPI = {
  summary: (id, params) => apiClient.get(`/partners/${id}/summary/`, { params }),
  entries: (id, params) => apiClient.get(`/partners/${id}/entries/`, { params }),
  clients: (id) => apiClient.get(`/partners/${id}/clients/`),
  // Доступная к выплате комиссия по валютам и заявки партнёра (то же, что видит кабинет).
  payouts: (id) => apiClient.get(`/partners/${id}/payouts/`),
  codes: (id) => apiClient.get(`/partners/${id}/codes/`),
  // QR ссылки активации кода партнёра: type 'svg' (печать) или 'png'.
  codeQr: (id, code, type = 'png', download = false) =>
    apiClient.get(`/partners/${id}/codes/${encodeURIComponent(code)}/qr/`, {
      params: { type, ...(download ? { download: 1 } : {}) },
      responseType: 'blob',
    }),
  // QR ссылки стойки: адрес заглавными (HTTPS://ASPECTUM-GUIDE.COM/Q/<КОД>).
  linkQr: (id, code, type = 'png', download = false) =>
    apiClient.get(`/partners/${id}/links/${encodeURIComponent(code)}/qr/`, {
      params: { type, ...(download ? { download: 1 } : {}) },
      responseType: 'blob',
    }),
  entriesCsv: (id, params) =>
    apiClient.get(`/partners/${id}/entries.csv`, { params, responseType: 'blob' }),
};

// Конструктор экскурсий: модерация заявок партнёров (AspectumAPI docs/TOURS_CONSTRUCTOR.md,
// docs/PARTNER_STUDIO.md — слияние по частям, конфликты, история и откат).
export const partnerToursAdminAPI = {
  list: (params) => apiClient.get('/partners/admin/tours/', { params }),
  get: (id) => apiClient.get(`/partners/admin/tours/${id}/`),
  create: (partnerId, data = {}) => apiClient.post('/partners/admin/tours/', { partner_id: partnerId, data }),
  update: (id, body) => apiClient.patch(`/partners/admin/tours/${id}/`, body),
  // body: { tag_ids?, related_event_ids?, city_id?, resolutions?: { часть: 'partner' | 'live' } }.
  // Конфликт без решения — 409 { code: 'conflicts', fields: { часть: 'conflict' } }.
  approve: (id, body) => apiClient.post(`/partners/admin/tours/${id}/approve/`, body),
  requestChanges: (id, comment) => apiClient.post(`/partners/admin/tours/${id}/request-changes/`, { comment }),
  unpublish: (id) => apiClient.post(`/partners/admin/tours/${id}/unpublish/`, {}),
  saveBindings: (id, body) => apiClient.post(`/partners/admin/tours/${id}/bindings/`, body),
  // «Было → стало» по частям: { is_new, rows: [{ unit, label, live, draft, base, changed, conflict, … }], photo_meta }.
  diff: (id) => apiClient.get(`/partners/admin/tours/${id}/diff/`),
  history: (id) => apiClient.get(`/partners/admin/tours/${id}/history/`),
  // Фото кладём в папку партнёра — каталог примет только их.
  uploadPhoto: (partnerId, file) => {
    const form = new FormData();
    form.append('image', file);
    return apiClient.post(`/partners/${partnerId}/tours/photos/`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000,
    });
  },
};

// Общая очередь «На модерации»: предложения (экскурсии, входные билеты) и страницы партнёров.
export const partnerModerationAPI = {
  queue: (params) => apiClient.get('/partners/admin/moderation/', { params }),
  // Откат слияния (предложения или страницы) — только последнего и только если части с тех пор не меняли.
  rollback: (mergeId) => apiClient.post(`/partners/admin/merges/${mergeId}/rollback/`, {}),
};

// Страница партнёра на модерации: описание, логотип, обложка, фото, места.
export const partnerPagesAdminAPI = {
  // Черновик страницы + diff: { rows, photo_meta }.
  get: (partnerId) => apiClient.get(`/partners/admin/pages/${partnerId}/`),
  update: (partnerId, data) => apiClient.patch(`/partners/admin/pages/${partnerId}/`, { data }),
  approve: (partnerId, body = {}) => apiClient.post(`/partners/admin/pages/${partnerId}/approve/`, body),
  requestChanges: (partnerId, comment) =>
    apiClient.post(`/partners/admin/pages/${partnerId}/request-changes/`, { comment }),
  history: (partnerId) => apiClient.get(`/partners/admin/pages/${partnerId}/history/`),
  // Подбор мест каталога для страницы (тот же поиск, что в кабинете партнёра).
  searchPlaces: (partnerId, q, lang = 'ru') =>
    apiClient.get(`/partners/${partnerId}/page/places/`, { params: { q, lang } }),
};

// Гиды мест и экспонатов музея, которые правит партнёр (docs/PARTNER_STUDIO.md, «Гид и музей»).
export const partnerGuidesAdminAPI = {
  // Гид в каталоге (live) и правка партнёра (draft), audio, voicing_stale.
  get: (id) => apiClient.get(`/partners/admin/guides/${id}/`),
  update: (id, data) => apiClient.patch(`/partners/admin/guides/${id}/`, { data }),
  // { rows: [{ unit, label, lang, live, draft, base, changed, conflict, staff_changed }], event, voicing_stale }.
  diff: (id) => apiClient.get(`/partners/admin/guides/${id}/diff/`),
  approve: (id, body = {}) => apiClient.post(`/partners/admin/guides/${id}/approve/`, body),
  requestChanges: (id, comment) => apiClient.post(`/partners/admin/guides/${id}/request-changes/`, { comment }),
  history: (id) => apiClient.get(`/partners/admin/guides/${id}/history/`),
  // Переозвучить экспонат (языки с пометкой «нужна переозвучка», бесплатная модель, в фоне) → 202 { queued }.
  voice: (id) => apiClient.post(`/partners/admin/guides/${id}/voice/`, {}),
};

// Переписка с партнёрами: нить — тип (tour, page, guide, museum, general) и id цели.
export const partnerThreadsAPI = {
  // ?unanswered=1 — где последнее слово за партнёром.
  list: (params) => apiClient.get('/partners/admin/threads/', { params }),
  messages: (type, id, partnerId) =>
    apiClient.get(`/partners/admin/reviews/${type}/${id}/messages/`, { params: partnerId ? { partner: partnerId } : {} }),
  send: (type, id, { text = '', files = [], partnerId } = {}) => {
    const params = partnerId ? { partner: partnerId } : {};
    if (!files.length) {
      return apiClient.post(`/partners/admin/reviews/${type}/${id}/messages/`, { text }, { params });
    }
    const form = new FormData();
    form.append('text', text);
    files.forEach((file) => form.append('files', file));
    return apiClient.post(`/partners/admin/reviews/${type}/${id}/messages/`, form, {
      params,
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 300000,
    });
  },
};
