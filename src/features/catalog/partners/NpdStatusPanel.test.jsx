import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import NpdStatusPanel from './NpdStatusPanel';

const selfEmployed = {
  id: 'p1',
  legal_form: 'self_employed',
  inn: '525741209940',
  npd_status: 'active',
  npd_checked_at: '2026-12-19T10:00:00Z',
};

afterEach(cleanup);

describe('NpdStatusPanel', () => {
  it('показывает подтверждённый статус самозанятого', () => {
    render(<NpdStatusPanel partner={selfEmployed} />);
    expect(screen.getByText('Статус подтверждён ФНС')).toBeTruthy();
    expect(screen.getByText(/проверено/)).toBeTruthy();
  });

  it('у организации и у непроверенного партнёра ничего не показывает', () => {
    const { container, rerender } = render(<NpdStatusPanel partner={{ ...selfEmployed, legal_form: 'company' }} />);
    expect(container.textContent).toBe('');
    rerender(<NpdStatusPanel partner={{ ...selfEmployed, npd_status: '' }} />);
    expect(container.textContent).toBe('');
  });

  it('у самозанятого без ИНН напоминает, что без него выплату не оформить', () => {
    render(<NpdStatusPanel partner={{ ...selfEmployed, inn: '', npd_status: '', npd_checked_at: null }} />);
    expect(screen.getByText('ИНН не указан')).toBeTruthy();
    expect(screen.getByText(/заявку на выплату не принять/)).toBeTruthy();
  });
});
