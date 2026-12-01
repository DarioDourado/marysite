import { describe, expect, it, vi } from 'vitest';
import type { ItemNode, PageResponse, PageSlug, SectionNode } from '../../src/types/cms/index.ts';
import type { PostCard, PublicPostLookup } from '../../src/types/posts/index.ts';
import { buildContent, createContentLoader } from './content.ts';
import { createSeo } from './index.ts';
import { canonicalPath, canonicalRedirect, classify, publicRoutes } from './routes.ts';

const item = (key: string, value: string, kind: ItemNode['kind'] = 'text', children: ItemNode[] = []): ItemNode => ({
  id: key, key, kind, position: 0, isActive: true, version: 1, value: { pt: value }, image: null, linkUrl: null, children,
});
const image = (key: string, url: string): ItemNode => ({ ...item(key, ''), kind: 'image', value: null, image: { id: key, url, alt: '' } });
const section = (key: string, items: ItemNode[], type: SectionNode['type'] = 'object'): SectionNode => ({ id: key, key, type, items });
const page = (slug: PageSlug, title: string, description: string, sections: SectionNode[] = []): PageResponse => ({
  slug, seo: { pt: { title, description } }, ogImage: null, sections,
});

const pages: Record<PageSlug, PageResponse> = {
  site: page('site', 'Site', 'Descrição do site', [
    section('brand', [item('name', 'Mariline Bôto'), image('logo', '/media/logo.webp')]),
    section('nav', [item('home', 'Início'), item('areas', 'Áreas'), item('blog', 'Blog')]),
    section('contacts', [item('email', 'a@b.pt')]),
    section('whatsapp', [item('number', '351912345678')]),
    section('footer', [
      item('description', 'Apoio psicológico'),
      item('location', 'Online'),
      item('social', '', 'list', [
        { ...item('0', 'Instagram', 'link'), linkUrl: '#' },
        { ...item('1', 'LinkedIn', 'link'), linkUrl: 'https://linkedin.com/in/x' },
      ]),
    ]),
  ]),
  home: page('home', 'Título </script><b>"', 'Descrição & "aspas"', [
    section('hero', [item('title', 'Olá'), item('subtitle', 'Sub'), image('photo', '/media/foto.webp')]),
  ]),
  areas: page('areas', 'Áreas', 'Descrição das áreas', [
    section('areasPage', [item('title', 'Áreas de Intervenção')]),
    section('areaPages', [
      item('0', '', 'group', [item('slug', 'trauma'), item('title', 'Trauma'), item('summary', 'Resumo'), item('whatIs', 'O que é')]),
    ], 'list'),
  ]),
  blog: page('blog', 'Blog', 'Descrição do blog', [section('blog', [item('title', 'Blog')])]),
  privacy: page('privacy', 'Política de Privacidade | Mariline', 'Descrição da privacidade', [
    section('privacy', [
      item('title', 'Política de Privacidade'), item('updated', 'Última atualização: 11 de novembro de 2026'),
      item('intro', 'Introdução da política'),
      item('body', '<h2>1. Responsável</h2><p>Mariline Bôto</p><script>x</script>', 'richtext'),
    ]),
  ]),
  terms: page('terms', 'Termos e Condições | Mariline', 'Descrição dos termos', [
    section('terms', [
      item('title', 'Termos e Condições'), item('updated', 'Última atualização: 11 de novembro de 2026'),
      item('intro', 'Introdução dos termos'), item('body', '<h2>1. Âmbito</h2><p>Texto</p>', 'richtext'),
    ]),
  ]),
};

const content = buildContent({ i18n: false, defaultLang: 'pt', locales: ['pt'] }, pages);
const req = { protocol: 'https', get: (name: string) => (name === 'host' ? 'exemplo.pt' : undefined) } as never;
const template = '<!doctype html><html lang="pt"><head><title>x</title></head><body><div id="root"></div></body></html>';
const seo = createSeo({ siteUrl: 'https://exemplo.pt/', loader: async () => content });

const post: PostCard = {
  slug: 'ansiedade', title: 'Ansiedade no trabalho', excerpt: 'Resumo do artigo', publishedAt: '2026-11-12',
  cover: { id: 'c', url: '/media/capa.webp', alt: 'Capa' }, updatedAt: '2026-11-20T09:00:00',
};
const lookups: Record<string, PublicPostLookup> = {
  ansiedade: {
    post: { ...post, body: '<h2>Sinais</h2><p>Texto <script>alert(1)</script></p>', seoTitle: 'Ansiedade: sinais | Mariline', seoDescription: 'Descrição SEO' },
    redirectSlug: null,
  },
  velho: { post: null, redirectSlug: 'ansiedade' },
};
const blogContent = buildContent({ i18n: false, defaultLang: 'pt', locales: ['pt'] }, pages, [post]);
const blogSeo = createSeo({
  siteUrl: 'https://exemplo.pt',
  loader: async () => blogContent,
  postLoader: async (slug) => lookups[slug] ?? { post: null, redirectSlug: null },
});

describe('rotas', () => {
  it('classifica públicas, admin e desconhecidas', () => {
    const routes = publicRoutes({ indexBlog: false });
    expect(classify('/', routes).kind).toBe('public');
    expect(classify('/admin/login', routes).kind).toBe('admin');
    expect(classify('/nada', routes).kind).toBe('unknown');
  });

  it('classifica as páginas legais como públicas e indexáveis', () => {
    const routes = publicRoutes({ indexBlog: false });
    expect(classify('/privacidade', routes).route?.slug).toBe('privacy');
    expect(classify('/termos', routes).route?.indexable).toBe(true);
  });

  it('só devolve redirecionamento quando há barra final', () => {
    expect(canonicalPath('/areas/')).toBe('/areas');
    expect(canonicalPath('/areas')).toBeNull();
    expect(canonicalPath('/')).toBeNull();
  });
});

describe('canonicalRedirect', () => {
  const site = 'https://exemplo.pt';
  it('junta barra final, www e http num único 301', () => {
    expect(canonicalRedirect('/areas/', '/areas/?utm=1', 'www.exemplo.pt', 'http', site, true)).toBe('https://exemplo.pt/areas?utm=1');
  });
  it('não redireciona pedidos já canónicos nem em localhost/desenvolvimento', () => {
    expect(canonicalRedirect('/areas', '/areas', 'exemplo.pt', 'https', site, true)).toBeNull();
    expect(canonicalRedirect('/areas', '/areas', 'localhost', 'http', site, true)).toBeNull();
    expect(canonicalRedirect('/areas', '/areas', 'www.exemplo.pt', 'http', site, false)).toBeNull();
    expect(canonicalRedirect('/areas', '/areas', 'www.exemplo.pt', 'http', undefined, true)).toBeNull();
  });
});

describe('robots.txt e sitemap.xml', () => {
  it('bloqueia a gestão e aponta para o sitemap', () => {
    const robots = seo.robots(req);
    expect(robots).toContain('Disallow: /admin/');
    expect(robots).toContain('Sitemap: https://exemplo.pt/sitemap.xml');
  });

  it('inclui as páginas legais no sitemap', async () => {
    const xml = await seo.sitemap(req);
    expect(xml).toContain('<loc>https://exemplo.pt/privacidade</loc>');
    expect(xml).toContain('<loc>https://exemplo.pt/termos</loc>');
  });

  it('exclui o blog enquanto não houver artigos publicados', async () => {
    expect(await seo.sitemap(req)).not.toContain('/blog');
  });

  it('com artigos inclui o blog e cada artigo com lastmod', async () => {
    const xml = await blogSeo.sitemap(req);
    expect(xml).toContain('<loc>https://exemplo.pt/blog</loc>');
    expect(xml).toContain('<url><loc>https://exemplo.pt/blog/ansiedade</loc><lastmod>2026-11-20</lastmod></url>');
  });
});

describe('render', () => {
  it('home: metadados, canonical, Open Graph e JSON-LD válido', async () => {
    const { html, status } = await seo.render(template, req, '/');
    expect(status).toBe(200);
    expect(html).toContain('<html lang="pt-PT"');
    expect(html).toContain('<link rel="canonical" href="https://exemplo.pt/">');
    expect(html).toContain('property="og:image" content="https://exemplo.pt/media/foto.webp"');
    expect(html).toContain('content="index, follow, max-image-preview:large"');
    expect(html).toContain('name="seo-indexable" content="/,/areas,/privacidade,/termos"');
    const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '';
    const graph = (JSON.parse(json) as { '@graph': Array<{ '@type': string }> })['@graph'];
    expect(graph.map((n) => n['@type'])).toEqual(['ProfessionalService', 'Person', 'WebSite', 'WebPage']);
  });

  it('escapa HTML do CMS no título, na descrição e no JSON-LD', async () => {
    const { html } = await seo.render(template, req, '/');
    expect(html).toContain('<title>Título &lt;/script&gt;&lt;b&gt;&quot;</title>');
    expect(html).toContain('content="Descrição &amp; &quot;aspas&quot;"');
    expect(html.match(/<\/script>/g)).toHaveLength(1);
  });

  it('só usa dados reais: ignora ligações sociais "#" e normaliza o telefone', async () => {
    const { html } = await seo.render(template, req, '/');
    expect(html).toContain('"sameAs":["https://linkedin.com/in/x"]');
    expect(html).toContain('"telephone":"+351912345678"');
    expect(html).not.toContain('"url":"#"');
  });

  it('áreas: breadcrumb e um Service por área', async () => {
    const { html } = await seo.render(template, req, '/areas');
    expect(html).toContain('"@type":"BreadcrumbList"');
    expect(html).toContain('"@type":"Service"');
    expect(html).toContain('<link rel="canonical" href="https://exemplo.pt/areas">');
  });

  it('privacidade: metadados, breadcrumb com o título da página e noscript sem HTML perigoso', async () => {
    const { html, status } = await seo.render(template, req, '/privacidade');
    expect(status).toBe(200);
    expect(html).toContain('<title>Política de Privacidade | Mariline</title>');
    expect(html).toContain('<link rel="canonical" href="https://exemplo.pt/privacidade">');
    expect(html).toContain('content="index, follow, max-image-preview:large"');
    expect(html).toContain('"name":"Política de Privacidade"');
    expect(html).toMatch(/<noscript><main>[\s\S]*<h1>Política de Privacidade<\/h1>/);
    expect(html).toContain('Mariline Bôto');
    expect(html).not.toContain('<script>x</script>');
  });

  it('termos: canonical e noscript com o título', async () => {
    const { html } = await seo.render(template, req, '/termos');
    expect(html).toContain('<link rel="canonical" href="https://exemplo.pt/termos">');
    expect(html).toMatch(/<noscript><main>[\s\S]*<h1>Termos e Condições<\/h1>/);
  });

  it('blog sem artigos fica noindex', async () => {
    const { html, status } = await seo.render(template, req, '/blog');
    expect(status).toBe(200);
    expect(html).toContain('content="noindex, follow"');
  });

  it('blog com artigos é indexável e o noscript lista-os', async () => {
    const { html } = await blogSeo.render(template, req, '/blog');
    expect(html).toContain('content="index, follow, max-image-preview:large"');
    expect(html).toContain('<a href="https://exemplo.pt/blog/ansiedade">Ansiedade no trabalho</a>');
  });

  it('artigo publicado: título SEO, og:type article, capa e BlogPosting', async () => {
    const { html, status } = await blogSeo.render(template, req, '/blog/ansiedade');
    expect(status).toBe(200);
    expect(html).toContain('<title>Ansiedade: sinais | Mariline</title>');
    expect(html).toContain('<meta property="og:type" content="article">');
    expect(html).toContain('<meta property="og:image" content="https://exemplo.pt/media/capa.webp">');
    expect(html).toContain('<link rel="canonical" href="https://exemplo.pt/blog/ansiedade">');
    const json = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '{}');
    const article = json['@graph'].find((n: { '@type': string }) => n['@type'] === 'BlogPosting');
    expect(article).toMatchObject({ headline: 'Ansiedade no trabalho', datePublished: '2026-11-12', dateModified: '2026-11-20' });
    const crumbs = json['@graph'].find((n: { '@type': string }) => n['@type'] === 'BreadcrumbList');
    expect(crumbs.itemListElement).toHaveLength(3);
  });

  it('artigo: noscript com o texto e sem HTML perigoso', async () => {
    const { html } = await blogSeo.render(template, req, '/blog/ansiedade');
    expect(html).toMatch(/<noscript><main>[\s\S]*<h1>Ansiedade no trabalho<\/h1>/);
    expect(html).toContain('Sinais');
    expect(html).not.toContain('<script>alert(1)');
  });

  it('endereço antigo de artigo devolve redirecionamento', async () => {
    const result = await blogSeo.render(template, req, '/blog/velho');
    expect(result.redirect).toBe('/blog/ansiedade');
  });

  it('artigo inexistente ou rascunho devolve 404 noindex', async () => {
    const { status, robots } = await blogSeo.render(template, req, '/blog/nao-existe');
    expect(status).toBe(404);
    expect(robots).toBe('noindex, follow');
  });

  it('endereço limpo de secção: página inicial com canonical para /', async () => {
    const { html, status } = await seo.render(template, req, '/sobre-mim');
    expect(status).toBe(200);
    expect(html).toContain('<link rel="canonical" href="https://exemplo.pt/">');
    expect(html).toContain('content="index, follow, max-image-preview:large"');
    expect(await seo.sitemap(req)).not.toContain('sobre-mim');
  });

  it('endereço de área: canonical para /areas; área inexistente dá 404', async () => {
    const trauma = await seo.render(template, req, '/areas/trauma');
    expect(trauma.status).toBe(200);
    expect(trauma.html).toContain('<link rel="canonical" href="https://exemplo.pt/areas">');
    expect((await seo.render(template, req, '/areas/nao-existe')).status).toBe(404);
  });

  it('o url de cada serviço no JSON-LD não usa #', async () => {
    const { html } = await seo.render(template, req, '/areas');
    const json = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '{}');
    const service = json['@graph'].find((n: { '@type': string }) => n['@type'] === 'Service');
    expect(service.url).toBe('https://exemplo.pt/areas/trauma');
  });

  it('caminho desconhecido devolve 404 noindex e sem dados estruturados', async () => {
    const { html, status, robots } = await seo.render(template, req, '/nao-existe');
    expect(status).toBe(404);
    expect(robots).toBe('noindex, follow');
    expect(html).not.toContain('application/ld+json');
    expect(html).not.toContain('rel="canonical"');
    expect(html).not.toContain('og:url');
  });

  it('rotas de gestão ficam noindex, nofollow', async () => {
    const { html, robots } = await seo.render(template, req, '/admin/media');
    expect(robots).toBe('noindex, nofollow');
    expect(html).toContain('content="noindex, nofollow"');
  });

  it('noscript com o conteúdo principal só em páginas públicas', async () => {
    const home = await seo.render(template, req, '/');
    expect(home.html).toMatch(/<noscript><main>[\s\S]*<h1>Olá<\/h1>/);
    expect((await seo.render(template, req, '/admin')).html).not.toContain('<noscript>');
  });

  it('sem conteúdo da API serve metadados por omissão em vez de falhar', async () => {
    const offline = createSeo({ siteUrl: 'https://exemplo.pt', loader: async () => null });
    const { html, status } = await offline.render(template, req, '/areas');
    expect(status).toBe(200);
    expect(html).toContain('<title>Mariline Bôto · Psicóloga Clínica</title>');
    expect(html).not.toContain('application/ld+json');
  });
});

describe('createContentLoader', () => {
  const body = (payload: unknown) => ({ ok: true, json: async () => payload }) as Response;
  const respond = (url: string) =>
    url.endsWith('/config') ? { i18n: false, defaultLang: 'pt', locales: ['pt'] }
      : url.endsWith('/posts') ? { items: [] }
      : pages[url.split('/').pop() as PageSlug];

  it('mantém a última cópia boa quando a API falha', async () => {
    let clock = 0;
    let down = false;
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (down ? Promise.reject(new Error('offline')) : body(respond(url)))));
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const load = createContentLoader('http://api', () => clock);
    expect(await load()).not.toBeNull();
    down = true;
    clock = 120_000;
    expect(await load()).not.toBeNull();
    clock = 20 * 60_000;
    expect(await load()).toBeNull();
    vi.unstubAllGlobals();
  });

  it('sem API configurada devolve null', async () => {
    expect(await createContentLoader(undefined)()).toBeNull();
  });
});
