// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useSettings } from '../../app/store';
import { ProfileSwitcher } from './ProfileSwitcher';

const noop = () => undefined;

beforeEach(() => {
  localStorage.clear();
  useSettings.setState({
    habits: [],
    habitLog: {},
    profiles: [
      { id: 'p1', name: 'أنا' },
      { id: 'p2', name: 'ماما' },
    ],
    activeProfileId: 'p1',
    profileData: { p2: { habits: [{ id: 'x', name: 'رياضة', order: 1, createdAt: '2026-12-01' }] } },
  });
});
afterEach(cleanup);

describe('ProfileSwitcher', () => {
  it('lists the people on the phone and marks the current one', () => {
    render(<ProfileSwitcher onClose={noop} />);
    expect(screen.getByText('أفراد البيت')).toBeTruthy();
    expect(screen.getByText('أنا')).toBeTruthy();
    expect(screen.getByText('ماما')).toBeTruthy();
    expect(screen.getByText('الفرد الحالي')).toBeTruthy();
  });

  it('switches to the other person and brings their data', () => {
    render(<ProfileSwitcher onClose={noop} />);
    fireEvent.click(screen.getByText('ماما'));
    const state = useSettings.getState();
    expect(state.activeProfileId).toBe('p2');
    expect(state.habits.map((h) => h.name)).toEqual(['رياضة']);
  });

  it('adds a new person from the input', () => {
    render(<ProfileSwitcher onClose={noop} />);
    fireEvent.change(screen.getByLabelText('اسم فرد جديد'), { target: { value: 'بابا' } });
    fireEvent.click(screen.getByLabelText('أضف فرد'));
    expect(useSettings.getState().profiles.map((p) => p.name)).toEqual(['أنا', 'ماما', 'بابا']);
  });

  it('asks before removing someone', () => {
    render(<ProfileSwitcher onClose={noop} />);
    fireEvent.click(screen.getByLabelText('امسح ماما'));
    expect(useSettings.getState().profiles).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'امسح' }));
    expect(useSettings.getState().profiles.map((p) => p.name)).toEqual(['أنا']);
  });
});
