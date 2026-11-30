import { describe, expect, it } from 'vitest';
import {
  formatAudioWithoutTextLines,
  getAudioGuideLangsWithoutChapterText,
} from './audioGuideChapterText';

describe('audio guide chapter text', () => {
  it('lists only voiced languages flagged by the server', () => {
    const guide = {
      tracks: {
        ru: { audio_id: 'a1', chapter_text_issue: null },
        es: { audio_id: 'a2', chapter_text_issue: { code: 'no_timings', message: 'нет текста глав' } },
        de: { audio_id: null, audio_url: '', chapter_text_issue: { code: 'no_timings' } },
      },
    };
    expect(getAudioGuideLangsWithoutChapterText(guide)).toEqual(['ES']);
    expect(getAudioGuideLangsWithoutChapterText({})).toEqual([]);
  });

  it('caps confirmation lines', () => {
    const items = Array.from({ length: 10 }, (_, i) => ({ line: `«Гид ${i}» — ES: нет текста глав` }));
    const lines = formatAudioWithoutTextLines(items, 3);
    expect(lines).toEqual([
      '• «Гид 0» — ES: нет текста глав',
      '• «Гид 1» — ES: нет текста глав',
      '• «Гид 2» — ES: нет текста глав',
      '…и ещё 7',
    ]);
  });
});
