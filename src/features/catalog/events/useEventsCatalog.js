import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { parseApiError } from '../../../utils/apiError';
import { useCatalogFilters } from '../core/useCatalogFilters';
import { buildLangOptions, pickPrimaryLangCode } from '../shared/i18n';
import { normalizeListResponse } from '../shared/normalize';
import { useToast } from '@aspectum/admin-ui-web';
import { createEmptyEvent, fromApiEventRow, mergeEventWithDetail, toApiEventPayload } from './adapters';
import { eventsCatalogAPI } from './api';

const PAGE_SIZE = 20;

export function useEventsCatalog() {
  const navigate = useNavigate();
  const { note: toastNote, showNote: showToast } = useToast();
  const { page, setPage, search, setSearch, debouncedSearch } = useCatalogFilters({ debounceMs: 400 });

  const [cityFilter, setCityFilter] = useState('');
  const [cityOptions, setCityOptions] = useState([]);
  const [cityOptionsError, setCityOptionsError] = useState(null);
  const [allEventFilters, setAllEventFilters] = useState([]);
  const [filtersError, setFiltersError] = useState(null);

  const [events, setEvents] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // edit state
  const [editingEvent, setEditingEvent] = useState(null);
  const [editLoading, setEditLoading] = useState(false);
  const [activeLang, setActiveLang] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);

  // delete
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  const loadEvents = useCallback(async (pageNum = 1, q = '', city = '') => {
    try {
      setLoading(true);
      setError(null);
      const params = {
        page: pageNum,
        page_size: PAGE_SIZE,
        ...(q ? { search: q } : {}),
        ...(city ? { city_id: city } : {}),
      };
      const response = await eventsCatalogAPI.list(params);
      const data = response?.data;
      const list = normalizeListResponse(data, ['events', 'results']).map(fromApiEventRow).filter(Boolean);
      const count = data?.total ?? data?.count ?? list.length;
      setEvents(list);
      setTotalCount(count);
    } catch (err) {
      setEvents([]);
      setTotalCount(0);
      setError(parseApiError(err, 'Ошибка загрузки событий'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    eventsCatalogAPI
      .listCities({ page_size: 300 })
      .then((r) => {
        const data = r?.data;
        const list = normalizeListResponse(data, ['data', 'results']);
        setCityOptions(list);
        setCityOptionsError(null);
      })
      .catch(() => setCityOptionsError('Не удалось загрузить список городов'));

    eventsCatalogAPI
      .listFilters()
      .then((r) => {
        const data = r?.data;
        const list = Array.isArray(data) ? data : normalizeListResponse(data, ['filters', 'tags', 'results']);
        setAllEventFilters(list);
        setFiltersError(null);
      })
      .catch(() => setFiltersError('Не удалось загрузить теги событий'));
  }, []);

  useEffect(() => {
    loadEvents(page, debouncedSearch, cityFilter);
  }, [page, debouncedSearch, cityFilter, loadEvents]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, cityFilter, setPage]);

  const openEdit = useCallback(async (row) => {
    setSaveError(null);
    setDeleteError(null);
    setActiveLang(pickPrimaryLangCode([row?.title, row?.description]));
    setEditingEvent(fromApiEventRow(row));
    setEditLoading(true);
    try {
      const r = await eventsCatalogAPI.get(row.id);
      const d = r?.data;
      setEditingEvent((prev) => mergeEventWithDetail(prev, d));
    } catch {
      // ignore
    }
    setEditLoading(false);
  }, []);

  const openCreate = useCallback(() => {
    setSaveError(null);
    setEditLoading(false);
    setActiveLang('ru');
    setEditingEvent(createEmptyEvent());
  }, []);

  const toggleTag = useCallback((filterId) => {
    setEditingEvent((prev) => {
      if (!prev) return prev;
      const ids = prev.tag_ids || [];
      const sid = String(filterId);
      return { ...prev, tag_ids: ids.includes(sid) ? ids.filter((x) => x !== sid) : [...ids, sid] };
    });
  }, []);

  const [mediaSaving, setMediaSaving] = useState(false);
  const [mediaError, setMediaError] = useState(null);

  const saveEventMedia = useCallback(async (request, errorMessage) => {
    const eventId = editingEvent?.id;
    if (!eventId || mediaSaving) return;
    try {
      setMediaSaving(true);
      setMediaError(null);
      const { data } = await request(eventId);
      const mediaUpdate = {
        image_url: data.image_url,
        image_copyright: data.image_copyright,
        media: data.media,
      };
      setEditingEvent((prev) => prev?.id === eventId ? { ...prev, ...mediaUpdate } : prev);
      setEvents((prev) => prev.map((row) => row.id === eventId ? { ...row, ...mediaUpdate } : row));
    } catch (err) {
      setMediaError({ eventId, message: parseApiError(err, errorMessage) });
    } finally {
      setMediaSaving(false);
    }
  }, [editingEvent?.id, mediaSaving]);

  const patchEventMedia = useCallback((payload) => saveEventMedia(
    (id) => eventsCatalogAPI.setMedia(id, payload),
    'Ошибка сохранения медиа',
  ), [saveEventMedia]);

  const uploadEventImage = useCallback((field, file) => saveEventMedia(
    (id) => eventsCatalogAPI.uploadImage(id, field, file),
    'Ошибка загрузки изображения',
  ), [saveEventMedia]);

  const setEventMedia = useCallback(async (imageId) => {
    await patchEventMedia({ image_id: imageId });
  }, [patchEventMedia]);

  const [externalProductSaving, setExternalProductSaving] = useState(false);
  const [externalProductError, setExternalProductError] = useState(null);

  const patchExternalProduct = useCallback(async (externalProductId, options) => {
    if (!editingEvent?.id) return;
    try {
      setExternalProductSaving(true);
      setExternalProductError(null);
      const r = await eventsCatalogAPI.setExternalProduct(editingEvent.id, externalProductId, options);
      const d = r?.data || {};
      setEditingEvent((prev) => mergeEventWithDetail(prev, { external_product: d.external_product ?? null }));
    } catch (err) {
      setExternalProductError(parseApiError(err, 'Ошибка привязки внешнего продукта'));
    } finally {
      setExternalProductSaving(false);
    }
  }, [editingEvent?.id]);

  const handleSave = useCallback(async (e) => {
    e?.preventDefault();
    if (!editingEvent) return;
    try {
      setSaving(true);
      setSaveError(null);
      const payload = toApiEventPayload(editingEvent);
      const isNew = !editingEvent.id;
      if (!isNew) {
        await eventsCatalogAPI.update(editingEvent.id, payload);
      } else {
        await eventsCatalogAPI.create(payload);
      }
      setEditingEvent(null);
      showToast(isNew ? 'Событие создано' : 'Событие сохранено', 'success');
      await loadEvents(page, debouncedSearch, cityFilter);
    } catch (err) {
      setSaveError(parseApiError(err, editingEvent?.id ? 'Ошибка сохранения' : 'Ошибка создания'));
    } finally {
      setSaving(false);
    }
  }, [editingEvent, loadEvents, page, debouncedSearch, cityFilter, showToast]);

  const [togglingIds, setTogglingIds] = useState(new Set());

  const toggleFlag = useCallback(async (eventId, field, value) => {
    const key = `${eventId}-${field}`;
    setTogglingIds((prev) => new Set(prev).add(key));
    setEvents((prev) => prev.map((ev) => ev.id === eventId ? { ...ev, [field]: value } : ev));
    try {
      await eventsCatalogAPI.update(eventId, { [field]: value });
    } catch {
      setEvents((prev) => prev.map((ev) => ev.id === eventId ? { ...ev, [field]: !value } : ev));
    } finally {
      setTogglingIds((prev) => { const s = new Set(prev); s.delete(key); return s; });
    }
  }, []);

  const requestDelete = useCallback((row) => {
    setDeleteError(null);
    setDeleteTarget(row);
  }, []);

  const confirmDelete = useCallback(async () => {
    if (!deleteTarget?.id) return;
    try {
      setDeleting(true);
      setDeleteError(null);
      await eventsCatalogAPI.remove(deleteTarget.id);
      setDeleteTarget(null);
      await loadEvents(page, debouncedSearch, cityFilter);
    } catch (err) {
      setDeleteError(parseApiError(err, 'Ошибка удаления'));
    } finally {
      setDeleting(false);
    }
  }, [deleteTarget, loadEvents, page, debouncedSearch, cityFilter]);

  const ee = editingEvent;
  const titleVal = useMemo(() => typeof ee?.title === 'object' ? ee.title : {}, [ee?.title]);
  const descVal = useMemo(() => typeof ee?.description === 'object' ? ee.description : {}, [ee?.description]);
  const langOptions = useMemo(() => buildLangOptions([titleVal, descVal]), [titleVal, descVal]);

  useEffect(() => {
    if (!editingEvent || langOptions.length === 0) return;
    const hasActive = langOptions.some((lang) => lang.code === activeLang);
    if (!hasActive) setActiveLang(langOptions[0].code);
  }, [editingEvent, langOptions, activeLang]);

  const openTags = useCallback(() => navigate('/catalog/tags?tab=event'), [navigate]);

  return {
    // list
    events,
    totalCount,
    loading,
    error,
    page,
    setPage,
    search,
    setSearch,
    pageSize: PAGE_SIZE,
    cityFilter,
    setCityFilter,
    cityOptions,

    // editor
    editingEvent,
    setEditingEvent,
    editLoading,
    openEdit,
    openCreate,
    activeLang,
    setActiveLang,
    saving,
    saveError,
    handleSave,
    langOptions,
    titleVal,
    descVal,
    allEventFilters,
    toggleTag,
    patchEventMedia,
    uploadEventImage,
    setEventMedia,
    mediaSaving,
    mediaError: mediaError?.eventId === editingEvent?.id ? mediaError?.message : null,
    patchExternalProduct,
    externalProductSaving,
    externalProductError,

    // delete
    deleteTarget,
    setDeleteTarget,
    deleting,
    deleteError,
    requestDelete,
    confirmDelete,

    toggleFlag,
    togglingIds,
    toastNote,

    cityOptionsError,
    filtersError,

    // shortcuts
    openTags,
  };
}
