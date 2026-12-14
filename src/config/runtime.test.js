import { afterEach, describe, expect, it } from 'vitest';
import { getNavGroups, resolveNavScope } from './nav';
import { hasPartnerQrLinks, isRuContour } from './runtime';
import { explicitAppMode } from '../mode/appMode';

describe('runtime app-config', () => {
  afterEach(() => {
    delete window.__APP_CONFIG__;
  });

  it('takes the nav scope from the container config', () => {
    window.__APP_CONFIG__ = { navScope: 'catalog' };
    expect(resolveNavScope()).toBe('catalog');
  });

  it('falls back to everything without a config', () => {
    expect(resolveNavScope()).toBe('all');
  });

  it('forces the app mode from the container config', () => {
    window.__APP_CONFIG__ = { appMode: 'admin' };
    expect(explicitAppMode()).toBe('admin');
  });

  it('an explicit env still wins over the container config', () => {
    window.__APP_CONFIG__ = { appMode: 'admin' };
    expect(explicitAppMode({ VITE_APP_MODE: 'studio' })).toBe('studio');
    expect(explicitAppMode({})).toBeNull();
  });

  it('detects the RU contour and honours explicit configuration', () => {
    expect(isRuContour({}, 'admin.aspectum-guide.ru')).toBe(true);
    expect(isRuContour({}, 'admin.aspectum-guide.com')).toBe(false);
    expect(isRuContour({ contour: 'global' }, 'admin.aspectum-guide.ru')).toBe(false);
    expect(isRuContour({ contour: 'ru' }, 'localhost')).toBe(true);
  });

  it('keeps partner QR links on dev3 by default and allows a runtime override', () => {
    expect(hasPartnerQrLinks({}, 'admin.dev3.aspectum-guide.ru')).toBe(true);
    expect(hasPartnerQrLinks({}, 'new.studio.aspectum-guide.com')).toBe(false);
    expect(hasPartnerQrLinks({ partnerQrLinks: false }, 'admin.dev3.aspectum-guide.ru')).toBe(false);
    expect(hasPartnerQrLinks({ partnerQrLinks: true }, 'new.studio.aspectum-guide.com')).toBe(true);
  });

  it('hides Apple codes in RU navigation while retaining ordinary codes', () => {
    window.__APP_CONFIG__ = { contour: 'ru' };
    let paths = getNavGroups('catalog').flatMap((group) => group.items.map((item) => item.to));
    expect(paths).not.toContain('/catalog/apple-codes');
    expect(paths).toContain('/catalog/activation-codes');
    window.__APP_CONFIG__ = { contour: 'global' };
    paths = getNavGroups('catalog').flatMap((group) => group.items.map((item) => item.to));
    expect(paths).toContain('/catalog/apple-codes');
  });
});
