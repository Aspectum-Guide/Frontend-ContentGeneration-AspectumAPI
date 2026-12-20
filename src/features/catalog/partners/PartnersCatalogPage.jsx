import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { StatusBadge } from '@aspectum/admin-ui-web';
import { partnersAdminAPI } from '../../../api/partners';
import Layout from '../../../components/Layout';
import DataTable from '../../../components/ui/DataTable';
import { useLayoutActions } from '../../../context/useLayoutActions';
import { parseApiError } from '../../../utils/apiError';
import CatalogPageHeader from '../shared/components/CatalogPageHeader';
import PartnerFormModal from './PartnerFormModal';
import { LEGAL_FORMS, NPD_STATUS, PARTNER_STATUSES, formatAttributionMonths } from './partnerFormat';
import { isAgent } from './agent';

function statusLabel(value) {
  return PARTNER_STATUSES.find((item) => item.value === value)?.label || value;
}

export default function PartnersCatalogPage() {
  const navigate = useNavigate();
  const { setMobileActions } = useLayoutActions();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [onlyRequests, setOnlyRequests] = useState(false);
  // Заявки из кабинета, которые ждут нас: новые организации и подключения систем бронирования.
  const [inbox, setInbox] = useState({ applications: 0, integrations: 0 });

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await partnersAdminAPI.list();
      const data = response?.data;
      setItems(Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : []);
    } catch (err) {
      setError(parseApiError(err, 'Не удалось загрузить партнёров'));
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    let alive = true;
    // Старый сервер без этих списков — плашки просто нет.
    Promise.all([
      partnersAdminAPI.applications({ status: 'new', page_size: 1 }).catch(() => null),
      partnersAdminAPI.integrationRequests({ status: 'open', page_size: 1 }).catch(() => null),
    ]).then(([applications, integrations]) => {
      if (!alive) return;
      setInbox({
        applications: Number(applications?.data?.count) || 0,
        integrations: Number(integrations?.data?.count) || 0,
      });
    });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    setMobileActions([{ id: 'create-partner', label: 'Новый партнёр', onClick: () => setCreating(true), variant: 'primary' }]);
    return () => setMobileActions([]);
  }, [setMobileActions]);

  const needle = search.trim().toLowerCase();
  const openRequests = items.reduce((sum, item) => sum + (Number(item.open_code_requests) || 0), 0);
  const base = onlyRequests ? items.filter((item) => item.open_code_requests > 0) : items;
  const rows = needle
    ? base.filter((item) => [item.name, item.legal_name, item.inn, item.contact_email, item.city_name, item.recruited_by_name]
      .some((value) => (value || '').toLowerCase().includes(needle)))
    : base;

  const columns = [
    {
      key: 'name',
      label: 'Партнёр',
      render: (value, row) => (
        <span className="inline-flex flex-wrap items-center gap-1">
          <span className="font-medium text-aspectum-text">{value}</span>
          {isAgent(row) && <StatusBadge tone="info">Агент{row.recruited_count ? ` · ${row.recruited_count}` : ''}</StatusBadge>}
          {row.recruited_by_name && <StatusBadge tone="neutral">Агент: {row.recruited_by_name}</StatusBadge>}
          {row.open_code_requests > 0 && <StatusBadge tone="warning">Заявки: {row.open_code_requests}</StatusBadge>}
          {row.city_name && <span className="text-xs text-aspectum-text-subtle">· {row.city_name}</span>}
        </span>
      ),
    },
    {
      key: 'legal_form',
      label: 'Форма',
      render: (value, row) => {
        const form = LEGAL_FORMS.find((item) => item.value === value);
        if (!form) return <span className="text-aspectum-text-muted">не указана</span>;
        const npd = value === 'self_employed' ? NPD_STATUS[row.npd_status] : null;
        return (
          <span className="inline-flex flex-wrap items-center gap-1 text-aspectum-text-subtle">
            {form.label}
            {npd && <StatusBadge tone={npd.tone}>{npd.tone === 'success' ? 'ФНС: да' : npd.tone === 'danger' ? 'ФНС: нет' : 'ФНС: ?'}</StatusBadge>}
          </span>
        );
      },
    },
    {
      key: 'status',
      label: 'Статус',
      render: (value) => (
        <StatusBadge tone={value === 'active' ? 'success' : 'neutral'}>
          {statusLabel(value)}
        </StatusBadge>
      ),
    },
    {
      key: 'commission_percent',
      label: 'Комиссия',
      render: (value) => value
        ? <span className="tabular-nums text-aspectum-text-subtle">{String(value).replace('.', ',')} %</span>
        : <span className="text-aspectum-text-muted">не задана</span>,
    },
    { key: 'attribution_months', label: 'Срок, мес.', render: (value) => <span className="tabular-nums text-aspectum-text-subtle">{formatAttributionMonths(value)}</span> },
    { key: 'clients_count', label: 'Клиентов', render: (value) => <span className="tabular-nums text-aspectum-text-subtle">{value ?? 0}</span> },
    { key: 'codes_count', label: 'Кодов', render: (value) => <span className="tabular-nums text-aspectum-text-subtle">{value ?? 0}</span> },
    {
      key: 'open_payouts',
      label: 'Выплаты',
      render: (value) => (value
        ? <StatusBadge tone="warning">заявок: {value}</StatusBadge>
        : <span className="text-aspectum-text-muted">—</span>),
    },
    {
      key: 'members',
      label: 'Доступ к кабинету',
      render: (value) => {
        const members = Array.isArray(value) ? value : [];
        const active = members.filter((member) => member.status === 'active').length;
        const invited = members.filter((member) => member.status === 'invited').length;
        if (!active && !invited) return <span className="text-aspectum-text-muted">никого</span>;
        return <span className="tabular-nums text-aspectum-text-subtle">{active} есть{invited ? `, ${invited} ждут` : ''}</span>;
      },
    },
  ];

  return (
    <Layout>
      <CatalogPageHeader
        title="Партнёры"
        description="Партнёры раздают коды; клиенты, активировавшие их, закрепляются за партнёром, а их покупки идут в реестр с комиссией"
        createLabel="Новый партнёр"
        onCreate={() => setCreating(true)}
      />

      {(inbox.applications > 0 || inbox.integrations > 0) && (
        <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {inbox.applications > 0 && (
            <Link to="/catalog/partner-applications" className="font-medium underline">
              Новых заявок на организацию: {inbox.applications}
            </Link>
          )}
          {inbox.integrations > 0 && (
            <Link to="/catalog/partner-integrations" className="font-medium underline">
              Открытых заявок на подключение: {inbox.integrations}
            </Link>
          )}
        </div>
      )}

      {openRequests > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <span>Открытых заявок на коды: {openRequests}</span>
          <button type="button" className="font-medium underline" onClick={() => setOnlyRequests((v) => !v)}>
            {onlyRequests ? 'Показать всех партнёров' : 'Показать партнёров с заявками'}
          </button>
        </div>
      )}

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        error={error}
        emptyIcon="🤝"
        isFiltered={!!needle}
        emptyText="Партнёров пока нет"
        search={search}
        onSearch={setSearch}
        searchPlaceholder="Название, юр. название, ИНН, почта..."
        onRowClick={(row) => navigate(`/catalog/partners/${row.id}`)}
      />

      <PartnerFormModal
        open={creating}
        partner={null}
        onClose={() => setCreating(false)}
        onSaved={(saved) => {
          setCreating(false);
          navigate(`/catalog/partners/${saved.id}`);
        }}
      />
    </Layout>
  );
}
