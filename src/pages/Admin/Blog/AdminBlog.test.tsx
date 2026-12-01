import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithCms } from '@/src/test/harness.tsx';
import type { PostListItem } from '@/src/types/posts/index.ts';
import { AdminBlog } from './AdminBlog.tsx';

const transporter = vi.hoisted(() => ({ list: vi.fn(), remove: vi.fn(), publish: vi.fn(), unpublish: vi.fn() }));
vi.mock('@/src/services/transporters/posts/index.ts', () => ({ postsTransporter: transporter }));
vi.mock('@/src/hooks/auth/index.ts', () => ({
  useAuth: () => ({ user: { id: 'u', email: 'a@b.pt', displayName: 'Mariline', role: 'admin', capabilities: ['text'], pages: ['blog'] } }),
}));

const post = (over: Partial<PostListItem>): PostListItem => ({
  id: 'p1', title: 'Ansiedade no trabalho', slug: 'ansiedade', status: 'published', publishedAt: '2026-11-12',
  cover: null, updatedAt: '2026-11-12T10:00:00', version: 1, ...over,
});

describe('AdminBlog', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lists posts with status, address and date', async () => {
    transporter.list.mockResolvedValue([
      post({}),
      post({ id: 'p2', title: 'Luto', slug: 'luto', status: 'draft', publishedAt: null }),
    ]);
    renderWithCms(<AdminBlog />, { pages: [] });
    const rows = await screen.findAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(within(rows[0]!).getByText('Publicado')).toBeInTheDocument();
    expect(within(rows[0]!).getByText(/\/blog\/ansiedade · 12 de novembro de 2026/)).toBeInTheDocument();
    expect(within(rows[0]!).getByRole('link', { name: 'Ver no site' })).toHaveAttribute('href', '/blog/ansiedade');
    expect(within(rows[0]!).getByRole('button', { name: 'Despublicar' })).toBeInTheDocument();
    expect(within(rows[1]!).getByText('Rascunho')).toBeInTheDocument();
    expect(within(rows[1]!).getByText(/sem data/)).toBeInTheDocument();
    expect(within(rows[1]!).getByRole('link', { name: 'Pré-visualizar' })).toBeInTheDocument();
    expect(within(rows[1]!).getByRole('button', { name: 'Publicar' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '+ Novo artigo' })).toHaveAttribute('href', '/admin/blog/novo');
  });

  it('asks before deleting and then deletes', async () => {
    transporter.list.mockResolvedValue([post({})]);
    transporter.remove.mockResolvedValue(undefined);
    renderWithCms(<AdminBlog />, { pages: [] });
    fireEvent.click(await screen.findByRole('button', { name: 'Eliminar' }));
    expect(transporter.remove).not.toHaveBeenCalled();
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Eliminar' }));
    await waitFor(() => expect(transporter.remove).toHaveBeenCalledWith('p1'));
  });

  it('shows the empty state', async () => {
    transporter.list.mockResolvedValue([]);
    renderWithCms(<AdminBlog />, { pages: [] });
    expect(await screen.findByText('Ainda não há artigos.')).toBeInTheDocument();
  });
});
