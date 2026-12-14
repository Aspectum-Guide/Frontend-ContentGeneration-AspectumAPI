import { afterEach, describe, expect, it, vi } from 'vitest';

describe('media preview credential', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('only uses the access token in the header and shares one in-flight request', async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetch);
    const { ensureMediaPreview } = await import('./mediaPreview');
    await Promise.all([ensureMediaPreview('test-access'), ensureMediaPreview('test-access')]);
    await ensureMediaPreview('test-access');
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toMatch(/\/media\/preview-session\/$/);
    expect(fetch.mock.calls[0][0]).not.toContain('test-access');
    expect(fetch.mock.calls[0][1]).toMatchObject({
      method: 'POST',
      credentials: 'include',
      headers: { Authorization: 'Bearer test-access' },
    });
  });

  it('clears the preview session on logout', async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetch);
    const { clearMediaPreview } = await import('./mediaPreview');
    clearMediaPreview();
    await vi.waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/media/preview-session/'),
        expect.objectContaining({ method: 'DELETE', credentials: 'include' }),
      );
    });
  });
});
