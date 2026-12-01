import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { formatLongDate } from '@/src/lib/formatDate.ts';
import { mediaUrl } from '@/src/lib/cms/mediaUrl.ts';
import { cn } from '@/src/lib/utils.ts';
import type { PostListItem } from '@/src/types/posts/index.ts';

interface PostRowProps {
  post: PostListItem;
  disabled: boolean;
  onTogglePublish: (post: PostListItem) => void;
  onDelete: (post: PostListItem) => void;
}

const actionClass = 'px-3 py-1 rounded-control border border-line text-sm bg-surface disabled:opacity-50';

export const PostRow = ({ post, disabled, onTogglePublish, onDelete }: PostRowProps) => {
  const { t } = useTranslation();
  const published = post.status === 'published';
  const date = post.publishedAt ? formatLongDate(post.publishedAt) : t('admin.blog.noDate');

  return (
    <li className="bg-surface rounded-card border border-line p-4 flex flex-wrap items-center gap-4">
      {post.cover ? (
        <img src={mediaUrl(post.cover.url)} alt="" className="w-20 h-14 rounded-control object-cover shrink-0" />
      ) : (
        <div aria-hidden="true" className="w-20 h-14 rounded-control bg-primary shrink-0" />
      )}
      <div className="flex-1 min-w-[12rem]">
        <h2 className="text-lg font-serif font-normal text-foreground">{post.title}</h2>
        <p className="text-sm text-text-light">/blog/{post.slug} · {date}</p>
      </div>
      <span
        className={cn(
          'px-2 py-0.5 rounded-control text-xs font-medium',
          published ? 'bg-primary-dark text-on-primary' : 'bg-muted text-text-light',
        )}
      >
        {t(`admin.blog.statuses.${post.status}`)}
      </span>
      <div className="flex flex-wrap gap-2">
        <Link to={`/admin/blog/${post.id}`} className={actionClass}>{t('admin.blog.edit')}</Link>
        <a href={`/blog/${post.slug}`} target="_blank" rel="noreferrer" className={actionClass}>
          {published ? t('admin.blog.view') : t('admin.blog.preview')}
        </a>
        <button type="button" disabled={disabled} onClick={() => onTogglePublish(post)} className={actionClass}>
          {published ? t('admin.blog.unpublish') : t('admin.blog.publish')}
        </button>
        <button type="button" onClick={() => onDelete(post)} className={cn(actionClass, 'text-danger')}>
          {t('admin.common.delete')}
        </button>
      </div>
    </li>
  );
};
