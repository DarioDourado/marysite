import { lazy, Suspense, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { AdminShell } from '@/src/components/admin/AdminShell.tsx';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog.tsx';
import { Modal } from '@/src/components/ui/Modal.tsx';
import { CoverField } from './CoverField.tsx';
import { usePostForm } from './usePostForm.ts';

const RichEditor = lazy(() => import('@/src/components/cms/RichEditor.tsx'));

const fieldClass = 'w-full px-4 py-2 input bg-surface';

const Field = ({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) => (
  <div>
    <label htmlFor={id} className="block text-sm text-text-light mb-1">{label}</label>
    {children}
    {hint && <p className="text-xs text-text-light mt-1">{hint}</p>}
  </div>
);

/** /admin/blog/novo e /admin/blog/:id — formulário numa coluna, pela ordem em que o artigo aparece no site. */
export const AdminPostEditor = () => {
  const { t } = useTranslation();
  const { id } = useParams();
  const form = usePostForm(id);
  const { values } = form;
  const published = form.post?.status === 'published';

  if (!form.isNew && form.query.isError) {
    return (
      <AdminShell title={t('admin.blog.editTitle')}>
        <p role="alert" className="text-danger">{t('admin.blog.notFound')}</p>
        <Link to="/admin/blog" className="text-primary-dark hover:underline">← {t('admin.blog.back')}</Link>
      </AdminShell>
    );
  }
  if (!form.isNew && !form.post) {
    return (
      <AdminShell title={t('admin.blog.editTitle')}>
        <p className="text-text-light" role="status">{t('admin.common.loading')}</p>
      </AdminShell>
    );
  }

  return (
    <AdminShell title={form.isNew ? t('admin.blog.newTitle') : t('admin.blog.editTitle')}>
      <div className="sticky top-0 z-10 -mx-4 px-4 py-3 mb-6 bg-muted flex flex-wrap items-center gap-3 border-b border-line">
        <Link to="/admin/blog" className="text-primary-dark hover:underline">← {t('admin.blog.back')}</Link>
        {form.post && (
          <span className="text-sm text-text-light">{t(`admin.blog.statuses.${form.post.status}`)}</span>
        )}
        <div className="ml-auto flex flex-wrap gap-3">
          <button
            type="button"
            disabled={form.isSaving}
            onClick={published ? form.unpublish : form.save}
            className="px-5 py-2 rounded-button border border-line bg-surface disabled:opacity-60"
          >
            {published ? t('admin.blog.unpublish') : t('admin.blog.saveDraft')}
          </button>
          <button
            type="button"
            disabled={form.isSaving}
            onClick={published ? form.save : form.publish}
            className="px-5 py-2 btn-primary font-medium disabled:opacity-60"
          >
            {published ? t('admin.blog.save') : t('admin.blog.publish')}
          </button>
        </div>
      </div>

      <div className="max-w-3xl mx-auto space-y-5">
        <div>
          <p className="text-sm text-text-light mb-1">{t('admin.blog.cover')}</p>
          <CoverField value={values.cover} onChange={(cover) => form.set('cover', cover)} />
        </div>

        <Field id="post-title" label={t('admin.blog.fieldTitle')}>
          <input
            id="post-title"
            value={values.title}
            maxLength={200}
            onChange={(event) => form.set('title', event.target.value)}
            className={`${fieldClass} text-2xl font-serif`}
          />
        </Field>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Field id="post-date" label={t('admin.blog.date')}>
            <input
              id="post-date"
              type="date"
              value={values.publishedAt}
              onChange={(event) => form.set('publishedAt', event.target.value)}
              className={fieldClass}
            />
          </Field>
          <div className="sm:col-span-2">
            <Field id="post-slug" label={t('admin.blog.slug')}>
              <div className="flex items-center gap-1">
                <span className="text-text-light">/blog/</span>
                <input
                  id="post-slug"
                  value={values.slug}
                  maxLength={120}
                  onChange={(event) => form.setSlug(event.target.value)}
                  className={fieldClass}
                />
              </div>
            </Field>
          </div>
        </div>

        <Field id="post-excerpt" label={t('admin.blog.excerpt')} hint={`${values.excerpt.length}/300`}>
          <textarea
            id="post-excerpt"
            rows={3}
            maxLength={300}
            value={values.excerpt}
            onChange={(event) => form.set('excerpt', event.target.value)}
            className={fieldClass}
          />
        </Field>

        <div>
          <p className="text-sm text-text-light mb-1">{t('admin.blog.body')}</p>
          <div className="bg-surface rounded-control">
            <Suspense fallback={<p className="p-3 text-text-light">{t('admin.common.loading')}</p>}>
              <RichEditor key={form.editorKey} initialHtml={values.body} mode="post" onChange={(html) => form.set('body', html)} />
            </Suspense>
          </div>
        </div>

        <details className="bg-surface rounded-card border border-line p-4">
          <summary className="cursor-pointer text-primary-dark">{t('admin.blog.seo')}</summary>
          <div className="space-y-4 mt-4">
            <p className="text-sm text-text-light">{t('admin.blog.seoHint')}</p>
            <Field id="post-seo-title" label={t('admin.blog.seoTitle')} hint={`${values.seoTitle.length}/60`}>
              <input
                id="post-seo-title"
                value={values.seoTitle}
                maxLength={255}
                placeholder={values.title}
                onChange={(event) => form.set('seoTitle', event.target.value)}
                className={fieldClass}
              />
            </Field>
            <Field id="post-seo-description" label={t('admin.blog.seoDescription')} hint={`${values.seoDescription.length}/160`}>
              <textarea
                id="post-seo-description"
                rows={3}
                maxLength={500}
                value={values.seoDescription}
                placeholder={values.excerpt}
                onChange={(event) => form.set('seoDescription', event.target.value)}
                className={fieldClass}
              />
            </Field>
          </div>
        </details>
      </div>

      {form.conflict && (
        <Modal title={t('admin.blog.conflictTitle')} onClose={form.keepMine} className="max-w-md">
          <p className="text-text-light mb-6">{t('admin.blog.conflictMessage')}</p>
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" onClick={form.keepMine} className="px-5 py-2 rounded-control border border-line text-foreground">
              {t('admin.blog.keepMine')}
            </button>
            <button type="button" onClick={form.reloadFromServer} className="px-5 py-2 rounded-control btn-primary">
              {t('admin.blog.reload')}
            </button>
          </div>
        </Modal>
      )}

      {form.blocker.state === 'blocked' && (
        <ConfirmDialog
          title={t('admin.blog.unsavedTitle')}
          message={t('admin.blog.unsaved')}
          confirmLabel={t('admin.blog.leave')}
          onCancel={() => form.blocker.reset?.()}
          onConfirm={() => form.blocker.proceed?.()}
        />
      )}
    </AdminShell>
  );
};
