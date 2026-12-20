import { useCallback, useEffect, useState } from 'react';
import { eventSlotAvailabilitiesAPI, ticketPricesAPI } from '../../../api/booking';
import Layout from '../../../components/Layout';
import { Select, Alert, CheckboxField, FormHint, PageHeader, ConfirmModal, DataTable, Field, FormActions, Modal, StatusBadge, TableRowActions, TextInput, formGridClassName } from '@aspectum/admin-ui-web';
import { useLayoutActions } from '../../../context/useLayoutActions';
import { parseApiError } from '../../../utils/apiError';
import { useCatalogFilters } from '../core/useCatalogFilters';
import { useCatalogPagedReload } from '../core/useCatalogPagedReload';
import { useCatalogResource } from '../core/useCatalogResource';
import { useEventOptions, useTicketTypeMap, useTicketTypeOptions } from '../shared/bookingOptions';
import EventSelect from '../shared/components/EventSelect';
import PricePrecedenceHint from '../shared/components/PricePrecedenceHint';
import TicketTypeSelect from '../shared/components/TicketTypeSelect';
import { DEFAULT_CURRENCY, formatMoney, normalizeCurrency } from '../shared/currencies';
import { getEventLabelById } from '../shared/labels';
import { normalizeListResponse } from '../shared/normalize';

const PAGE_SIZE = 20;

function createEmptyTicketPrice() {
  return {
    id: null,
    event: '',
    ticket_type: '',
    slot: '',
    price: '',
    currency: DEFAULT_CURRENCY,
    is_active: true,
  };
}

export default function TicketPricesCatalog() {
  const { setMobileActions } = useLayoutActions();
  const { page, setPage, search, setSearch, debouncedSearch } = useCatalogFilters();
  const prices = useCatalogResource({
    listRequest: ticketPricesAPI.list,
    removeRequest: ticketPricesAPI.delete,
    listKeys: ['results'],
    defaultErrorMessage: 'Ошибка загрузки цен',
  });

  const { eventOptions, eventsLoading } = useEventOptions();

  const [editingPrice, setEditingPrice] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);

  const [eventFilter, setEventFilter] = useState('');
  const [ticketTypeFilter, setTicketTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const { ticketTypeOptions, ticketTypesLoading } = useTicketTypeOptions(eventFilter);
  const { ticketTypeOptions: formTicketTypeOptions, ticketTypesLoading: formTicketTypesLoading } = useTicketTypeOptions(editingPrice?.event || '');
  const [slotOptions, setSlotOptions] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotSearch, setSlotSearch] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const ticketTypeLabelById = useTicketTypeMap(ticketTypeOptions);

  const loadSlots = useCallback(async (eventId, ticketTypeId) => {
    const normalizedEventId = eventId || '';
    const normalizedTicketTypeId = ticketTypeId || '';
    if (!normalizedEventId || !normalizedTicketTypeId) {
      setSlotOptions([]);
      return;
    }

    try {
      setSlotsLoading(true);
      const response = await eventSlotAvailabilitiesAPI.list({
        event: normalizedEventId,
        ticket_type: normalizedTicketTypeId,
        page_size: 500,
        ordering: 'slot_datetime',
      });
      const data = response?.data;
      const list = normalizeListResponse(data, ['results', 'data']);
      setSlotOptions(list);
    } catch {
      setSlotOptions([]);
    } finally {
      setSlotsLoading(false);
    }
  }, []);

  useEffect(() => {
    setTicketTypeFilter('');
  }, [eventFilter]);

  useEffect(() => {
    const eventId = editingPrice?.event || '';
    const ticketTypeId = editingPrice?.ticket_type || '';
    setSlotSearch('');
    loadSlots(eventId, ticketTypeId);
  }, [editingPrice?.event, editingPrice?.ticket_type, loadSlots]);

  const loadPrices = prices.load;
  const reload = useCallback(async (pageNum) => {
    const isActiveParam =
      statusFilter === 'active' ? 'true' : statusFilter === 'inactive' ? 'false' : undefined;

    await loadPrices(
      {
        page: pageNum,
        page_size: PAGE_SIZE,
        event: eventFilter || undefined,
        ticket_type: ticketTypeFilter || undefined,
        is_active: isActiveParam,
        search: debouncedSearch || undefined,
        ordering: '-id',
      },
      (err) => parseApiError(err, 'Ошибка загрузки цен')
    );
  }, [loadPrices, eventFilter, ticketTypeFilter, statusFilter, debouncedSearch]);

  useCatalogPagedReload({
    page,
    setPage,
    reload,
    filterSignature: `${eventFilter}|${ticketTypeFilter}|${statusFilter}|${debouncedSearch}`,
  });

  useEffect(() => {
    const actions = [
      {
        id: 'create-ticket-price',
        label: editingPrice ? 'Новая цена' : 'Создать цену',
        onClick: () => {
          setSaveError(null);
          setEditingPrice(createEmptyTicketPrice());
        },
        variant: editingPrice ? 'secondary' : 'primary',
      },
    ];

    if (editingPrice) {
      actions.push({
        id: 'close-ticket-price-editor',
        label: 'Закрыть форму',
        onClick: () => setEditingPrice(null),
        variant: 'secondary',
      });
    }

    setMobileActions(actions);
    return () => setMobileActions([]);
  }, [editingPrice, setMobileActions]);

  const openEdit = useCallback(async (row) => {
    setSaveError(null);
    const base = {
      id: row?.id || null,
      event: row?.event ? String(row.event) : '',
      ticket_type: row?.ticket_type ? String(row.ticket_type) : '',
      slot: row?.slot ? String(row.slot) : '',
      price: row?.price != null ? String(row.price) : '',
      currency: normalizeCurrency(row?.currency),
      is_active: row?.is_active !== false,
    };

    setEditingPrice(base);

    // best-effort: get fresh data
    if (!row?.id) return;
    try {
      const r = await ticketPricesAPI.get(row.id);
      const d = r?.data;
      if (d && typeof d === 'object') {
        setEditingPrice((prev) => ({
          ...prev,
          event: d.event ? String(d.event) : prev.event,
          ticket_type: d.ticket_type ? String(d.ticket_type) : prev.ticket_type,
          slot: d.slot ? String(d.slot) : prev.slot,
          price: d.price != null ? String(d.price) : prev.price,
          currency: normalizeCurrency(d.currency || prev.currency),
          is_active: d.is_active !== false,
        }));
      }
    } catch {
      // ignore: editor will rely on row data
    }
  }, []);

  const handleSave = async (e) => {
    e?.preventDefault();
    if (!editingPrice) return;
    const currency = normalizeCurrency(editingPrice.currency);
    if (!currency) {
      setSaveError('Укажите трёхбуквенный код валюты');
      return;
    }

    const parsedPrice = Number(editingPrice.price);
    const payload = {
      event: editingPrice.event || null,
      ticket_type: editingPrice.ticket_type || null,
      slot: editingPrice.slot || null,
      price: Number.isFinite(parsedPrice) ? parsedPrice : 0,
      currency,
      is_active: !!editingPrice.is_active,
    };

    try {
      setSaving(true);
      setSaveError(null);
      if (editingPrice.id) {
        await ticketPricesAPI.update(editingPrice.id, payload);
      } else {
        await ticketPricesAPI.create(payload);
      }
      setEditingPrice(null);
      await reload(page);
    } catch (err) {
      setSaveError(parseApiError(err, editingPrice.id ? 'Ошибка сохранения цены' : 'Ошибка создания цены'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget?.id) return;

    try {
      setDeleting(true);
      await ticketPricesAPI.delete(deleteTarget.id);
      setDeleteTarget(null);
      await reload(page);
    } catch (err) {
      prices.setError(parseApiError(err, 'Ошибка удаления цены'));
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'id',
      label: 'ID',
      render: (id) => (
        <span className="font-mono text-xs text-aspectum-text-muted" title={String(id)}>
          {String(id).slice(0, 8)}…
        </span>
      ),
    },
    {
      key: 'event',
      label: 'Событие',
      render: (eventId) => (
        <span className="text-sm text-aspectum-text-strong">
          {getEventLabelById(eventOptions, eventId) || '—'}
        </span>
      ),
    },
    {
      key: 'ticket_type',
      label: 'Тип',
      render: (ticketTypeId) => (
        <span className="text-sm text-aspectum-text-strong">
          {ticketTypeLabelById.get(String(ticketTypeId))?.title || String(ticketTypeId || '—')}
        </span>
      ),
    },
    {
      key: 'slot',
      label: 'Слот',
      render: (slotId) => (
        <span className="font-mono text-xs text-aspectum-text-muted" title={String(slotId || '')}>
          {slotId ? `${String(slotId).slice(0, 8)}…` : '—'}
        </span>
      ),
    },
    {
      key: 'price',
      label: 'Цена',
      render: (price, row) => (
        <span className="text-sm text-aspectum-text-strong">
          {price != null && price !== '' ? formatMoney(price, row?.currency) : '—'}
        </span>
      ),
    },
    {
      key: 'is_active',
      label: 'Статус',
      render: (active) => (
        <StatusBadge
          active={active}
          activeLabel="Активна"
          inactiveLabel="Неактивна"
          inactiveTone="red"
        />
      ),
    },
  ];

  return (
    <Layout>
      <PageHeader
        title="Справочник цен билетов"
        description="Управление ценами по слотам и типам билетов"
        createLabel="Создать цену"
        onCreate={() => {
          setSaveError(null);
          setEditingPrice(createEmptyTicketPrice());
        }}
      />

      <PricePrecedenceHint />

      <DataTable
        columns={columns}
        rows={prices.items}
        loading={prices.loading}
        error={prices.error}
        emptyIcon="🎟️"
        isFiltered={!!(search || eventFilter || ticketTypeFilter || statusFilter)}
        emptyText="Цен пока нет"
        search={search}
        onSearch={setSearch}
        searchPlaceholder="Поиск..."
        page={page}
        totalCount={prices.total}
        pageSize={PAGE_SIZE}
        onPage={setPage}
        filters={(
          <>
            <EventSelect
              value={eventFilter}
              onChange={setEventFilter}
              options={eventOptions}
              disabled={eventsLoading}
              placeholder={eventsLoading ? 'Загрузка событий…' : 'Все события'}
              className={eventsLoading ? 'opacity-60 cursor-wait' : undefined}
            />

            <TicketTypeSelect
              value={ticketTypeFilter}
              onChange={setTicketTypeFilter}
              options={ticketTypeOptions}
              disabled={!eventFilter || ticketTypesLoading}
              placeholder={ticketTypesLoading ? 'Загрузка типов…' : eventFilter ? 'Все типы' : 'Сначала выберите событие'}
              className={ticketTypesLoading ? 'opacity-60 cursor-wait' : undefined}
            />

            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">Любой статус</option>
              <option value="active">Активные</option>
              <option value="inactive">Отключенные</option>
            </Select>
          </>
        )}
        actions={(row) => (
          <TableRowActions
            onEdit={() => openEdit(row)}
            onDelete={() => setDeleteTarget(row)}
          />
        )}
      />

      <Modal
        open={!!editingPrice}
        onClose={() => setEditingPrice(null)}
        title={editingPrice?.id ? 'Редактировать цену' : 'Создать цену'}
        size="lg"
      >
        {editingPrice && (
          <form onSubmit={handleSave} className="space-y-4">
            <Alert tone="error">{saveError}</Alert>

            <div className={formGridClassName()}>
              <Field label="Событие" required>
                <EventSelect
                  value={editingPrice.event}
                  onChange={(v) => setEditingPrice((prev) => ({ ...prev, event: v, ticket_type: '', slot: '' }))}
                  options={eventOptions}
                  required
                />
              </Field>

              <Field label="Тип билета" required>
                <TicketTypeSelect
                  value={editingPrice.ticket_type}
                  onChange={(v) => setEditingPrice((prev) => ({ ...prev, ticket_type: v, slot: '' }))}
                  options={formTicketTypeOptions}
                  disabled={!editingPrice.event || formTicketTypesLoading}
                  required
                  placeholder={formTicketTypesLoading ? 'Загрузка типов…' : editingPrice.event ? 'Выберите тип' : 'Сначала выберите событие'}
                />
              </Field>
            </div>

            <Field label="Слот" required>
              {slotOptions.length > 8 && (
                <TextInput className="mb-1" type="text" value={slotSearch} onChange={(e) => setSlotSearch(e.target.value)} placeholder="Поиск по дате…" />
              )}
              <Select className={`w-full ${slotsLoading ? 'opacity-60 cursor-wait' : ''}`} value={editingPrice.slot} onChange={(e) => setEditingPrice((prev) => ({ ...prev, slot: e.target.value }))} required disabled={!editingPrice.ticket_type || slotsLoading} size={Math.min(8, slotOptions.length > 0 ? slotOptions.length + 1 : 1)}>
                <option value="">
                  {slotsLoading ? 'Загрузка слотов…' : editingPrice.ticket_type ? 'Выберите слот' : 'Сначала выберите тип билета'}
                </option>
                {slotOptions
                  .filter((s) => !slotSearch || new Date(s.slot_datetime).toLocaleString('ru-RU').includes(slotSearch))
                  .map((slotItem) => (
                    <option key={slotItem.id} value={slotItem.id}>
                      {new Date(slotItem.slot_datetime).toLocaleString('ru-RU', { day:'2-digit', month:'2-digit', year:'2-digit', hour:'2-digit', minute:'2-digit' })} · {slotItem.available_seats} мест
                    </option>
                  ))}
              </Select>
              {slotOptions.length > 0 && (
                <p className="text-xs text-aspectum-text-disabled mt-0.5">
                  {slotSearch
                    ? `${slotOptions.filter((s) => new Date(s.slot_datetime).toLocaleString('ru-RU').includes(slotSearch)).length} из ${slotOptions.length}`
                    : `${slotOptions.length} слотов`}
                </p>
              )}
            </Field>

            <div className={formGridClassName({ columns: 3 })}>
              <Field label="Цена" required>
                <TextInput
                  type="number"
                  step="0.01"
                  min="0"
                  value={editingPrice.price}
                  onChange={(e) => setEditingPrice((prev) => ({ ...prev, price: e.target.value }))}
                  placeholder="0.00"
                  required
                />
              </Field>
              <Field label="Валюта" required>
                <TextInput
                  value={editingPrice.currency}
                  onChange={(e) => setEditingPrice((prev) => ({ ...prev, currency: e.target.value.toUpperCase() }))}
                  placeholder="Код валюты"
                  maxLength={3}
                  required
                />
              </Field>
              <CheckboxField
                checked={editingPrice.is_active}
                onChange={(next) => setEditingPrice((prev) => ({ ...prev, is_active: next }))}
                text="Активна"
              />
            </div>

            <FormHint>
              Важно: в бэкенде цена должна ссылаться на слот и тип билета, причём слот обязан соответствовать этому типу билета.
            </FormHint>

            <FormActions
              saving={saving}
              saveLabel={editingPrice.id ? 'Сохранить' : 'Создать'}
              onCancel={() => setEditingPrice(null)}
            />
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Удалить цену?"
        message={`Цена «${deleteTarget?.id || ''}» будет удалена без возможности восстановления.`}
        confirmLabel="Удалить"
        danger
        loading={deleting}
      />
    </Layout>
  );
}
