import { screen, waitFor } from '@testing-library/react';
import { AxiosError } from 'axios';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { page, renderWithCms, section, text } from '@/src/test/harness.tsx';
import type { AuthUser } from '@/src/types/auth/index.ts';
import type { PostAdmin, PublicPost } from '@/src/types/posts/index.ts';
import { Post } from './Post.tsx';

const transporter = vi.hoisted(() => ({ publicGet: vi.fn(), getBySlug: vi.fn() }));
vi.mock('@/src/services/transporters/posts/index.ts', () => ({ postsTransporter: transporter }));
const auth = vi.hoisted(() => ({ value: { user: null as AuthUser | null } }));
vi.mock('@/src/hooks/auth/index.ts', () => ({ useAuth: () => auth.value }));

const blogPage = page('blog', [
  section('blog', [
    text('title', 'Blog'), text('loading', 'A carregar'), text('back', 'Voltar ao blog'),
    text('ctaTitle', 'Quer falar sobre isto?'), text('ctaText', 'Marque.'), text('ctaButton', 'Marcar consulta'),
  ]),
]);
const systemPage = page('site', [section('system', [])]);

const published: PublicPost = {
  slug: 'ansiedade', title: 'Ansiedade no trabalho', excerpt: 'Resumo', publishedAt: '2026-11-12', updatedAt: '2026-11-20T09:00:00',
  cover: { id: 'c', url: '/media/capa.webp', alt: 'Capa' },
  body: '<h2>Sinais</h2><p>Texto</p><img src="/media/a.webp" alt="Foto" onerror="alert(1)"><script>alert(2)</script>',
  seoTitle: 'Ansiedade | Mariline', seoDescription: 'Desc',
};

const notFound = () =>
  new AxiosError('x', undefined, undefined, undefined, { status: 404, data: { code: 'NOT_FOUND' } } as never);

const Where = () => <p data-testid="where">{useLocation().pathname}</p>;

const renderAt = (slug: string) =>
  renderWithCms(
    <Routes>
      <Route path="/" element={<Navigate to={`/blog/${slug}`} replace />} />
      <Route path="/blog/:slug" element={<><Post /><Where /></>} />
    </Routes>,
    { pages: [blogPage, systemPage] },
  );

describe('Post', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.value = { user: null };
  });

  it('shows the published post with date, cover, safe body and booking call to action', async () => {
    transporter.publicGet.mockResolvedValue({ post: published, redirectSlug: null });
    renderAt('ansiedade');
    expect(await screen.findByRole('heading', { level: 1, name: 'Ansiedade no trabalho' })).toBeInTheDocument();
    expect(screen.getByText('12 de novembro de 2026')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Capa' })).toHaveAttribute('src', '/media/capa.webp');
    expect(screen.getByRole('img', { name: 'Foto' })).not.toHaveAttribute('onerror');
    expect(document.querySelector('script')).toBeNull();
    expect(screen.getByRole('link', { name: 'Marcar consulta' })).toHaveAttribute('href', '/marcacoes');
    expect(screen.getByRole('link', { name: /Voltar ao blog/ })).toHaveAttribute('href', '/blog');
    await waitFor(() => expect(document.title).toBe('Ansiedade | Mariline'));
  });

  it('follows the redirect of an old address', async () => {
    transporter.publicGet.mockResolvedValue({ post: null, redirectSlug: 'novo' });
    renderAt('velho');
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/blog/novo'));
  });

  it('shows not found to visitors when the post does not exist', async () => {
    transporter.publicGet.mockRejectedValue(notFound());
    renderAt('rascunho');
    expect(await screen.findByRole('heading', { level: 1, name: /Página não encontrada|system\.notFound\.title/ })).toBeInTheDocument();
    expect(transporter.getBySlug).not.toHaveBeenCalled();
  });

  it('previews a draft for who manages the blog', async () => {
    auth.value = { user: { id: 'u', email: 'a@b.pt', displayName: 'M', role: 'editor', capabilities: ['text'], pages: ['blog'] } };
    transporter.publicGet.mockRejectedValue(notFound());
    const draft: PostAdmin = {
      id: 'p', slug: 'rascunho', title: 'Rascunho', excerpt: '', publishedAt: null, cover: null, status: 'draft',
      updatedAt: '2026-12-01T10:00:00', version: 1, body: '<p><img data-media-id="m" src="/media/x.webp" alt="X"></p>',
      seoTitle: '', seoDescription: '', createdAt: '2026-12-01T10:00:00',
    };
    transporter.getBySlug.mockResolvedValue(draft);
    renderAt('rascunho');
    expect(await screen.findByRole('heading', { level: 1, name: 'Rascunho' })).toBeInTheDocument();
    expect(screen.getByText('Pré-visualização — rascunho')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'X' })).not.toHaveAttribute('data-media-id');
  });
});
