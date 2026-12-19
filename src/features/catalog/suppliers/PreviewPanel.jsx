import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DESKTOP_HEIGHT,
  DESKTOP_WIDTH,
  PHONE_HEIGHT,
  PHONE_WIDTH,
  isPreviewReady,
  previewSiteOrigin,
  previewUrl,
} from './moderation';

/**
 * Предпросмотр «как на телефоне / на компьютере»: настоящая страница сайта
 * (/preview/event или /preview/partner) в iframe. Данные идут сообщением
 * (протокол — AspectumAPI docs/PARTNER_STUDIO.md): iframe говорит «готов»,
 * мы отвечаем карточкой и шлём её снова при каждой правке.
 */
export default function PreviewPanel({ kind, lang = 'ru', message, onClose }) {
  const [mode, setMode] = useState('phone');
  // Сколько раз iframe сказал «готов» (после каждой загрузки страницы сайта).
  const [readyTick, setReadyTick] = useState(0);
  const [width, setWidth] = useState(DESKTOP_WIDTH);
  const frameRef = useRef(null);
  const boxRef = useRef(null);
  const origin = useMemo(() => previewSiteOrigin(), []);
  const src = useMemo(() => previewUrl(origin, kind, lang), [origin, kind, lang]);

  useEffect(() => {
    const onMessage = (event) => {
      if (isPreviewReady(event, origin, frameRef.current?.contentWindow)) setReadyTick((tick) => tick + 1);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [origin]);

  // Страница перерисовывается часто — шлём, только когда данные правда поменялись.
  const payload = useMemo(() => (message ? JSON.stringify(message) : ''), [message]);

  useEffect(() => {
    if (!readyTick || !payload) return;
    frameRef.current?.contentWindow?.postMessage(JSON.parse(payload), origin);
  }, [readyTick, payload, origin]);

  useEffect(() => {
    const box = boxRef.current;
    if (!box || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  // Рамка рисуется снаружи iframe, чтобы сайт видел ровно 390 / 1280 px.
  const border = mode === 'desktop' ? 1 : 8;
  const scale = mode === 'desktop' ? Math.min(1, (width - 2 * border) / DESKTOP_WIDTH) : 1;
  const frameWidth = mode === 'desktop' ? DESKTOP_WIDTH : PHONE_WIDTH;
  const frameHeight = mode === 'desktop' ? DESKTOP_HEIGHT : PHONE_HEIGHT;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto" role="dialog" aria-label="Предпросмотр">
      <div className="bg-white rounded-xl w-full max-w-6xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold text-gray-900 flex-1">Предпросмотр — так увидят гости</h2>
          <div className="inline-flex rounded-lg border border-gray-300 overflow-hidden text-sm">
            {[
              ['phone', 'Телефон'],
              ['desktop', 'Компьютер'],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setMode(key)}
                className={`px-3 py-1.5 ${mode === key ? 'bg-aspectum-primary text-white' : 'bg-white text-gray-700'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <button type="button" onClick={onClose} className="text-sm px-3 py-1.5 rounded-lg border border-gray-300">
            Закрыть
          </button>
        </div>
        <div className="text-xs text-gray-500">
          Сайт: {origin}. Бронирование в предпросмотре выключено. Тексты «Важно знать» обновляются после сохранения.
          {!readyTick && ' Ждём страницу сайта…'}
        </div>
        <div ref={boxRef} className="w-full flex justify-center bg-gray-50 rounded-lg p-3">
          <div
            style={{ width: frameWidth * scale + 2 * border, height: frameHeight * scale + 2 * border }}
            className={mode === 'phone' ? 'rounded-[28px] border-8 border-gray-900 overflow-hidden bg-white' : 'border border-gray-300 overflow-hidden bg-white'}
          >
            {/* Одна и та же страница: при смене режима меняется только ширина, сайт перестраивает вёрстку сам. */}
            <iframe
              key={src}
              ref={frameRef}
              title="Предпросмотр на сайте"
              src={src}
              style={{
                width: frameWidth,
                height: frameHeight,
                transform: scale !== 1 ? `scale(${scale})` : undefined,
                transformOrigin: 'top left',
                border: 0,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
