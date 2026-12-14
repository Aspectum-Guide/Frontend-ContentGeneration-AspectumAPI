export function createEmptyEvent() {
  return {
    id: null,
    // Language tabs are built from the keys of title/description, so a new event
    // must start with one language key (like createEmptyCity) or the editor shows
    // "no translations" and there is nowhere to type the required title.
    title: { ru: '' },
    description: {},
    tag_ids: [],
    related_event_ids: [],
    related_events: [],
    city_id: '',
    is_show: true,
    is_bookable: false,
    is_medium: false,
    start_address: '',
    index: null,
    rank: null,
    image_url: null,
    image_copyright: '',
    lat: null,
    lon: null,
    media: null,
    information: [],
    feed: [],
    external_product: null,
  };
}

export function fromApiEventRow(row) {
  if (!row || typeof row !== 'object') return null;
  return {
    ...row,
    id: row.id,
    title: row.title && typeof row.title === 'object' ? row.title : {},
    description: row.description && typeof row.description === 'object' ? row.description : {},
    tag_ids: (row.tag_ids || row.tags || []).map(String),
    city_id: row.city_id ? String(row.city_id) : '',
    is_show: row.is_show ?? true,
    is_bookable: row.is_bookable ?? false,
    is_medium: row.is_medium ?? false,
    start_address: row.start_address || '',
    index: row.index ?? null,
    rank: row.rank ?? null,
    audio_guide_count: row.audio_guide_count ?? 0,
    image_url: row.image_url || row?.media?.image?.url || null,
    image_copyright: row.image_copyright || row?.media?.image?.copyright || '',
    lat: row.lat ?? null,
    lon: row.lon ?? null,
    media: row.media || null,
    external_product: row.external_product || null,
  };
}

export function mergeEventWithDetail(row, detail) {
  const base = fromApiEventRow(row) || createEmptyEvent();
  const d = detail && typeof detail === 'object' ? detail : {};
  return {
    ...base,
    title: d.title || base.title || {},
    description: d.description || base.description || {},
    city_id: d.city_id ? String(d.city_id) : (base.city_id || ''),
    tag_ids: (d.tag_ids || d.tags || base.tag_ids || []).map(String),
    related_event_ids: (d.related_event_ids || base.related_event_ids || []).map(String),
    related_events: d.related_events || base.related_events || [],
    is_show: d.is_show ?? base.is_show ?? true,
    is_bookable: d.is_bookable ?? base.is_bookable ?? false,
    is_medium: d.is_medium ?? base.is_medium ?? false,
    standupmsk_venue_id: d.standupmsk_venue_id !== undefined
      ? d.standupmsk_venue_id : base.standupmsk_venue_id,
    original_standupmsk_venue_id: d.standupmsk_venue_id !== undefined
      ? d.standupmsk_venue_id : base.original_standupmsk_venue_id,
    standupmsk_venues: d.standupmsk_venues ?? base.standupmsk_venues,
    start_address: d.start_address ?? base.start_address ?? '',
    index: d.index ?? base.index ?? null,
    rank: d.rank ?? base.rank ?? null,
    audio_guide_count: d.audio_guide_count ?? base.audio_guide_count ?? 0,
    image_url: d.image_url || base.image_url || null,
    image_copyright: d.image_copyright || base.image_copyright || '',
    lat: d.lat ?? base.lat ?? null,
    lon: d.lon ?? base.lon ?? null,
    media: d.media || base.media || null,
    information: d.information || base.information || [],
    feed: d.feed || base.feed || [],
    external_product: d.external_product !== undefined ? d.external_product : (base.external_product || null),
  };
}

export function toApiEventPayload(event) {
  const payload = {
    title: event?.title || {},
    description: event?.description || {},
    is_show: !!event?.is_show,
    is_bookable: !!event?.is_bookable,
    is_medium: !!event?.is_medium,
    start_address: event?.start_address || '',
    city_id: event?.city_id || null,
    tag_ids: (event?.tag_ids || []).filter(Boolean).map(String),
    related_event_ids: (event?.related_event_ids || []).filter(Boolean).map(String),
  };
  if (event?.index != null && event.index !== '') payload.index = Number(event.index);
  if (event?.standupmsk_venue_id !== event?.original_standupmsk_venue_id) {
    payload.standupmsk_venue_id = event.standupmsk_venue_id;
  }
  if (event?.rank != null && event.rank !== '') payload.rank = Number(event.rank);
  if (event?.lat != null) payload.lat = Number(event.lat);
  if (event?.lon != null) payload.lon = Number(event.lon);
  return payload;
}
