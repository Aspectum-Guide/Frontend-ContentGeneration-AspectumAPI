import { afterEach, describe, expect, it, vi } from 'vitest';
import apiClient from './client';
import { partnerModerationAPI, partnerPagesAdminAPI, partnerToursAdminAPI } from './partners';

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
