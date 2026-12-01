import { sectionPath } from '@/src/lib/sectionPaths.ts';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Cms } from '@/src/components/cms/Cms.tsx';
import { RICH_STYLES } from '@/src/components/cms/RichHtml.tsx';
import { FadeIn } from '@/src/components/ui/FadeIn.tsx';
import { mediaSrcSetEntry, mediaUrl } from '@/src/lib/cms/mediaUrl.ts';
import { sanitizePost } from '@/src/lib/cms/sanitize.ts';
import { formatLongDate } from '@/src/lib/formatDate.ts';
import { cn } from '@/src/lib/utils.ts';
import { NotFound } from '@/src/pages/NotFound/NotFound.tsx';
import { usePostPage, usePostSeo } from './usePostPage.ts';

/**
 * /blog/:slug — mesmo padrão visual das páginas legais (fundo `bg-muted`, cabeçalho centrado,
 * texto num cartão), com a capa por baixo do cabeçalho e o convite à marcação no fim.
 */
export const Post = () => {
  const { t } = useTranslation();
  const state = usePostPage();
  usePostSeo(state.kind === 'post' ? state.post : null, state.kind === 'post' && state.preview);

  if (state.kind === 'notFound') return <NotFound />;
  if (state.kind !== 'post') {
    return (
      <section className="pt-12 md:pt-14 min-h-screen bg-muted">
        <p className="max-w-4xl mx-auto px-6 py-24 text-center text-text-light" role={state.kind === 'error' ? 'alert' : 'status'}>
          <Cms k={state.kind === 'error' ? 'blog.error' : 'blog.loading'} />
        </p>
      </section>
    );
  }

  const { post, preview } = state;
  const srcSet = post.cover?.srcset?.split(',').map(mediaSrcSetEntry).join(', ');

  return (
    <section className="pt-12 md:pt-14 min-h-screen bg-muted">
      {preview && (
        <p className="sticky top-12 md:top-14 z-40 bg-foreground text-on-primary text-center text-sm py-2">
          {t('admin.blog.previewBanner')}
        </p>
      )}
      <div className="max-w-4xl mx-auto px-4 md:px-6 py-16 md:py-24">
        <FadeIn className="text-center max-w-3xl mx-auto mb-10 md:mb-14">
          <Link to="/blog" className="inline-block text-sm text-primary-dark hover:underline mb-8">
            ← <Cms k="blog.back" />
          </Link>
          {post.publishedAt && (
            <p className="text-sm uppercase tracking-widest text-primary-dark mb-6">
              <time dateTime={post.publishedAt}>{formatLongDate(post.publishedAt)}</time>
            </p>
          )}
          <h1 className="text-4xl md:text-6xl font-serif font-normal text-foreground mb-6 tracking-tight">{post.title}</h1>
          {post.excerpt && <p className="text-lg md:text-xl text-text-light leading-relaxed">{post.excerpt}</p>}
        </FadeIn>

        {post.cover && (
          <img
            src={mediaUrl(post.cover.url)}
            srcSet={srcSet}
            sizes="(min-width: 896px) 896px, 100vw"
            width={post.cover.width ?? undefined}
            height={post.cover.height ?? undefined}
            alt={post.cover.alt}
            className="w-full aspect-video object-cover rounded-card shadow-card mb-10 md:mb-14"
          />
        )}

        <article className="bg-surface rounded-tile border border-line shadow-card px-6 py-10 md:px-12 md:py-14">
          <div
            className={cn(
              'text-lg text-text-light leading-relaxed [&_h2:not(:first-child)]:mt-10',
              '[&_img]:w-full [&_img]:h-auto [&_img]:rounded-card [&_img]:my-8',
              RICH_STYLES,
            )}
            dangerouslySetInnerHTML={{ __html: sanitizePost(post.body) }}
          />
        </article>

        <div className="mt-10 md:mt-14 bg-primary/20 rounded-card p-10 text-center">
          <h2 className="text-2xl md:text-3xl font-serif font-normal text-foreground mb-4"><Cms k="blog.ctaTitle" /></h2>
          <p className="text-lg text-text-light leading-relaxed max-w-2xl mx-auto mb-8"><Cms k="blog.ctaText" /></p>
          <Link to={sectionPath('booking-section')} className="inline-block px-10 py-4 btn-primary font-semibold">
            <Cms k="blog.ctaButton" />
          </Link>
        </div>
      </div>
    </section>
  );
};
