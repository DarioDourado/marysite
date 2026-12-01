import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEditMode } from '@/src/components/cms/EditModeContext.ts';
import { cmsErrorKey } from '@/src/lib/cms/errorKey.ts';
import { postsTransporter } from '@/src/services/transporters/posts/index.ts';
import { queryKeys } from '@/src/services/transporters/_queryKeys.ts';
import type { PostFilters, PostWrite } from '@/src/types/posts/index.ts';

export const useAdminPosts = (filters: PostFilters) =>
  useQuery({
    queryKey: queryKeys.posts.list(filters.status, filters.q),
    queryFn: () => postsTransporter.list(filters),
  });

export const useAdminPost = (id: string | undefined) =>
  useQuery({
    queryKey: queryKeys.posts.detail(id ?? ''),
    queryFn: () => postsTransporter.get(id ?? ''),
    enabled: Boolean(id),
  });

/** Rascunho visto por quem gere o blog (pré-visualização da página do artigo). */
export const useAdminPostBySlug = (slug: string, enabled: boolean) =>
  useQuery({
    queryKey: queryKeys.posts.bySlug(slug),
    queryFn: () => postsTransporter.getBySlug(slug),
    enabled,
    retry: false,
  });

export const usePublicPosts = () =>
  useQuery({ queryKey: queryKeys.posts.public, queryFn: postsTransporter.publicList });

export const usePublicPost = (slug: string) =>
  useQuery({
    queryKey: queryKeys.posts.publicDetail(slug),
    queryFn: () => postsTransporter.publicGet(slug),
    retry: false,
  });

function usePostMutation<TInput, TResult>(fn: (input: TInput) => Promise<TResult>, successKey: string | null) {
  const queryClient = useQueryClient();
  const { notify } = useEditMode();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => successKey && notify('success', successKey),
    onError: (error) => {
      const key = cmsErrorKey(error);
      // A mensagem geral diz «foi recarregado»; nos artigos quem decide é a pessoa (ver usePostForm)
      notify('error', key === 'admin.error.stale' ? 'admin.blog.stale' : key);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.posts.all }),
  });
}

export const usePostMutations = () => ({
  create: usePostMutation((input: PostWrite) => postsTransporter.create(input), 'admin.blog.saved'),
  update: usePostMutation(
    ({ id, input }: { id: string; input: Partial<PostWrite> & { version: number } }) => postsTransporter.update(id, input),
    'admin.blog.saved',
  ),
  publish: usePostMutation(({ id, version }: { id: string; version: number }) => postsTransporter.publish(id, version), 'admin.blog.published'),
  unpublish: usePostMutation(({ id, version }: { id: string; version: number }) => postsTransporter.unpublish(id, version), 'admin.blog.unpublished'),
  remove: usePostMutation((id: string) => postsTransporter.remove(id), 'admin.blog.deleted'),
});
