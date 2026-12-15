import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { eventsAPI, imagesAPI } from '../../../api/generation';
import { staffCatalogAPI } from '../../../api/staffCatalog';
import { eventsCatalogAPI } from './api';
import EventMediaPanel from './EventMediaPanel';
import { useEventsCatalog } from './useEventsCatalog';

const oldCover = { id: 'old-cover', url: '/media/old-cover.png' };
const publishedEvent = {
  id: 'walk',
  title: { ru: 'Прогулка' },
  is_show: true,
  image_url: oldCover.url,
  media: { image: oldCover },
};

function CatalogEditor() {
  const catalog = useEventsCatalog();
  return (
    <>
      <button type="button" onClick={() => catalog.openEdit(publishedEvent)}>Открыть событие</button>
      {catalog.editingEvent && (
        <EventMediaPanel
          event={catalog.editingEvent}
          disabled={catalog.editLoading}
          mediaSaving={catalog.mediaSaving}
          mediaError={catalog.mediaError}
          onPatchMedia={catalog.patchEventMedia}
          onUploadImage={catalog.uploadEventImage}
        />
      )}
    </>
  );
}

async function openMedia(label) {
  render(<MemoryRouter><CatalogEditor /></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: 'Открыть событие' }));
  const button = screen.getByRole('button', { name: `Загрузить файл — ${label}` });
  await waitFor(() => expect(button.disabled).toBe(false));
  return button.parentElement.querySelector('input[type="file"]');
}

describe('local images in a published event', () => {
  beforeEach(() => {
    vi.spyOn(eventsCatalogAPI, 'list').mockResolvedValue({ data: { events: [publishedEvent] } });
    vi.spyOn(eventsCatalogAPI, 'get').mockResolvedValue({ data: publishedEvent });
    vi.spyOn(eventsCatalogAPI, 'listCities').mockResolvedValue({ data: [] });
    vi.spyOn(eventsCatalogAPI, 'listFilters').mockResolvedValue({ data: [] });
    vi.spyOn(staffCatalogAPI, 'languages').mockResolvedValue({ data: [] });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it.each([
    { label: 'Обложка', field: 'image_id', mediaKey: 'image' },
    { label: 'Title-изображение', field: 'title_image_id', mediaKey: 'title_image' },
  ])('attaches a local file to $label and displays its preview', async ({ label, field, mediaKey }) => {
    const file = new File(['image'], 'photo.png', { type: 'image/png' });
    const upload = vi.spyOn(imagesAPI, 'upload').mockResolvedValue({ data: { id: 'new-image' } });
    const setMedia = vi.spyOn(eventsAPI, 'setMedia').mockResolvedValue({
      data: {
        image_url: mediaKey === 'image' ? '/media/photo.png' : oldCover.url,
        image_copyright: '',
        media: { image: oldCover, [mediaKey]: { id: 'new-image', url: '/media/photo.png' } },
      },
    });

    fireEvent.change(await openMedia(label), { target: { files: [file] } });

    await waitFor(() => expect(document.querySelector('img[src="/media/photo.png"]')).not.toBeNull());
    const [form] = upload.mock.calls[0];
    expect(form.get('file')).toBe(file);
    expect(form.has('event_id')).toBe(false);
    expect(setMedia).toHaveBeenCalledExactlyOnceWith(publishedEvent.id, { [field]: 'new-image' });
    expect(Boolean(document.querySelector('img[src="/media/old-cover.png"]')))
      .toBe(mediaKey === 'title_image');
  });

  it('shows a failed upload and leaves the event media untouched', async () => {
    vi.spyOn(imagesAPI, 'upload').mockRejectedValue(new Error('Файл не загрузился'));
    const setMedia = vi.spyOn(eventsAPI, 'setMedia');
    const input = await openMedia('Обложка');
    fireEvent.change(input, { target: { files: [new File(['image'], 'photo.png', { type: 'image/png' })] } });

    await screen.findByText('Файл не загрузился');
    expect(setMedia).not.toHaveBeenCalled();
    expect(input.disabled).toBe(false);
    expect(document.querySelector('img[src="/media/old-cover.png"]')).not.toBeNull();
  });
});
