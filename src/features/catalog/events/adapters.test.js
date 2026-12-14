import { describe, expect, it } from 'vitest';
import { buildLangOptions } from '../shared/i18n';
import { createEmptyEvent, mergeEventWithDetail, toApiEventPayload } from './adapters';

describe('createEmptyEvent', () => {
  it('starts with a language key so the editor shows tabs and the title field', () => {
    const event = createEmptyEvent();
    const options = buildLangOptions([event.title, event.description]);
    expect(options.map((o) => o.code)).toEqual(['ru']);
  });

  it('keeps an empty title invalid until the user types one', () => {
    const payload = toApiEventPayload(createEmptyEvent());
    expect(Object.values(payload.title).some((v) => String(v).trim())).toBe(false);
  });

  it('sends the typed title in the active language', () => {
    const event = { ...createEmptyEvent(), title: { ru: 'Новое событие' } };
    expect(toApiEventPayload(event).title).toEqual({ ru: 'Новое событие' });
  });
});

describe('средняя локация (СЛ)', () => {
  it('флаг из детали места уходит обратно при сохранении', () => {
    const event = mergeEventWithDetail({ id: '1' }, { is_medium: true });
    expect(event.is_medium).toBe(true);
    expect(toApiEventPayload(event).is_medium).toBe(true);
  });

  it('новое место — основная локация', () => {
    expect(toApiEventPayload(createEmptyEvent()).is_medium).toBe(false);
  });
});

it('keeps the existing StandupMSK route and sends null when the editor clears it', () => {
  const venues = [{ id: 39921020, label: 'Москва — Патрики' }];
  const event = mergeEventWithDetail({ id: 'event-1' }, {
    standupmsk_venue_id: 39921020,
    standupmsk_venues: venues,
  });
  expect(event.standupmsk_venues).toEqual(venues);
  expect(toApiEventPayload(event)).not.toHaveProperty('standupmsk_venue_id');
  expect(toApiEventPayload({ ...event, standupmsk_venue_id: 13652706 }).standupmsk_venue_id).toBe(13652706);
  expect(toApiEventPayload({ ...event, standupmsk_venue_id: null }).standupmsk_venue_id).toBeNull();
  expect(toApiEventPayload(createEmptyEvent())).not.toHaveProperty('standupmsk_venue_id');
});
