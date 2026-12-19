// Агенты: партнёр, который подключает других партнёров (обычно в своём городе)
// и получает процент от нашей выручки с их продаж — бессрочно.
// Поля сервера: city_id / city_name, recruited_by_id / recruited_by_name /
// recruited_at, agent_percent, recruited_count. Старый сервер их не отдаёт —
// тогда блоки агента просто не показываются.

const pick = (value) => {
  if (!value) return '';
  if (typeof value === 'string') return value;
  return value.ru || value.en || Object.values(value).find(Boolean) || '';
};

/** Есть ли на сервере поля агентов (иначе форма их не показывает и не шлёт). */
export const supportsAgents = (partner) =>
  Boolean(partner) && ('recruited_by_id' in partner || 'agent_percent' in partner);

/** Партнёр — агент: у него есть подключённые или задан его процент. */
export const isAgent = (partner) =>
  Boolean(partner) && (Number(partner.recruited_count) > 0 || (partner.agent_percent !== null && partner.agent_percent !== undefined && partner.agent_percent !== ''));

export const formatPercent = (value) =>
  value === null || value === undefined || value === '' ? '' : `${String(value).replace('.', ',')} %`;

/** Города из /city/list для выпадающего списка: [{ id, label }] по алфавиту. */
export function cityOptions(list) {
  return (Array.isArray(list) ? list : [])
    .filter((city) => city && city.id)
    .map((city) => ({ id: String(city.id), label: pick(city.name) || pick(city.title) || String(city.id).slice(0, 8) }))
    .sort((a, b) => a.label.localeCompare(b.label, 'ru'));
}

/** Кандидаты в агенты: все партнёры, кроме самого себя, по алфавиту. */
export function agentOptions(partners, selfId) {
  return (Array.isArray(partners) ? partners : [])
    .filter((item) => item && item.id && String(item.id) !== String(selfId || ''))
    .map((item) => ({ id: String(item.id), label: item.name || String(item.id).slice(0, 8) }))
    .sort((a, b) => a.label.localeCompare(b.label, 'ru'));
}

/** Поиск по списку партнёров (без учёта регистра). */
export function filterOptions(options, query) {
  const needle = String(query || '').trim().toLowerCase();
  if (!needle) return options;
  return options.filter((item) => item.label.toLowerCase().includes(needle));
}

/** Значения полей агента для формы. */
export function agentValues(partner) {
  return {
    city_id: partner?.city_id ? String(partner.city_id) : '',
    recruited_by_id: partner?.recruited_by_id ? String(partner.recruited_by_id) : '',
    agent_percent: partner?.agent_percent ?? '',
  };
}

const normPercent = (value) => (value === '' || value === null || value === undefined ? null : String(value).replace(',', '.'));

/**
 * Только изменённые поля агента — чтобы повторное сохранение карточки не
 * трогало связь (и дату подключения), если её не меняли.
 */
export function agentPatch(partner, values) {
  const before = agentValues(partner);
  const patch = {};
  if ((values.city_id || '') !== before.city_id) patch.city_id = values.city_id || null;
  if ((values.recruited_by_id || '') !== before.recruited_by_id) patch.recruited_by_id = values.recruited_by_id || null;
  if (normPercent(values.agent_percent) !== normPercent(before.agent_percent)) patch.agent_percent = normPercent(values.agent_percent);
  return patch;
}

/** Подключённые партнёры агента: сервер фильтрует по ?recruited_by=, а мы — ещё раз (старый сервер фильтр не знает). */
export function recruitedOf(list, agentId) {
  return (Array.isArray(list) ? list : []).filter((item) => String(item?.recruited_by_id || '') === String(agentId));
}
