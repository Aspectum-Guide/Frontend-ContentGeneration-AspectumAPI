// Звук аудиогида без текста глав: сервер такие дорожки не публикует
// (AspectumAPI ContentGeneration/services_tts/chapter_text_guard.py) и
// помечает их полем track.chapter_text_issue = {code, message, chapters}.

// Языки гида (в верхнем регистре), где есть звук, но нет текста глав.
export const getAudioGuideLangsWithoutChapterText = (guide) =>
  Object.entries(guide?.tracks || {})
    .filter(
      ([, track]) =>
        track?.chapter_text_issue && (track?.audio_id || track?.audio_url),
    )
    .map(([lang]) => String(lang).toUpperCase());

// Строки для окна подтверждения публикации: не больше limit, остальное числом.
export const formatAudioWithoutTextLines = (items = [], limit = 8) => {
  const lines = (Array.isArray(items) ? items : [])
    .map((item) => item?.line || '')
    .filter(Boolean);
  const shown = lines.slice(0, limit).map((line) => `• ${line}`);
  if (lines.length > limit) shown.push(`…и ещё ${lines.length - limit}`);
  return shown;
};
