import { afterEach, describe, expect, it, vi } from 'vitest';
import apiClient from './client';
import {
  partnerGuidesAdminAPI,
  partnerModerationAPI,
  partnerPagesAdminAPI,
  partnerThreadsAPI,
  partnerToursAdminAPI,
  partnersAdminAPI,
} from './partners';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('partnerToursAdminAPI — модерация по частям', () => {
  it('diff и history ходят по адресам заявки', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: {} });

    await partnerToursAdminAPI.diff('d1');
    await partnerToursAdminAPI.history('d1');

    expect(get.mock.calls.map(([url]) => url)).toEqual([
      '/partners/admin/tours/d1/diff/',
      '/partners/admin/tours/d1/history/',
    ]);
  });

  it('approve передаёт решения по конфликтам вместе с привязкой', async () => {
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: {} });
    const body = { city_id: 'c1', tag_ids: [1], related_event_ids: ['e1'], resolutions: { title: 'live' } };

    await partnerToursAdminAPI.approve('d1', body);

    expect(post).toHaveBeenCalledWith('/partners/admin/tours/d1/approve/', body);
  });

  it('прежние адреса не изменились', async () => {
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: {} });
    const patch = vi.spyOn(apiClient, 'patch').mockResolvedValue({ data: {} });

    await partnerToursAdminAPI.requestChanges('d1', 'Поправьте фото');
    await partnerToursAdminAPI.unpublish('d1');
    await partnerToursAdminAPI.update('d1', { data: { title: { ru: 'А' } } });

    expect(post).toHaveBeenNthCalledWith(1, '/partners/admin/tours/d1/request-changes/', { comment: 'Поправьте фото' });
    expect(post).toHaveBeenNthCalledWith(2, '/partners/admin/tours/d1/unpublish/', {});
    expect(patch).toHaveBeenCalledWith('/partners/admin/tours/d1/', { data: { title: { ru: 'А' } } });
  });
});

describe('partnerModerationAPI', () => {
  it('очередь и откат слияния', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: { results: [] } });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: { status: 'ok' } });

    await partnerModerationAPI.queue({ status: 'submitted' });
    await partnerModerationAPI.rollback('m1');

    expect(get).toHaveBeenCalledWith('/partners/admin/moderation/', { params: { status: 'submitted' } });
    expect(post).toHaveBeenCalledWith('/partners/admin/merges/m1/rollback/', {});
  });
});

describe('partnerPagesAdminAPI', () => {
  it('страница партнёра: чтение, правка, решения, история', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: {} });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: {} });
    const patch = vi.spyOn(apiClient, 'patch').mockResolvedValue({ data: {} });

    await partnerPagesAdminAPI.get('p1');
    await partnerPagesAdminAPI.update('p1', { description: { ru: 'Текст' } });
    await partnerPagesAdminAPI.approve('p1', { resolutions: { places: 'partner' } });
    await partnerPagesAdminAPI.approve('p1');
    await partnerPagesAdminAPI.requestChanges('p1', 'Нужен логотип');
    await partnerPagesAdminAPI.history('p1');
    await partnerPagesAdminAPI.searchPlaces('p1', 'Кремль', 'en');

    expect(get.mock.calls).toEqual([
      ['/partners/admin/pages/p1/'],
      ['/partners/admin/pages/p1/history/'],
      ['/partners/p1/page/places/', { params: { q: 'Кремль', lang: 'en' } }],
    ]);
    expect(patch).toHaveBeenCalledWith('/partners/admin/pages/p1/', { data: { description: { ru: 'Текст' } } });
    expect(post.mock.calls).toEqual([
      ['/partners/admin/pages/p1/approve/', { resolutions: { places: 'partner' } }],
      ['/partners/admin/pages/p1/approve/', {}],
      ['/partners/admin/pages/p1/request-changes/', { comment: 'Нужен логотип' }],
    ]);
  });
});

describe('partnerGuidesAdminAPI и переписка', () => {
  it('правка гида: diff, одобрение с решениями, возврат и переозвучка', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: {} });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: {} });

    await partnerGuidesAdminAPI.diff('g1');
    await partnerGuidesAdminAPI.approve('g1', { resolutions: { 'title.ru': 'live' } });
    await partnerGuidesAdminAPI.requestChanges('g1', 'Уточните датировку');
    await partnerGuidesAdminAPI.voice('g1');

    expect(get).toHaveBeenCalledWith('/partners/admin/guides/g1/diff/');
    expect(post).toHaveBeenNthCalledWith(1, '/partners/admin/guides/g1/approve/', { resolutions: { 'title.ru': 'live' } });
    expect(post).toHaveBeenNthCalledWith(2, '/partners/admin/guides/g1/request-changes/', { comment: 'Уточните датировку' });
    expect(post).toHaveBeenNthCalledWith(3, '/partners/admin/guides/g1/voice/', {});
  });

  it('сообщение без файлов — JSON, с файлами — multipart; у музея партнёр в адресе', async () => {
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: {} });
    const file = new File(['glb'], 'hall.glb');

    await partnerThreadsAPI.send('guide', 'g1', { text: 'Готово' });
    await partnerThreadsAPI.send('museum', 'm1', { text: 'Схема', files: [file], partnerId: 'p1' });

    expect(post).toHaveBeenNthCalledWith(1, '/partners/admin/reviews/guide/g1/messages/', { text: 'Готово' }, { params: {} });
    const [url, form, options] = post.mock.calls[1];
    expect(url).toBe('/partners/admin/reviews/museum/m1/messages/');
    expect(form.get('text')).toBe('Схема');
    expect(form.getAll('files')).toHaveLength(1);
    expect(options.params).toEqual({ partner: 'p1' });
  });

  it('нити без ответа', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: {} });

    await partnerThreadsAPI.list({ unanswered: 1 });

    expect(get).toHaveBeenCalledWith('/partners/admin/threads/', { params: { unanswered: 1 } });
  });
});

describe('partnersAdminAPI — заявки из кабинета и сотрудники', () => {
  it('заявки на организацию и на подключение, роль и места сотрудника', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: { results: [] } });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: {} });
    const patch = vi.spyOn(apiClient, 'patch').mockResolvedValue({ data: {} });

    await partnersAdminAPI.applications({ status: 'new', page: 2 });
    await partnersAdminAPI.approveApplication('a1');
    await partnersAdminAPI.rejectApplication('a1', 'Нужны реквизиты');
    await partnersAdminAPI.integrationRequests({ status: 'open' });
    await partnersAdminAPI.updateIntegrationRequest('r1', { status: 'connected', note: 'Готово' });
    await partnersAdminAPI.updateMember('p1', 'm1', { role: 'guide', places: ['e1'] });

    expect(get).toHaveBeenNthCalledWith(1, '/partners/admin/applications/', { params: { status: 'new', page: 2 } });
    expect(get).toHaveBeenNthCalledWith(2, '/partners/admin/integration-requests/', { params: { status: 'open' } });
    expect(post).toHaveBeenNthCalledWith(1, '/partners/admin/applications/a1/approve/', {});
    expect(post).toHaveBeenNthCalledWith(2, '/partners/admin/applications/a1/reject/', { note: 'Нужны реквизиты' });
    expect(patch).toHaveBeenNthCalledWith(1, '/partners/admin/integration-requests/r1/', { status: 'connected', note: 'Готово' });
    expect(patch).toHaveBeenNthCalledWith(2, '/partners/p1/team/m1/', { role: 'guide', places: ['e1'] });
  });
});
