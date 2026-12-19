import apiClient from './client';

// Партнёры: управление (только сотрудники) и отчёты, которые видит и сам партнёр.
export const partnersAdminAPI = {
  list: (params) => apiClient.get('/partners/admin/partners/', { params }),
  get: (id) => apiClient.get(`/partners/admin/partners/${id}/`),
  create: (data) => apiClient.post('/partners/admin/partners/', data),
  update: (id, data) => apiClient.patch(`/partners/admin/partners/${id}/`, data),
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

// Конструктор экскурсий: модерация заявок партнёров (AspectumAPI docs/TOURS_CONSTRUCTOR.md).
export const partnerToursAdminAPI = {
  list: (params) => apiClient.get('/partners/admin/tours/', { params }),
  get: (id) => apiClient.get(`/partners/admin/tours/${id}/`),
  create: (partnerId, data = {}) => apiClient.post('/partners/admin/tours/', { partner_id: partnerId, data }),
  update: (id, body) => apiClient.patch(`/partners/admin/tours/${id}/`, body),
  approve: (id, body) => apiClient.post(`/partners/admin/tours/${id}/approve/`, body),
  requestChanges: (id, comment) => apiClient.post(`/partners/admin/tours/${id}/request-changes/`, { comment }),
  unpublish: (id) => apiClient.post(`/partners/admin/tours/${id}/unpublish/`, {}),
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
