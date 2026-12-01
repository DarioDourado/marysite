import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AdminShell } from '@/src/components/admin/AdminShell.tsx';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog.tsx';
import { POST_STATUSES, type PostStatus } from '@/src/types/posts/index.ts';
import { PostRow } from './PostRow.tsx';
import { useAdminBlogPage } from './useAdminBlogPage.ts';

/** /admin/blog: lista de artigos, com pesquisa, filtro de estado e ações. */
export const AdminBlog = () => {
  const { t } = useTranslation();
  const page = useAdminBlogPage();

  return (
    <AdminShell title={t('admin.blog.title')}>
      <div className="flex flex-wrap gap-3 mb-6">
        <input
          type="search"
          value={page.query}
          aria-label={t('admin.blog.search')}
          placeholder={t('admin.blog.search')}
          onChange={(event) => page.setQuery(event.target.value)}
          className="flex-1 min-w-[12rem] px-4 py-2 input bg-surface"
        />
        <select
          aria-label={t('admin.blog.status')}
          value={page.status}
          onChange={(event) => page.setStatus(event.target.value as PostStatus | '')}
          className="px-4 py-2 input bg-surface"
        >
          <option value="">{t('admin.blog.status')}: {t('admin.blog.all')}</option>
          {POST_STATUSES.map((status) => <option key={status} value={status}>{t(`admin.blog.statuses.${status}`)}</option>)}
        </select>
        <Link to="/admin/blog/novo" className="px-5 py-2 btn-primary font-medium">+ {t('admin.blog.new')}</Link>
      </div>

      {page.posts.isPending && <p className="text-text-light" role="status">{t('admin.common.loading')}</p>}
      {page.posts.isError && <p role="alert" className="text-danger">{t('admin.error.generic')}</p>}
      {page.posts.isSuccess && page.items.length === 0 && (
        <p className="text-text-light">{page.hasFilters ? t('admin.blog.emptyFiltered') : t('admin.blog.empty')}</p>
      )}

      <ul className="space-y-3">
        {page.items.map((post) => (
          <PostRow key={post.id} post={post} disabled={page.isChanging} onTogglePublish={page.togglePublish} onDelete={page.setPendingDelete} />
        ))}
      </ul>

      {page.pendingDelete && (
        <ConfirmDialog
          title={t('admin.blog.deleteTitle')}
          message={t('admin.blog.deleteMessage')}
          confirmLabel={t('admin.common.delete')}
          isPending={page.isDeleting}
          onCancel={() => page.setPendingDelete(null)}
          onConfirm={page.confirmDelete}
        />
      )}
    </AdminShell>
  );
};
