// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { NotFoundPage } from './NotFoundPage';

afterEach(cleanup);

describe('a route that does not exist', () => {
  it('says so instead of showing an empty page, and offers a way back', () => {
    render(
      <MemoryRouter initialEntries={['/nowhere']}>
        <NotFoundPage />
      </MemoryRouter>,
    );
    expect(screen.getByText('الصفحة دي مش موجودة')).toBeTruthy();
    const home = screen.getByRole('link', { name: /الرئيسية/ });
    expect(home.getAttribute('href')).toBe('/');
  });
});
