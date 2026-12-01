import type { Request } from 'express';
import { createContentLoader, createPostLoader, type ContentLoader, type PostLoader, type SeoContent } from './content.ts';
import { headTags, injectIntoTemplate, noscriptBlock, postNoscriptBlock } from './html.ts';
import { buildJsonLd, buildPostJsonLd } from './jsonld.ts';
import { areaList, buildMeta, buildPostMeta } from './meta.ts';
import { canonicalPath, classify, publicRoutes, type Classified } from './routes.ts';
import { robotsTxt, sitemapXml } from './sitemap.ts';

export { canonicalPath, canonicalRedirect } from './routes.ts';

export interface SeoOptions {
  siteUrl?: string | undefined;
  apiBase?: string | undefined;
  loader?: ContentLoader | undefined;
  postLoader?: PostLoader | undefined;
}

export interface RenderResult {
  html: string;
  status: 200 | 404;
  robots: string;
  /** Endereço antigo de um artigo: o servidor responde 301 para aqui. */
  redirect?: string;
}

const HOST = /^[a-z0-9.-]+(:\d{1,5})?$/i;

export const createSeo = (options: SeoOptions) => {
  const loadContent = options.loader ?? createContentLoader(options.apiBase);
  const loadPost = options.postLoader ?? createPostLoader(options.apiBase);
  // O blog entra no índice e no sitemap quando tem pelo menos um artigo publicado
  const routesFor = (content: SeoContent | null) => publicRoutes({ indexBlog: (content?.posts.length ?? 0) > 0 });
  const indexable = (content: SeoContent | null) => routesFor(content).filter((r) => r.indexable).map((r) => r.path);
  const configuredUrl = options.siteUrl?.replace(/\/+$/, '');

  // Sem SITE_URL deduz-se do pedido, só com hosts bem formados (nunca refletir um Host arbitrário).
  const siteUrlFor = (req: Pick<Request, 'protocol' | 'get'>): string => {
    if (configuredUrl) return configuredUrl;
    const host = req.get('host') ?? '';
    return HOST.test(host) ? `${req.protocol}://${host}` : 'http://localhost';
  };

  return {
    configuredUrl,
    robots: (req: Pick<Request, 'protocol' | 'get'>) => robotsTxt(siteUrlFor(req)),
    async sitemap(req: Pick<Request, 'protocol' | 'get'>): Promise<string> {
      const content = await loadContent();
      return sitemapXml(siteUrlFor(req), routesFor(content), content?.posts ?? []);
    },
    async render(template: string, req: Pick<Request, 'protocol' | 'get'>, pathname: string): Promise<RenderResult> {
      const siteUrl = siteUrlFor(req);
      const content = await loadContent();
      const classified = classify(pathname, routesFor(content));

      if (classified.kind === 'post' && classified.postSlug) {
        const lookup = await loadPost(classified.postSlug);
        if (lookup?.redirectSlug) return { html: '', status: 200, robots: '', redirect: `/blog/${lookup.redirectSlug}` };
        if (lookup?.post) {
          const meta = buildPostMeta(lookup.post, pathname, siteUrl, content);
          const head = headTags(meta, buildPostJsonLd(lookup.post, meta, siteUrl, content), indexable(content));
          const html = injectIntoTemplate(template, meta, head, postNoscriptBlock(lookup.post, content, siteUrl));
          return { html, status: 200, robots: meta.robots };
        }
        // Sem resposta da API não se inventa um 404: metadados do blog, fora do índice, e o site carrega o artigo no navegador
        const fallback: Classified = lookup === null
          ? { kind: 'public', route: { path: '/blog', slug: 'blog', indexable: false } }
          : { kind: 'unknown' };
        const meta = buildMeta(fallback, pathname, siteUrl, content);
        const html = injectIntoTemplate(template, meta, headTags(meta, null, indexable(content)), '');
        return { html, status: lookup === null ? 200 : 404, robots: meta.robots };
      }

      // /areas/<slug> de uma área que não existe: 404 (só quando há conteúdo para confirmar)
      if (classified.areaSlug && content && !areaList(content).some((a) => a.slug === classified.areaSlug)) {
        const meta = buildMeta({ kind: 'unknown' }, pathname, siteUrl, content);
        return { html: injectIntoTemplate(template, meta, headTags(meta, null, indexable(content)), ''), status: 404, robots: meta.robots };
      }

      const meta = buildMeta(classified, pathname, siteUrl, content);
      const head = headTags(meta, buildJsonLd(classified, meta, siteUrl, content), indexable(content));
      const html = injectIntoTemplate(template, meta, head, noscriptBlock(classified, content, siteUrl));
      return { html, status: classified.kind === 'unknown' ? 404 : 200, robots: meta.robots };
    },
  };
};
