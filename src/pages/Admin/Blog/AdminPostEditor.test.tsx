import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AxiosError } from 'axios';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EditModeContext, type EditModeValue } from '@/src/components/cms/EditModeContext.ts';
import i18n from '@/src/lib/i18n.ts';
import type { PostAdmin } from '@/src/types/posts/index.ts';
import { AdminPostEditor } from './AdminPostEditor.tsx';

const transporter = vi.hoisted(() => ({ get: vi.fn(), create: vi.fn(), update: vi.fn(), publish: vi.fn(), unpublish: vi.fn() }));
vi.mock('@/src/services/transporters/posts/index.ts', () => ({ postsTransporter: transporter }));
vi.mock('@/src/hooks/auth/index.ts', () => ({
  useAuth: () => ({ user: { id: 'u', email: 'a@b.pt', displayName: 'M', role: 'admin', capabilities: ['text'], pages: ['blog'] } }),
}));
// O Tiptap não corre bem em jsdom: o editor é substituído por uma caixa de texto
vi.mock('@/src/components/cms/RichEditor.tsx', () => ({
  default: ({ initialHtml, onChange }: { initialHtml: string; onChange: (html: string) => void }) => (
    <textarea aria-label="Texto" defaultValue={initialHtml} onChange={(event) => onChange(event.target.value)} />
  ),
}));

const saved = (over: Partial<PostAdmin> = {}): PostAdmin => ({
  id: 'p1', title: 'Luto', slug: 'luto', status: 'draft', publishedAt: null, cover: null, updatedAt: '2026-12-01T10:00:00',
  version: 1, excerpt: '', body: '', seoTitle: '', seoDescription: '', createdAt: '2026-12-01T10:00:00', ...over,
});

const notify = vi.fn();

function renderEditor(path = '/admin/blog/novo') {
  const router = createMemoryRouter(
    [
      { path: '/admin/blog/novo', element: <AdminPostEditor /> },
      { path: '/admin/blog/:id', element: <AdminPostEditor /> },
      { path: '/admin/blog', element: <p>lista</p> },
    ],
    { initialEntries: [path] },
  );
  const edit = { notify, enabled: false, can: () => true } as unknown as EditModeValue;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  void i18n.changeLanguage('pt');
  render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <EditModeContext.Provider value={edit}>
          <RouterProvider router={router} />
        </EditModeContext.Provider>
      </I18nextProvider>
    </QueryClientProvider>,
  );
  return router;
}

describe('AdminPostEditor', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fills the address from the title until it is edited by hand', () => {
    renderEditor();
    const title = screen.getByLabelText('Título');
    const slug = screen.getByLabelText('Endereço');
    fireEvent.change(title, { target: { value: 'Luto: o que ninguém nos diz?' } });
    expect(slug).toHaveValue('luto-o-que-ninguem-nos-diz');
    fireEvent.change(slug, { target: { value: 'luto' } });
    fireEvent.change(title, { target: { value: 'Outro título' } });
    expect(slug).toHaveValue('luto');
  });

  it('creates the post and opens its edit page', async () => {
    transporter.create.mockResolvedValue(saved());
    transporter.get.mockResolvedValue(saved());
    const router = renderEditor();
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Luto' } });
    fireEvent.change(screen.getByLabelText('Resumo (aparece no cartão)'), { target: { value: 'Resumo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar rascunho' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/blog/p1'));
    expect(transporter.create).toHaveBeenCalledWith(expect.objectContaining({ title: 'Luto', slug: 'luto', excerpt: 'Resumo' }));
  });

  it('shows the incomplete message when publishing fails with POST_INCOMPLETE', async () => {
    transporter.get.mockResolvedValue(saved());
    transporter.publish.mockRejectedValue(
      new AxiosError('x', undefined, undefined, undefined, { status: 422, data: { code: 'POST_INCOMPLETE' } } as never),
    );
    renderEditor('/admin/blog/p1');
    fireEvent.click(await screen.findByRole('button', { name: 'Publicar' }));
    await waitFor(() => expect(notify).toHaveBeenCalledWith('error', 'admin.error.postIncomplete'));
  });

  it('warns before leaving with unsaved changes', async () => {
    renderEditor();
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Algo' } });
    fireEvent.click(screen.getByRole('link', { name: /Artigos/ }));
    expect(await screen.findByText('Tem alterações por guardar. Sair mesmo assim?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sair sem guardar' }));
    expect(await screen.findByText('lista')).toBeInTheDocument();
  });

  it('stops following the title once the post is published', async () => {
    transporter.get.mockResolvedValue(saved());
    transporter.publish.mockResolvedValue(saved({ status: 'published', version: 2 }));
    renderEditor('/admin/blog/p1');
    fireEvent.click(await screen.findByRole('button', { name: 'Publicar' }));
    await screen.findByRole('button', { name: 'Despublicar' });
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Luto corrigido' } });
    expect(screen.getByLabelText('Endereço')).toHaveValue('luto');
  });

  it('on a version conflict offers to reload the saved version', async () => {
    transporter.get.mockResolvedValueOnce(saved()).mockResolvedValue(saved({ title: 'Versão da colega', version: 2 }));
    transporter.update.mockRejectedValue(
      new AxiosError('x', undefined, undefined, undefined, { status: 409, data: { code: 'STALE_VERSION' } } as never),
    );
    renderEditor('/admin/blog/p1');
    fireEvent.change(await screen.findByLabelText('Título'), { target: { value: 'A minha versão' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar rascunho' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Recarregar' }));
    await waitFor(() => expect(screen.getByLabelText('Título')).toHaveValue('Versão da colega'));
    expect(notify).not.toHaveBeenCalledWith('error', 'admin.error.stale');
  });

  it('on a version conflict can keep my changes and save over', async () => {
    transporter.get.mockResolvedValueOnce(saved()).mockResolvedValue(saved({ title: 'Versão da colega', version: 2 }));
    transporter.update
      .mockRejectedValueOnce(new AxiosError('x', undefined, undefined, undefined, { status: 409, data: { code: 'STALE_VERSION' } } as never))
      .mockResolvedValue(saved({ title: 'A minha versão', version: 3 }));
    renderEditor('/admin/blog/p1');
    fireEvent.change(await screen.findByLabelText('Título'), { target: { value: 'A minha versão' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar rascunho' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Manter as minhas alterações' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByLabelText('Título')).toHaveValue('A minha versão');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar rascunho' }));
    await waitFor(() =>
      expect(transporter.update).toHaveBeenLastCalledWith('p1', expect.objectContaining({ title: 'A minha versão', version: 2 })),
    );
  });
});
