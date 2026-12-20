// Общие части списков заявок партнёров: вкладки по статусу и страницы.
// Сервер отдаёт { count, page, page_size, results, counts: { статус: число } }.

const TAB = 'px-3 py-1.5 rounded-md text-sm font-medium';

/** Вкладки по статусу; count — сколько заявок в нём (не показываем ноль). */
export function StatusTabs({ tabs, value, onChange }) {
  return (
    <div className="mb-4 flex flex-wrap gap-2 border-b border-aspectum-border pb-3" role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.value || 'all'}
          type="button"
          role="tab"
          aria-selected={tab.value === value}
          onClick={() => onChange(tab.value)}
          className={`${TAB} ${tab.value === value
            ? 'bg-aspectum-primary text-aspectum-on-accent'
            : 'bg-aspectum-surface-subtle text-aspectum-text-subtle hover:bg-aspectum-primary-muted'}`}
        >
          {tab.label}
          {tab.count ? ` · ${tab.count}` : ''}
        </button>
      ))}
    </div>
  );
}

const PAGER_BUTTON = 'px-3 py-1.5 text-sm font-medium rounded-lg border border-aspectum-border bg-aspectum-surface hover:bg-aspectum-surface-muted disabled:opacity-50';

/** «Назад / Дальше», если заявок больше одной страницы. */
export function Pager({ page, pageSize, count, onPage }) {
  if (!count || count <= pageSize) return null;
  const pages = Math.ceil(count / pageSize);
  return (
    <div className="mt-4 flex items-center gap-3 text-sm text-aspectum-text-subtle">
      <button type="button" className={PAGER_BUTTON} disabled={page <= 1} onClick={() => onPage(page - 1)}>Назад</button>
      <span>Страница {page} из {pages}</span>
      <button type="button" className={PAGER_BUTTON} disabled={page >= pages} onClick={() => onPage(page + 1)}>Дальше</button>
    </div>
  );
}
