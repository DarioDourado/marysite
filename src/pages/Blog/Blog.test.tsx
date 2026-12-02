import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { page, renderWithCms, section, text } from '@/src/test/harness.tsx';
import type { PostCard } from '@/src/types/posts/index.ts';
import { Blog } from './Blog.tsx';

const transporter = vi.hoisted(() => ({ publicList: vi.fn() }));
vi.mock('@/src/services/transporters/posts/index.ts', () => ({ postsTransporter: transporter }));
vi.mock('@/src/hooks/cms/index.ts', async (original) => ({ ...(await original<object>()), useSeo: () => undefined }));

const blogPage = page('blog', [
  section('blog', [text('title', 'Blog'), text('intro', 'Intro'), text('empty', 'Sem artigos'), text('loading', 'A carregar'), text('error', 'Erro'), text('readMore', 'Ler artigo')]),
]);

const card = (over: Partial<PostCard>): PostCard => ({
  slug: 'ansiedade', title: 'Ansiedade no trabalho', excerpt: 'Resumo', publishedAt: '2026-11-12', cover: null,
  updatedAt: '2026-11-12T10:00:00', ...over,
});

describe('Blog', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows one linked card per published post', async () => {
    transporter.publicList.mockResolvedValue([
      card({ cover: { id: 'c', url: '/media/capa.webp', alt: 'Capa' } }),
      card({ slug: 'luto', title: 'Luto', publishedAt: '2026-11-03' }),
    ]);
    renderWithCms(<Blog />, { pages: [blogPage] });
    const link = await screen.findByRole('link', { name: /Ansiedade no trabalho/ });
    expect(link).toHaveAttribute('href', '/blog/ansiedade');
    expect(within(link).getByText('12 de novembro de 2026')).toHaveAttribute('datetime', '2026-11-12');
    expect(within(link).getByText('Resumo')).toBeInTheDocument();
    expect(within(link).getByText(/Ler artigo/)).toBeInTheDocument();
    expect(within(link).getByRole('img', { name: 'Capa' })).toHaveAttribute('src', '/media/capa.webp');
    expect(within(screen.getByRole('link', { name: /Luto/ })).queryByRole('img')).toBeNull();
    expect(screen.getByRole('link', { name: /Luto/ })).toHaveAttribute('href', '/blog/luto');
  });

  it('shows the empty state when there are no posts', async () => {
    transporter.publicList.mockResolvedValue([]);
    renderWithCms(<Blog />, { pages: [blogPage] });
    expect(await screen.findByText('Sem artigos')).toBeInTheDocument();
  });
});
