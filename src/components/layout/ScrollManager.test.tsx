import { render, waitFor } from '@testing-library/react';
import { fireEvent } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ScrollManager } from './ScrollManager.tsx';

const Where = () => <p data-testid="where">{useLocation().pathname}</p>;

const renderAt = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <ScrollManager />
      <Routes>
        <Route path="*" element={<><section id="about" /><section id="trauma" /><Where /></>} />
      </Routes>
    </MemoryRouter>,
  );

describe('ScrollManager', () => {
  afterEach(() => vi.restoreAllMocks());

  it('scrolls to the section of a clean address', async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    renderAt('/sobre-mim');
    await waitFor(() => expect(scroll).toHaveBeenCalled());
    expect(scroll.mock.contexts[0]).toBe(document.getElementById('about'));
  });

  it('replaces an old # link with the clean address', async () => {
    Element.prototype.scrollIntoView = vi.fn();
    const { getByTestId } = renderAt('/#about');
    await waitFor(() => expect(getByTestId('where')).toHaveTextContent('/sobre-mim'));
  });

  it('replaces an old area # link', async () => {
    Element.prototype.scrollIntoView = vi.fn();
    const { getByTestId } = renderAt('/areas#trauma');
    await waitFor(() => expect(getByTestId('where')).toHaveTextContent('/areas/trauma'));
  });

  it('does not jump to the top when the current page link is clicked again', async () => {
    const scrollTo = vi.fn();
    window.scrollTo = scrollTo as never;
    const { getByText } = render(
      <MemoryRouter initialEntries={['/blog']}>
        <ScrollManager />
        <Link to="/blog">Blog</Link>
      </MemoryRouter>,
    );
    await waitFor(() => expect(scrollTo).toHaveBeenCalledTimes(1));
    fireEvent.click(getByText('Blog'));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  it('scrolls again when a section link is clicked again', async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    const { getByText } = render(
      <MemoryRouter initialEntries={['/sobre-mim']}>
        <ScrollManager />
        <section id="about" />
        <Link to="/sobre-mim">Sobre</Link>
      </MemoryRouter>,
    );
    await waitFor(() => expect(scroll).toHaveBeenCalledTimes(1));
    fireEvent.click(getByText('Sobre'));
    await waitFor(() => expect(scroll).toHaveBeenCalledTimes(2));
  });
});
