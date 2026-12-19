import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ModerationDiff from './ModerationDiff';
import { ModerationQueue } from './SuppliersPage';

const diff = {
  is_new: false,
  rows: [
    {
      unit: 'description',
      label: 'Описание',
      live: { ru: 'Кремль за один день' },
      draft: { ru: 'Кремль за несколько часов' },
      changed: true,
      conflict: false,
    },
    {
      unit: 'tickets',
      label: 'Билеты и цены',
      live: [{ name: { ru: 'Взрослый' }, price: '1500', currency: 'RUB' }],
      draft: [{ name: { ru: 'Взрослый' }, price: '1700', currency: 'RUB' }],
      changed: true,
      conflict: true,
    },
    { unit: 'title', label: 'Название', live: { ru: 'А' }, draft: { ru: 'А' }, changed: false, conflict: false },
  ],
};

describe('ModerationDiff', () => {
  it('показывает изменённое, конфликт с выбором и список неизменённого', () => {
    const onResolve = vi.fn();
    const { container } = render(<ModerationDiff diff={diff} photoMeta={{}} resolutions={{}} onResolve={onResolve} />);

    expect(container.querySelector('del')?.textContent).toContain('один день');
    expect(container.querySelector('ins')?.textContent).toContain('несколько часов');
    expect(screen.getByText('конфликт')).toBeTruthy();
    expect(container.querySelector('[data-unit="tickets"]').className).toContain('bg-amber-50');
    expect(screen.getByText(/Без изменений: название/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Взять версию партнёра' }));
    fireEvent.click(screen.getByRole('button', { name: 'Оставить текущую на сайте' }));
    expect(onResolve.mock.calls).toEqual([
      ['tickets', 'partner'],
      ['tickets', 'live'],
    ]);
  });

  it('подсвечивает части из ответа сервера', () => {
    const { container } = render(<ModerationDiff diff={diff} highlight={['description']} />);
    expect(container.querySelector('[data-unit="description"]').className).toContain('bg-amber-50');
  });

  it('новое предложение — без «было»', () => {
    render(<ModerationDiff diff={{ is_new: true, rows: [] }} />);
    expect(screen.getByText(/на сайте его ещё нет/)).toBeTruthy();
  });
});

describe('ModerationQueue', () => {
  it('экскурсии и страницы вместе, с пометками «новое» / «правка»', () => {
    const onOpen = vi.fn();
    const items = [
      {
        type: 'tour',
        id: 'd1',
        kind: 'tour',
        partner_name: 'Волжские прогулки',
        title: { ru: 'Ярославль за один день' },
        is_update: true,
        changed_units: ['tickets', 'cover'],
        submitted_at: '2026-12-19T09:05:00Z',
      },
      {
        type: 'page',
        id: 'p1',
        kind: 'page',
        partner_id: 'p1',
        partner_name: 'Волжские прогулки',
        is_update: false,
        changed_units: ['page_description'],
      },
    ];
    render(<ModerationQueue items={items} onOpen={onOpen} />);

    expect(screen.getByText('Ярославль за один день')).toBeTruthy();
    expect(screen.getByText('Экскурсия')).toBeTruthy();
    expect(screen.getByText('Страница партнёра')).toBeTruthy();
    expect(screen.getByText('правка')).toBeTruthy();
    expect(screen.getByText('новое')).toBeTruthy();
    expect(screen.getByText(/билеты и цены, обложка/)).toBeTruthy();

    fireEvent.click(screen.getByText('Ярославль за один день'));
    expect(onOpen).toHaveBeenCalledWith(items[0]);
  });
});
