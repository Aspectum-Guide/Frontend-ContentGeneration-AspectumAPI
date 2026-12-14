/** Settings written at container start into /app-config.js (see docker/40-app-config.sh). */
export function runtimeConfig() {
  try {
    const config = typeof window !== 'undefined' ? window.__APP_CONFIG__ : null;
    return config && typeof config === 'object' ? config : {};
  } catch {
    return {};
  }
}

/** Runtime contour takes precedence; the RU domain is the fallback for older deployments. */
export function isRuContour(config = runtimeConfig(), hostname = typeof window !== 'undefined' ? window.location.hostname : '') {
  const contour = String(config.contour || import.meta.env?.VITE_APP_CONTOUR || '').trim().toLowerCase();
  if (contour) return contour === 'ru';
  return hostname === 'aspectum-guide.ru' || hostname.endsWith('.aspectum-guide.ru');
}

export function hasPartnerQrLinks(config = runtimeConfig(), hostname = typeof window !== 'undefined' ? window.location.hostname : '') {
  if (typeof config.partnerQrLinks === 'boolean') return config.partnerQrLinks;
  return hostname === 'admin.dev3.aspectum-guide.ru';
}
