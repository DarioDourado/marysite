import { z } from 'zod';
import { imageRefSchema } from '@/src/types/cms/index.ts';

export const POST_STATUSES = ['draft', 'published'] as const;
export const postStatusSchema = z.enum(POST_STATUSES);
export type PostStatus = z.infer<typeof postStatusSchema>;

export const postListItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  slug: z.string(),
  status: postStatusSchema,
  /** `YYYY-MM-DD`; rascunhos podem não ter data. */
  publishedAt: z.string().nullable(),
  cover: imageRefSchema.nullable(),
  updatedAt: z.string(),
  version: z.number(),
});
export type PostListItem = z.infer<typeof postListItemSchema>;

export const postListSchema = z.object({ items: z.array(postListItemSchema) });

export const postAdminSchema = postListItemSchema.extend({
  excerpt: z.string(),
  /** HTML; as imagens trazem `data-media-id` e o `src` atual. */
  body: z.string(),
  seoTitle: z.string(),
  seoDescription: z.string(),
  createdAt: z.string(),
});
export type PostAdmin = z.infer<typeof postAdminSchema>;

export const postCardSchema = z.object({
  slug: z.string(),
  title: z.string(),
  excerpt: z.string(),
  publishedAt: z.string().nullable(),
  cover: imageRefSchema.nullable(),
  updatedAt: z.string(),
});
export type PostCard = z.infer<typeof postCardSchema>;

export const publicPostListSchema = z.object({ items: z.array(postCardSchema) });

export const publicPostSchema = postCardSchema.extend({
  body: z.string(),
  seoTitle: z.string(),
  seoDescription: z.string(),
});
export type PublicPost = z.infer<typeof publicPostSchema>;

export const publicPostLookupSchema = z.object({
  post: publicPostSchema.nullable(),
  redirectSlug: z.string().nullable(),
});
export type PublicPostLookup = z.infer<typeof publicPostLookupSchema>;

/** Corpo de POST (criar) e, com `version`, de PATCH (atualizar). */
export interface PostWrite {
  title: string;
  slug?: string;
  publishedAt: string | null;
  excerpt: string;
  coverImageId: string | null;
  body: string;
  seoTitle: string;
  seoDescription: string;
}

export interface PostFilters {
  status: PostStatus | '';
  q: string;
}
