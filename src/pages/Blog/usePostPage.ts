import axios from 'axios';
import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@/src/hooks/auth/index.ts';
import { useAdminPostBySlug, usePublicPost } from '@/src/hooks/posts/index.ts';
import { canManageBlog } from '@/src/lib/auth/permissions.ts';
import { mediaUrl } from '@/src/lib/cms/mediaUrl.ts';
import { ROBOTS_NOINDEX, setCanonical, setMeta } from '@/src/lib/seo/head.ts';
import type { ImageRef } from '@/src/types/cms/index.ts';

export interface PostView {
  title: string;
  excerpt: string;
  publishedAt: string | null;
  cover: ImageRef | null;
  body: string;
  seoTitle: string;
  seoDescription: string;
}

type PostPageState =
  | { kind: 'loading' }
  | { kind: 'notFound' }
  | { kind: 'error' }
  | { kind: 'post'; post: PostView; preview: boolean };

const isNotFound = (error: unknown) => axios.isAxiosError(error) && error.response?.status === 404;

/** Artigo publicado (público) ou, para quem gere o blog, pré-visualização do rascunho. */
export const usePostPage = (): PostPageState => {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const published = usePublicPost(slug);
  const missing = published.isError && isNotFound(published.error);
  const draft = useAdminPostBySlug(slug, missing && canManageBlog(user));
  const redirectSlug = published.data?.redirectSlug;

  useEffect(() => {
    if (redirectSlug) navigate(`/blog/${redirectSlug}`, { replace: true });
  }, [redirectSlug, navigate]);

  if (published.data?.post) return { kind: 'post', post: published.data.post, preview: false };
  if (draft.data) return { kind: 'post', post: draft.data, preview: true };
  if (published.isPending || redirectSlug || draft.isLoading) return { kind: 'loading' };
  if (missing) return { kind: 'notFound' };
  return { kind: 'error' };
};

/** Título, descrição, canonical, partilha e robots do artigo durante a navegação no site. */
export const usePostSeo = (post: PostView | null, preview: boolean): void => {
  useEffect(() => {
    if (!post) return;
    const title = post.seoTitle || post.title;
    const description = post.seoDescription || post.excerpt;
    document.title = title;
    const canonical = setCanonical(window.location.pathname);
    setMeta('name', 'robots', preview ? ROBOTS_NOINDEX : 'index, follow, max-image-preview:large');
    setMeta('property', 'og:type', 'article');
    setMeta('property', 'og:url', canonical);
    setMeta('property', 'og:title', title);
    setMeta('name', 'twitter:title', title);
    if (description) {
      setMeta('name', 'description', description);
      setMeta('property', 'og:description', description);
      setMeta('name', 'twitter:description', description);
    }
    if (post.cover) {
      const image = `${window.location.origin}${mediaUrl(post.cover.url)}`;
      setMeta('property', 'og:image', image);
      setMeta('name', 'twitter:image', image);
    }
    // Ao sair do artigo, as outras páginas voltam a ser «website»
    return () => setMeta('property', 'og:type', 'website');
  }, [post, preview]);
};
