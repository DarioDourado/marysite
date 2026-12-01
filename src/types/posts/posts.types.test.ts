import { describe, expect, it } from 'vitest';
import { postAdminSchema, postListSchema, publicPostLookupSchema } from './posts.types.ts';

const adminPost = {
  id: '01J', title: 'Luto', slug: 'luto', status: 'draft', publishedAt: null, cover: null,
  updatedAt: '2026-12-01T10:00:00', excerpt: '', body: '<p>x</p>', seoTitle: '', seoDescription: '',
  version: 1, createdAt: '2026-12-01T10:00:00',
};

describe('posts schemas', () => {
  it('accepts the admin post returned by the API', () => {
    expect(postAdminSchema.parse(adminPost).slug).toBe('luto');
  });

  it('accepts the admin list with a cover', () => {
    const cover = { id: 'm', url: '/media/a.webp', alt: '', width: 10, height: 10, srcset: null };
    const list = postListSchema.parse({ items: [{ ...adminPost, cover, status: 'published', publishedAt: '2026-11-12' }] });
    expect(list.items[0]?.cover?.url).toBe('/media/a.webp');
  });

  it('accepts a redirect lookup without post', () => {
    expect(publicPostLookupSchema.parse({ post: null, redirectSlug: 'novo' }).redirectSlug).toBe('novo');
  });

  it('rejects an unknown status', () => {
    expect(() => postAdminSchema.parse({ ...adminPost, status: 'archived' })).toThrow();
  });
});
