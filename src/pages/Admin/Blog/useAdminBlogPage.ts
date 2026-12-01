import { useDeferredValue, useState } from 'react';
import { useAdminPosts, usePostMutations } from '@/src/hooks/posts/index.ts';
import type { PostListItem, PostStatus } from '@/src/types/posts/index.ts';

export const useAdminBlogPage = () => {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<PostStatus | ''>('');
  const q = useDeferredValue(query.trim());
  const posts = useAdminPosts({ status, q });
  const mutations = usePostMutations();
  const [pendingDelete, setPendingDelete] = useState<PostListItem | null>(null);

  const togglePublish = (post: PostListItem) => {
    const action = post.status === 'published' ? mutations.unpublish : mutations.publish;
    action.mutate({ id: post.id, version: post.version });
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    mutations.remove.mutate(pendingDelete.id, { onSettled: () => setPendingDelete(null) });
  };

  return {
    query, setQuery, status, setStatus, posts,
    items: posts.data ?? [],
    hasFilters: Boolean(q || status),
    isChanging: mutations.publish.isPending || mutations.unpublish.isPending,
    togglePublish,
    pendingDelete, setPendingDelete, confirmDelete,
    isDeleting: mutations.remove.isPending,
  };
};
