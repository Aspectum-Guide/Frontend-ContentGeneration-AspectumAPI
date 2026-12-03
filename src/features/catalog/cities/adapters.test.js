import { describe, expect, it } from 'vitest';
import { createEmptyCity, mergeCityRowWithApiDetail, toApiCityUpdatePayload } from './adapters';

describe('порог «все ИЛ» города', () => {
  it('пусто — уходит null, сервер возьмёт 15', () => {
    expect(toApiCityUpdatePayload(createEmptyCity()).il_full_zoom).toBeNull();
  });

  it('значение ползунка уходит числом', () => {
    const city = { ...createEmptyCity(), il_full_zoom: 13.5 };
    expect(toApiCityUpdatePayload(city).il_full_zoom).toBe(13.5);
  });

  it('значение из детали города не теряется', () => {
    expect(mergeCityRowWithApiDetail({ id: '1' }, { il_full_zoom: 12 }).il_full_zoom).toBe(12);
  });
});
