import { authClient } from '@/src/lib/auth/session.ts';
import { publicApi } from '@/src/services/http/publicApi.ts';
import {
  postAdminSchema,
  postListSchema,
  publicPostListSchema,
  publicPostLookupSchema,
  type PostAdmin,
  type PostCard,
  type PostFilters,
  type PostListItem,
  type PostWrite,
  type PublicPostLookup,
} from '@/src/types/posts/index.ts';

const ADMIN = '/admin/posts';

export const postsTransporter = {
  async list(filters: PostFilters): Promise<PostListItem[]> {
    const { data } = await authClient.api.get<unknown>(ADMIN, {
      params: { status: filters.status || undefined, q: filters.q || undefined },
    });
    return postListSchema.parse(data).items;
  },

  async get(id: string): Promise<PostAdmin> {
    const { data } = await authClient.api.get<unknown>(`${ADMIN}/${id}`);
    return postAdminSchema.parse(data);
  },

  async getBySlug(slug: string): Promise<PostAdmin> {
    const { data } = await authClient.api.get<unknown>(`${ADMIN}/by-slug/${encodeURIComponent(slug)}`);
    return postAdminSchema.parse(data);
  },

  async create(input: PostWrite): Promise<PostAdmin> {
    const { data } = await authClient.api.post<unknown>(ADMIN, input);
    return postAdminSchema.parse(data);
  },

  async update(id: string, input: Partial<PostWrite> & { version: number }): Promise<PostAdmin> {
    const { data } = await authClient.api.patch<unknown>(`${ADMIN}/${id}`, input);
    return postAdminSchema.parse(data);
  },

  async publish(id: string, version: number): Promise<PostAdmin> {
    const { data } = await authClient.api.post<unknown>(`${ADMIN}/${id}/publish`, { version });
    return postAdminSchema.parse(data);
  },

  async unpublish(id: string, version: number): Promise<PostAdmin> {
    const { data } = await authClient.api.post<unknown>(`${ADMIN}/${id}/unpublish`, { version });
    return postAdminSchema.parse(data);
  },

  async remove(id: string): Promise<void> {
    await authClient.api.delete(`${ADMIN}/${id}`);
  },

  /** Site público (sem sessão). */
  async publicList(): Promise<PostCard[]> {
    const { data } = await publicApi.get<unknown>('/public/posts');
    return publicPostListSchema.parse(data).items;
  },

  async publicGet(slug: string): Promise<PublicPostLookup> {
    const { data } = await publicApi.get<unknown>(`/public/posts/${encodeURIComponent(slug)}`);
    return publicPostLookupSchema.parse(data);
  },
};
