import { waitFor } from '@testing-library/react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { page, renderWithCms } from '@/src/test/harness.tsx';
import { useSeo } from './useSeo.ts';

const Home = () => {
  useSeo('home');
  return null;
};

describe('useSeo', () => {
  it('points a clean section address to the home page and keeps it indexable', async () => {
    const meta = document.createElement('meta');
    meta.name = 'seo-indexable';
    meta.content = '/,/areas';
    document.head.appendChild(meta);
    renderWithCms(
      <Routes>
        <Route path="/" element={<Navigate to="/sobre-mim" replace />} />
        <Route path="/sobre-mim" element={<Home />} />
      </Routes>,
      { pages: [page('home', [])] },
    );
    await waitFor(() => expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toMatch(/\/$/));
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('index, follow, max-image-preview:large');
  });
});
