import {
  diffLines,
  diffWords,
  guideValueText,
  isGuideUnit,
  isPhotoUnit,
  isSinglePhotoUnit,
  isTextUnit,
  photoChanges,
  textChanges,
  ticketChanges,
  unitLabel,
  unitLines,
} from './moderation';

const photoUrl = (meta, id) => meta?.[id]?.preview_url || meta?.[id]?.url || null;

function Thumb({ meta, id, state = 'same' }) {
  const url = photoUrl(meta, id);
  const ring = state === 'add' ? 'ring-2 ring-green-500' : state === 'del' ? 'ring-2 ring-red-400 opacity-50' : '';
  return (
    <div className={`relative w-24 h-16 rounded-md overflow-hidden bg-gray-100 flex-shrink-0 ${ring}`} title={id}>
      {url ? <img src={url} alt="" className="w-full h-full object-cover" /> : null}
      {state === 'add' && <span className="absolute left-1 top-1 text-[10px] px-1.5 rounded bg-green-600 text-white">новое</span>}
      {state === 'del' && <span className="absolute left-1 top-1 text-[10px] px-1.5 rounded bg-red-600 text-white">убрано</span>}
    </div>
  );
}

function Words({ parts }) {
  return (
    <span className="whitespace-pre-wrap break-words">
      {parts.map((part, index) => {
        if (part.type === 'del') {
          return <del key={index} className="bg-red-50 text-red-700 line-through decoration-red-400">{part.text}</del>;
        }
        if (part.type === 'add') {
          return <ins key={index} className="bg-green-50 text-green-800 no-underline">{part.text}</ins>;
        }
        return <span key={index}>{part.text}</span>;
      })}
    </span>
  );
}

function Lines({ lines }) {
  const changed = lines.filter((line) => line.type !== 'same');
  if (!changed.length) return <div className="text-xs text-gray-400">Изменилось только оформление.</div>;
  return (
    <div className="space-y-0.5 text-sm">
      {lines.map((line, index) => {
        if (line.type === 'same') {
          return <div key={index} className="text-gray-500 whitespace-pre-wrap">{line.text}</div>;
        }
        return (
          <div
            key={index}
            className={`whitespace-pre-wrap px-1 rounded ${line.type === 'add' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700 line-through'}`}
          >
            {line.type === 'add' ? '+ ' : '− '}
            {line.text}
          </div>
        );
      })}
    </div>
  );
}

/** Что поменялось в одной части: before — на сайте сейчас, after — версия партнёра. */
export function UnitChange({ unit, before, after, photoMeta, ctx }) {
  if (isGuideUnit(unit)) {
    const from = guideValueText(unit, before);
    const to = guideValueText(unit, after);
    if (from === to) return <div className="text-xs text-gray-400">Без изменений.</div>;
    if (!to) return <del className="text-sm bg-red-50 text-red-700 whitespace-pre-wrap">{from}</del>;
    return (
      <div className="text-sm">
        <Words parts={diffWords(from, to)} />
      </div>
    );
  }
  if (isTextUnit(unit)) {
    const changes = textChanges(before, after);
    if (!changes.length) return <div className="text-xs text-gray-400">Без изменений.</div>;
    return (
      <div className="space-y-2 text-sm">
        {changes.map((change) => (
          <div key={change.lang} className="flex gap-2">
            <span className="text-[11px] font-semibold text-gray-400 w-6 flex-shrink-0 pt-0.5">{change.label}</span>
            <Words parts={change.parts} />
          </div>
        ))}
      </div>
    );
  }
  if (isSinglePhotoUnit(unit)) {
    return (
      <div className="flex items-center gap-3">
        {before ? <Thumb meta={photoMeta} id={before} /> : <span className="text-xs text-gray-400">нет</span>}
        <span className="text-gray-400">→</span>
        {after ? <Thumb meta={photoMeta} id={after} /> : <span className="text-xs text-gray-400">убрано</span>}
      </div>
    );
  }
  if (isPhotoUnit(unit)) {
    const items = photoChanges(before, after);
    if (!items.length) return <div className="text-xs text-gray-400">Фото нет.</div>;
    return (
      <div className="flex flex-wrap gap-2">
        {items.map((item) => (
          <Thumb key={`${item.id}-${item.state}`} meta={photoMeta} id={item.id} state={item.state} />
        ))}
      </div>
    );
  }
  if (unit === 'tickets') {
    const changes = ticketChanges(before, after);
    if (!changes.length) return <div className="text-xs text-gray-400">Изменился только порядок или перевод.</div>;
    return (
      <ul className="text-sm space-y-0.5">
        {changes.map((change, index) => (
          <li key={index}>
            {change.type === 'price' && (
              <>
                {change.name}: <del className="text-red-700 bg-red-50">{change.from}</del> →{' '}
                <ins className="text-green-800 bg-green-50 no-underline">{change.to}</ins>
              </>
            )}
            {change.type === 'add' && (
              <ins className="text-green-800 bg-green-50 no-underline">
                Новый билет «{change.name}» — {change.to}
              </ins>
            )}
            {change.type === 'del' && (
              <del className="text-red-700 bg-red-50">
                Убран билет «{change.name}» — {change.from}
              </del>
            )}
            {change.type === 'rename' && (
              <>
                Название билета: <del className="text-red-700 bg-red-50">{change.from}</del> →{' '}
                <ins className="text-green-800 bg-green-50 no-underline">{change.to}</ins> (или перевод)
              </>
            )}
          </li>
        ))}
      </ul>
    );
  }
  return <Lines lines={diffLines(unitLines(unit, before, ctx), unitLines(unit, after, ctx))} />;
}

/**
 * «Было → стало» по частям. Показываем только изменённое; конфликт (часть
 * поменяли и партнёр, и мы) — жёлтая строка с выбором версии.
 */
export default function ModerationDiff({
  diff,
  photoMeta,
  ctx,
  resolutions,
  onResolve,
  highlight = [],
  title = 'Было → стало',
}) {
  if (!diff) return null;
  const rows = diff.rows || [];
  if (diff.is_new) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-4 text-sm text-gray-700">
        <h2 className="text-sm font-semibold text-gray-900 mb-1">{title}</h2>
        Новое предложение: на сайте его ещё нет. Ниже — карточка целиком.
      </div>
    );
  }
  const changed = rows.filter((row) => row.changed || row.conflict);
  const same = rows.filter((row) => !(row.changed || row.conflict));
  return (
    <div className="bg-white rounded-xl border border-gray-200">
      <div className="px-4 pt-4 pb-2 flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
        <span className="text-xs text-gray-500">слева — на сайте сейчас, справа — что будет после одобрения</span>
      </div>
      {!changed.length && <div className="px-4 pb-4 text-sm text-gray-500">Отличий от сайта нет.</div>}
      <div className="divide-y divide-gray-100">
        {changed.map((row) => {
          const flagged = row.conflict || highlight.includes(row.unit);
          const choice = resolutions?.[row.unit];
          return (
            <div
              key={row.unit}
              data-unit={row.unit}
              className={`grid grid-cols-1 md:grid-cols-[180px_1fr] gap-2 px-4 py-3 ${flagged ? 'bg-amber-50' : ''}`}
            >
              <div className="text-sm font-medium text-gray-800">
                {row.label || unitLabel(row.unit)}
                {row.lang && row.label ? (
                  <span className="ml-1.5 text-[11px] font-semibold text-gray-400">{String(row.lang).toUpperCase()}</span>
                ) : null}
                {row.conflict ? (
                  <span className="ml-2 text-[11px] px-1.5 py-0.5 rounded bg-amber-200 text-amber-900">конфликт</span>
                ) : row.staff_changed ? (
                  <span className="ml-2 text-[11px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">меняли у нас</span>
                ) : null}
              </div>
              <div className="space-y-2 min-w-0">
                <UnitChange unit={row.unit} before={row.live} after={row.draft} photoMeta={photoMeta} ctx={ctx} />
                {row.conflict && (
                  <div className="space-y-2">
                    <div className="text-xs text-amber-900">
                      Пока партнёр правил, эту часть поменяли у нас. Выберите, какая версия останется на сайте.
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onResolve?.(row.unit, 'live')}
                        className={`text-xs px-3 py-1.5 rounded-lg border ${
                          choice === 'live' ? 'bg-gray-900 text-white border-gray-900' : 'bg-white border-gray-300 text-gray-800'
                        }`}
                      >
                        Оставить текущую на сайте
                      </button>
                      <button
                        type="button"
                        onClick={() => onResolve?.(row.unit, 'partner')}
                        className={`text-xs px-3 py-1.5 rounded-lg border ${
                          choice === 'partner' ? 'bg-green-600 text-white border-green-600' : 'bg-white border-gray-300 text-gray-800'
                        }`}
                      >
                        Взять версию партнёра
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {same.length ? (
        <div className="px-4 py-3 text-xs text-gray-500 border-t border-gray-100">
          Без изменений: {same.map((row) => (row.label || unitLabel(row.unit)).toLowerCase()).join(', ')}.
        </div>
      ) : null}
    </div>
  );
}
