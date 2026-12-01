/**
 * Endereços limpos (sem `#`) das secções da página inicial e das áreas.
 * Mostram a mesma página e descem até à secção; o canonical aponta para a página real.
 * Usado pelo site e pelo servidor de SEO.
 */
export const SECTION_PATHS = {
  '/sobre-mim': 'about',
  '/abordagem': 'approach',
  '/contactos': 'contacts',
  '/marcacoes': 'booking-section',
} as const satisfies Record<string, string>;

export type SectionId = (typeof SECTION_PATHS)[keyof typeof SECTION_PATHS];

const PATH_BY_SECTION = Object.fromEntries(
  Object.entries(SECTION_PATHS).map(([path, id]) => [id, path]),
) as Record<SectionId, string>;

export const AREA_PATH = /^\/areas\/([a-z0-9]+(?:-[a-z0-9]+)*)$/;

export const sectionPath = (id: SectionId): string => PATH_BY_SECTION[id];

export const areaPath = (slug: string): string => `/areas/${slug}`;

export const isSectionAlias = (pathname: string): boolean => pathname in SECTION_PATHS;

/** Id do elemento até onde descer, ou `null` quando o endereço não é de uma secção. */
export const scrollTargetFor = (pathname: string): string | null =>
  (SECTION_PATHS as Record<string, string>)[pathname] ?? AREA_PATH.exec(pathname)?.[1] ?? null;

/** Endereço limpo para um link antigo com `#` (`/#about`, `/areas#trauma`), ou `null`. */
const decodeHash = (hash: string): string | null => {
  try {
    return decodeURIComponent(hash.replace(/^#/, ''));
  } catch {
    return null; // link malformado (ex.: `%E0%A4%A`): ignora-se em vez de rebentar a página
  }
};

export const cleanPathForHash = (pathname: string, hash: string): string | null => {
  const id = decodeHash(hash);
  if (!id) return null;
  if (pathname === '/') return (PATH_BY_SECTION as Record<string, string>)[id] ?? null;
  if (pathname === '/areas' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) return areaPath(id);
  return null;
};

/** Página real de um endereço de secção (para canonical e robots). */
export const canonicalPathFor = (pathname: string): string => {
  if (isSectionAlias(pathname)) return '/';
  if (AREA_PATH.test(pathname)) return '/areas';
  return pathname;
};

const PAGE_SLUGS: Record<string, string> = {
  '/': 'home', '/areas': 'areas', '/blog': 'blog', '/privacidade': 'privacy', '/termos': 'terms',
};

/** Página do CMS de um endereço (também para endereços de secção); `undefined` noutras páginas. */
export const pageSlugForPath = (pathname: string): string | undefined => PAGE_SLUGS[canonicalPathFor(pathname)];

/** Id do elemento de um `#` antigo, ou `null` se estiver malformado. */
export const hashTarget = (hash: string): string | null => (hash ? decodeHash(hash) : null);
