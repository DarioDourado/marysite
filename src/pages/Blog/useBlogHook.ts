import { useTranslation } from 'react-i18next';
import { usePublicPosts } from '@/src/hooks/posts/index.ts';

export const useBlogHook = () => {
  const { t } = useTranslation();
  const query = usePublicPosts();
  return { t, posts: query.data ?? [], loading: query.isPending, error: query.isError ? 'error' : null };
};
