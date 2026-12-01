import { buildBundle } from '../../src/lib/cms/bundle.ts';
import {
  cmsConfigSchema,
  PAGE_SLUGS,
  pageResponseSchema,
  type CmsConfig,
  type ImageRef,
  type PageResponse,
  type PageSlug,
} from '../../src/types/cms/index.ts';
import {
  publicPostListSchema,
  publicPostLookupSchema,
  type PostCard,
  type PublicPostLookup,
} from '../../src/types/posts/index.ts';

export interface SeoContent {
  config: CmsConfig;
  pages: Record<PageSlug, PageResponse>;
  texts: Record<string, unknown>;
  images: Record<string, ImageRef>;
  /** Artigos publicados, do mais recente para o mais antigo. */
  posts: PostCard[];
}

export type ContentLoader = () => Promise<SeoContent | null>;
/** Artigo por slug; `null` quando a API não responde (não é o mesmo que «não existe»). */
export type PostLoader = (slug: string) => Promise<PublicPostLookup | null>;

const FRESH_MS = 60_000;
const STALE_MS = 10 * 60_000;
const TIMEOUT_MS = 3_000;

export const buildContent = (config: CmsConfig, pages: Record<PageSlug, PageResponse>, posts: PostCard[] = []): SeoContent => {
  const sections = PAGE_SLUGS.flatMap((slug) => pages[slug].sections);
  const { texts, images } = buildBundle(sections, { locale: config.defaultLang, fallbackLocale: config.defaultLang });
  return { config, pages, texts, images, posts };
};

const getJson = async (url: string): Promise<unknown> => {
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { accept: 'application/json' } });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return response.json();
};

/**
 * Lê o conteúdo público da API.
 * - Cache curta para não pesar na API a cada pedido; se a API falhar, usa a última cópia boa.
 * - Sem API configurada ou sem cópia devolve null: o servidor serve o HTML base, nunca falha.
 */
export const createContentLoader = (apiBase: string | undefined, now: () => number = Date.now): ContentLoader => {
  let cached: { at: number; content: SeoContent } | null = null;
  let inflight: Promise<SeoContent | null> | null = null;

  const refresh = async (): Promise<SeoContent | null> => {
    try {
      const base = `${apiBase}/api/v1/public`;
      const [config, posts, ...pages] = await Promise.all([
        getJson(`${base}/config`),
        getJson(`${base}/posts`),
        ...PAGE_SLUGS.map((slug) => getJson(`${base}/pages/${slug}`)),
      ]);
      const parsed = Object.fromEntries(
        PAGE_SLUGS.map((slug, i) => [slug, pageResponseSchema.parse(pages[i])]),
      ) as Record<PageSlug, PageResponse>;
      const content = buildContent(cmsConfigSchema.parse(config), parsed, publicPostListSchema.parse(posts).items);
      cached = { at: now(), content };
      return content;
    } catch (error) {
      console.warn('[seo] conteúdo da API indisponível:', error instanceof Error ? error.message : error);
      return cached && now() - cached.at < STALE_MS ? cached.content : null;
    } finally {
      inflight = null;
    }
  };

  return async () => {
    if (!apiBase) return null;
    if (cached && now() - cached.at < FRESH_MS) return cached.content;
    inflight ??= refresh();
    return inflight;
  };
};

/**
 * Artigo por slug, com cache curta por slug. 404 da API → `{ post: null, redirectSlug: null }`;
 * falha de rede → `null` (o servidor serve metadados por omissão em vez de um 404 falso).
 */
export const createPostLoader = (apiBase: string | undefined, now: () => number = Date.now): PostLoader => {
  const cache = new Map<string, { at: number; value: PublicPostLookup }>();
  return async (slug) => {
    if (!apiBase) return null;
    const hit = cache.get(slug);
    if (hit && now() - hit.at < FRESH_MS) return hit.value;
    try {
      const response = await fetch(`${apiBase}/api/v1/public/posts/${encodeURIComponent(slug)}`, {
        signal: AbortSignal.timeout(TIMEOUT_MS), headers: { accept: 'application/json' },
      });
      if (!response.ok && response.status !== 404) throw new Error(`${response.status} ${slug}`);
      const value: PublicPostLookup = response.status === 404
        ? { post: null, redirectSlug: null }
        : publicPostLookupSchema.parse(await response.json());
      if (cache.size > 500) cache.clear();
      cache.set(slug, { at: now(), value });
      return value;
    } catch (error) {
      console.warn('[seo] artigo indisponível:', error instanceof Error ? error.message : error);
      return hit?.value ?? null;
    }
  };
};

/** Lê `a.b.0.c` de um objeto aninhado (mesmo formato que `t('a.b.0.c')`). */
export const textAt = (texts: Record<string, unknown>, path: string): string => {
  let node: unknown = texts;
  for (const part of path.split('.')) {
    if (node === null || typeof node !== 'object') return '';
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === 'string' ? node : '';
};

export const listAt = (texts: Record<string, unknown>, path: string): unknown[] => {
  let node: unknown = texts;
  for (const part of path.split('.')) {
    if (node === null || typeof node !== 'object') return [];
    node = (node as Record<string, unknown>)[part];
  }
  return Array.isArray(node) ? node : [];
};
