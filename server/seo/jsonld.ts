import { listAt, textAt, type SeoContent } from './content.ts';
import { absolute, areaList, type PageMeta } from './meta.ts';
import type { PublicPost } from '../../src/types/posts/index.ts';
import type { Classified, PublicRoute } from './routes.ts';

type Node = Record<string, unknown>;

// Chave do CMS com o nome de cada página no breadcrumb
const BREADCRUMB_KEY: Record<PublicRoute['slug'], string> = {
  home: 'nav.home',
  areas: 'areasPage.title',
  blog: 'blog.title',
  privacy: 'privacy.title',
  terms: 'terms.title',
};

const clean = (node: Node): Node =>
  Object.fromEntries(Object.entries(node).filter(([, v]) => v !== '' && v !== undefined && v !== null && !(Array.isArray(v) && v.length === 0)));

const phone = (raw: string): string => {
  const digits = raw.replace(/\D/g, '');
  return digits ? `+${digits}` : '';
};

const socialUrls = (content: SeoContent): string[] =>
  listAt(content.texts, 'footer.social')
    .map((s) => (s as { url?: unknown }).url)
    .filter((u): u is string => typeof u === 'string' && /^https?:\/\//.test(u));

/**
 * Negócio, pessoa e site: comuns a todas as páginas públicas.
 * Grafo schema.org só com dados que existem no site:
 * nada de avaliações, preços, moradas ou redes sociais inventados.
 */
const siteNodes = (meta: PageMeta, siteUrl: string, content: SeoContent) => {
  const t = (path: string) => textAt(content.texts, path);
  const home = absolute(siteUrl, '/');
  const logo = content.images['brand.logo'];
  const photo = content.images['hero.photo'];
  const areas = areaList(content);

  const business = clean({
    '@type': 'ProfessionalService',
    '@id': `${home}#business`,
    name: t('brand.name'),
    description: t('footer.description'),
    url: home,
    image: photo ? absolute(siteUrl, photo.url) : undefined,
    logo: logo ? absolute(siteUrl, logo.url) : undefined,
    email: t('contacts.email'),
    telephone: phone(t('whatsapp.number')),
    areaServed: t('footer.location'),
    knowsAbout: areas.map((a) => a.title),
    founder: { '@id': `${home}#person` },
    sameAs: socialUrls(content),
    inLanguage: meta.htmlLang,
  });
  const person = clean({
    '@type': 'Person',
    '@id': `${home}#person`,
    name: t('brand.name'),
    jobTitle: 'Psicóloga Clínica',
    image: photo ? absolute(siteUrl, photo.url) : undefined,
    url: home,
    worksFor: { '@id': `${home}#business` },
  });
  const website = {
    '@type': 'WebSite',
    '@id': `${home}#website`,
    url: home,
    name: t('brand.name'),
    inLanguage: meta.htmlLang,
    publisher: { '@id': `${home}#business` },
  };
  return { t, home, areas, nodes: [business, person, website] };
};

export const buildJsonLd = (classified: Classified, meta: PageMeta, siteUrl: string, content: SeoContent | null): Node | null => {
  if (!content || classified.kind !== 'public' || !classified.route || !meta.canonical) return null;
  const { t, home, areas, nodes } = siteNodes(meta, siteUrl, content);
  const page = clean({
    '@type': 'WebPage',
    '@id': `${meta.canonical}#webpage`,
    url: meta.canonical,
    name: meta.title,
    description: meta.description,
    inLanguage: meta.htmlLang,
    isPartOf: { '@id': `${home}#website` },
    about: { '@id': `${home}#business` },
    primaryImageOfPage: meta.image ? { '@type': 'ImageObject', url: meta.image.url } : undefined,
    breadcrumb: classified.route.path === '/' ? undefined : { '@id': `${meta.canonical}#breadcrumb` },
  });

  const graph: Node[] = [...nodes, page];

  if (classified.route.path !== '/') {
    graph.push({
      '@type': 'BreadcrumbList',
      '@id': `${meta.canonical}#breadcrumb`,
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: t('nav.home'), item: home },
        { '@type': 'ListItem', position: 2, name: t(BREADCRUMB_KEY[classified.route.slug]), item: meta.canonical },
      ],
    });
  }

  if (classified.route.slug === 'areas') {
    for (const area of areas) {
      graph.push(clean({
        '@type': 'Service',
        '@id': `${meta.canonical}#${area.slug}`,
        name: area.title,
        serviceType: area.title,
        description: area.summary || area.whatIs,
        url: absolute(siteUrl, `/areas/${area.slug}`),
        provider: { '@id': `${home}#business` },
      }));
    }
  }

  return { '@context': 'https://schema.org', '@graph': graph };
};

/** Artigo: BlogPosting (autora = a pessoa do site) e breadcrumb Início › Blog › artigo. */
export const buildPostJsonLd = (post: PublicPost, meta: PageMeta, siteUrl: string, content: SeoContent | null): Node | null => {
  if (!content || !meta.canonical) return null;
  const { t, home, nodes } = siteNodes(meta, siteUrl, content);
  const article = clean({
    '@type': 'BlogPosting',
    '@id': `${meta.canonical}#article`,
    mainEntityOfPage: meta.canonical,
    url: meta.canonical,
    headline: post.title,
    description: meta.description,
    image: meta.image?.url,
    datePublished: post.publishedAt ?? undefined,
    dateModified: post.updatedAt.slice(0, 10),
    inLanguage: meta.htmlLang,
    author: { '@id': `${home}#person` },
    publisher: { '@id': `${home}#business` },
    isPartOf: { '@id': `${home}#website` },
  });
  const breadcrumb = {
    '@type': 'BreadcrumbList',
    '@id': `${meta.canonical}#breadcrumb`,
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: t('nav.home'), item: home },
      { '@type': 'ListItem', position: 2, name: t('blog.title'), item: absolute(siteUrl, '/blog') },
      { '@type': 'ListItem', position: 3, name: post.title, item: meta.canonical },
    ],
  };
  return { '@context': 'https://schema.org', '@graph': [...nodes, article, breadcrumb] };
};
