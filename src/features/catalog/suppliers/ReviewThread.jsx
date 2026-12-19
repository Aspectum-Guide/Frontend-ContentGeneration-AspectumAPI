import { useCallback, useEffect, useRef, useState } from 'react';
import { partnerThreadsAPI } from '../../../api/partners';
import { parseApiError } from '../../../utils/apiError';
import { formatBytes } from './moderation';
import { formatDate } from './tourFormat';

const ACCEPT = '.glb,.usdz,.pdf,.jpg,.jpeg,.png,.heic,.zip';
const MAX_FILES = 5;

/**
 * Переписка с партнёром по правке (предложение, страница, гид), музею или
 * общему вопросу. Партнёр видит её в кабинете, в разделе «На проверке».
 * Открытие нити отмечает сообщения партнёра прочитанными; смена ``version``
 * перечитывает нить (возврат на доработку добавляет в неё реплику).
 */
export default function ReviewThread({
  type,
  id,
  partnerId,
  title = 'Переписка с партнёром',
  version = 0,
  onChange,
  onLoaded,
}) {
  const [messages, setMessages] = useState(null);
  const [text, setText] = useState('');
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const fileInput = useRef(null);
  const list = useRef(null);

  const load = useCallback(async () => {
    if (!type || !id) return;
    try {
      const response = await partnerThreadsAPI.messages(type, id, partnerId);
      setMessages(Array.isArray(response?.data?.results) ? response.data.results : []);
      setError(null);
      onLoaded?.(response?.data || {});
    } catch (err) {
      // Старый сервер без переписки — блок просто пустой.
      if (err?.response?.status === 404) setMessages([]);
      else setError(parseApiError(err, 'Не удалось загрузить переписку'));
    }
  }, [type, id, partnerId, onLoaded]);

  useEffect(() => {
    load();
  }, [load, version]);

  // Новые сообщения внизу: прокручиваем только ленту, страница остаётся на месте.
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [messages]);

  const send = async () => {
    if (!text.trim() && !files.length) return;
    setBusy(true);
    setError(null);
    try {
      await partnerThreadsAPI.send(type, id, { text: text.trim(), files, partnerId });
      setText('');
      setFiles([]);
      if (fileInput.current) fileInput.current.value = '';
      await load();
      onChange?.();
    } catch (err) {
      setError(parseApiError(err, 'Не удалось отправить сообщение'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
      <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
      {messages === null ? (
        <div className="text-xs text-gray-400">Загружаем…</div>
      ) : messages.length ? (
        <ul ref={list} className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
          {messages.map((message) => {
            const mine = message.side === 'moderator';
            return (
              <li key={message.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[92%] rounded-xl px-3 py-2 text-sm ${
                    mine ? 'bg-aspectum-primary-muted text-gray-900' : 'bg-gray-100 text-gray-900'
                  }`}
                >
                  <div className="text-[11px] text-gray-500 mb-0.5">
                    {mine ? message.author || 'Модератор' : message.author || 'Партнёр'} · {formatDate(message.created_at)}
                    {!mine && !message.read_at ? <span className="ml-1 text-blue-600">· новое</span> : null}
                  </div>
                  {message.text ? <div className="whitespace-pre-wrap break-words">{message.text}</div> : null}
                  {message.files?.length ? (
                    <ul className="mt-1 space-y-0.5">
                      {message.files.map((file) => (
                        <li key={file.url || file.name}>
                          <a href={file.url} target="_blank" rel="noreferrer" className="text-xs text-blue-700 underline break-all">
                            {file.name}
                          </a>
                          <span className="text-[11px] text-gray-500"> · {formatBytes(file.size)}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="text-xs text-gray-400">Сообщений пока нет.</div>
      )}
      {error && <div className="p-2 rounded-lg bg-red-50 text-red-700 text-xs">{error}</div>}
      <textarea
        rows={3}
        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
        placeholder="Ответ партнёру"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={fileInput}
          type="file"
          multiple
          accept={ACCEPT}
          className="text-xs max-w-full"
          onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, MAX_FILES))}
        />
        <button
          type="button"
          disabled={busy || (!text.trim() && !files.length)}
          onClick={send}
          className="ml-auto text-sm px-4 py-2 rounded-lg bg-aspectum-primary text-white disabled:opacity-40"
        >
          {busy ? 'Отправляем…' : 'Отправить'}
        </button>
      </div>
    </section>
  );
}
