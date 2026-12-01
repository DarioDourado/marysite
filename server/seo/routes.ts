import { AREA_PATH, canonicalPathFor } from '../../src/lib/sectionPaths.ts';
/** Rotas públicas conhecidas e classificação de pedidos para SEO. */

export interface PublicRoute {
  path: string;
  /** Página do CMS de onde vêm o título e a descrição. */
  slug: 'home' | 'areas' | 'blog' | 'privacy' | 'terms';
  /** Se entra no sitemap e no índice. O blog fica fora enquanto não tiver artigos publicados. */
  indexable: boolean;
}

export interface RouteOptions {
  indexBlog: boolean;
}

export const publicRoutes = ({ indexBlog }: RouteOptions): PublicRoute[] => [
  { path: '/', slug: 'home', indexable: true },
  { path: '/areas', slug: 'areas', indexable: true },
  { path: '/blog', slug: 'blog', indexable: indexBlog },
  { path: '/privacidade', slug: 'privacy', indexable: true },
  { path: '/termos', slug: 'terms', indexable: true },
];

export type RouteKind = 'public' | 'admin' | 'post' | 'unknown';

export interface Classified {
  kind: RouteKind;
  route?: PublicRoute;
  /** Slug do artigo quando `kind === 'post'`. */
  postSlug?: string;
  /** Endereço de secção (`/sobre-mim`, `/areas/trauma`): a página real para o canonical. */
  canonicalPath?: string;
  /** Área pedida em `/areas/<slug>` (o servidor confirma que existe). */
  areaSlug?: string;
}

const POST_PATH = /^\/blog\/([a-z0-9]+(?:-[a-z0-9]+)*)$/;

export const classify = (pathname: string, routes: PublicRoute[]): Classified => {
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return { kind: 'admin' };
  const post = POST_PATH.exec(pathname);
  if (post?.[1]) return { kind: 'post', postSlug: post[1] };
  const area = AREA_PATH.exec(pathname);
  const canonical = canonicalPathFor(pathname);
  if (canonical !== pathname) {
    const real = routes.find((r) => r.path === canonical);
    if (real) return { kind: 'public', route: real, canonicalPath: canonical, ...(area?.[1] ? { areaSlug: area[1] } : {}) };
  }
  const route = routes.find((r) => r.path === pathname);
  return route ? { kind: 'public', route } : { kind: 'unknown' };
};

/** `/areas/` -> `/areas`; devolve null quando o caminho já está na forma canónica. */
export const canonicalPath = (pathname: string): string | null => {
  if (pathname.length > 1 && pathname.endsWith('/')) return pathname.replace(/\/+$/, '') || '/';
  return null;
};

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

/** Devolve o destino do redirecionamento 301, ou null se o pedido já está na forma canónica. */
export function canonicalRedirect(
  pathname: string,
  originalUrl: string,
  hostname: string,
  protocol: string,
  siteUrl: string | undefined,
  isProduction: boolean,
): string | null {
  const query = originalUrl.includes('?') ? originalUrl.slice(originalUrl.indexOf('?')) : '';
  const slashless = canonicalPath(pathname);
  let origin = '';
  if (isProduction && siteUrl && !LOCAL_HOSTS.has(hostname)) {
    const canonical = new URL(siteUrl);
    if (hostname !== canonical.hostname || protocol !== canonical.protocol.replace(':', '')) origin = canonical.origin;
  }
  if (!slashless && !origin) return null;
  return `${origin}${slashless ?? pathname}${query}`;
}
