# Blog: artigos geridos no backoffice

Data: 2026-12-01 · Estado: aprovado em conversa (abordagem e ecrãs de gestão); a aguardar revisão deste documento. O aspeto da página pública do artigo fica por aprovar (ver «Por decidir»).

## Intenção

Hoje a página `/blog` está desenhada mas não tem artigos: `BlogTransporter.getPosts()` devolve sempre `[]` e só aparece o estado vazio. Quem gere o site (a Mariline ou quem tiver a permissão de página `blog`) tem de conseguir **escrever, publicar, editar e apagar artigos** sem ajuda técnica. Cada artigo tem uma página própria com o texto completo, e os cartões do blog passam a levar até ela.

## Objetivos

- Página de gestão `/admin/blog` no backoffice, ao lado de Media, Submissões e Definições.
- Criar e editar um artigo num formulário de página inteira, com rascunho/publicado.
- `/blog` mostra os artigos publicados (mais recente primeiro) com os cartões já desenhados, que passam a ser links.
- Página pública `/blog/<slug>` com o artigo completo.
- SEO por artigo (title, description, imagem OG, sitemap).

## Fora de âmbito

Categorias/etiquetas, autor (é sempre a Mariline), comentários, agendar publicação, artigos em inglês, paginação pública, edição em linha dos artigos no site público (a gestão é só em `/admin/blog`).

## Anti-objetivos

- **Mudar o design do site público.** Regra absoluta (memória `feedback_never-change-design`). Em `/blog`, para um visitante, a grelha, os cartões e os estados (loading, erro, vazio) ficam visualmente iguais; a única diferença é os cartões serem clicáveis. A página do artigo é nova e o seu aspeto tem de ser aprovado antes de ser construída.
- Rascunhos visíveis a visitantes ou ao Google.
- Links partidos quando o endereço de um artigo muda.

## Abordagens consideradas

| | Abordagem | Porque não / porque sim |
|---|---|---|
| ✗ | Guardar artigos nas listas genéricas do CMS (`content_items`) | Sem URL por artigo, sem rascunho por item, sem SEO por artigo. Não serve para artigos com página própria. |
| ✗ | Edição no próprio site (botão «+ Novo artigo» em `/blog`, lápis nos cartões) | Coerente com o resto do CMS, mas menos prática para gerir muitos artigos e rascunhos. Recomendada por mim, **não escolhida**. |
| ✓ | **Tabela própria na API + página de gestão `/admin/blog`** | Escolhida pelo utilizador: mais prática para gerir artigos, filtrar rascunhos e escrever textos longos. |

## Decisões tomadas com o utilizador

- Opção B (artigos completos com página própria), não só cartões.
- Gestão em `/admin/blog` (abordagem acima).
- Campos e comportamento (ver abaixo), confirmados sem alterações.
- Formulário numa só coluna, pela ordem do site: capa, título, data + endereço, resumo, texto; SEO num bloco recolhido «Google e redes sociais (opcional)». Botões «Guardar rascunho» e «Publicar» sempre visíveis no topo.
- Lista com miniatura, título, endereço, data, estado e ações (ver abaixo). Esboços em `.superpowers/brainstorm/*/content/admin-blog.html`.

## Modelo do artigo

| Campo | Regra |
|---|---|
| `title` | Obrigatório, até 200 caracteres, texto simples. |
| `slug` | Único. Gerado a partir do título (minúsculas, sem acentos, hífenes), editável. Só `[a-z0-9-]`, até 120 caracteres. |
| `published_at` | Data (sem hora) mostrada no cartão e no artigo. Ao publicar sem data, fica a de hoje. Rascunhos podem não ter data. |
| `excerpt` | Obrigatório para publicar, até 300 caracteres, texto simples. É o texto do cartão. |
| `cover_image_id` | Opcional, FK para `media` (`ON DELETE RESTRICT`, como os outros usos de media). |
| `body` | HTML do Tiptap, sanitizado na API (perfil próprio, abaixo). Obrigatório para publicar. |
| `seo_title`, `seo_description` | Opcionais. Vazios → usa `title` e `excerpt`. |
| `status` | `draft` \| `published`. |
| `created_at`, `updated_at`, `version` | Como nos outros modelos (ULID, `TimestampMixin`, bloqueio otimista por `version`). |

Só PT: colunas simples, sem tabela de traduções (decisão minha; artigos em inglês estão fora de âmbito).

Redirecionamentos: tabela `post_slug_redirects (old_slug único → post_id)`. Quando o slug de um artigo **que já foi publicado** muda, o slug antigo fica registado. Se um artigo novo vier a usar um slug antigo, o redirecionamento desse slug é apagado.

## Comportamento

**`/admin/blog` (lista)**
- Botão «+ Novo artigo», pesquisa por título, filtro de estado (Todos/Publicados/Rascunhos).
- Ordem: rascunhos sem data primeiro, depois por `published_at` descendente e, em empate, `updated_at`.
- Cada linha: miniatura da capa, título, `/blog/<slug>`, data (ou «sem data»), etiqueta Publicado/Rascunho. Ações: Editar · Ver no site ↗ (publicado) ou Pré-visualizar ↗ (rascunho) · Publicar/Despublicar · Apagar (com `ConfirmDialog`).
- Sem paginação (decisão minha; a cliente terá poucos artigos). Se passar das dezenas, acrescenta-se.

**`/admin/blog/novo` e `/admin/blog/<id>` (formulário)**
- Uma coluna: capa (escolher da biblioteca com o `MediaPicker` existente ou carregar), título, data + endereço lado a lado, resumo, texto (Tiptap), bloco recolhido de SEO.
- O endereço acompanha o título enquanto o utilizador não o editar à mão; depois de publicado, deixa de acompanhar.
- «Guardar rascunho» guarda sem mudar o estado (num artigo publicado chama-se «Guardar» e mantém publicado). «Publicar» valida os obrigatórios e publica. Num artigo publicado, o botão secundário é «Despublicar».
- Aviso ao sair com alterações por guardar (`useBlocker` do react-router, que já usa `createBrowserRouter`, mais `beforeunload`). Proposta minha, mostrada ao utilizador sem objeções.
- Conflito de versão (outra pessoa gravou entretanto): mensagem clara e opção de recarregar, como no resto do CMS.

**Editor de texto**
- Tiptap com o que o `RichEditor` já tem (negrito, itálico, H2, H3, listas, links) **mais imagens dentro do texto**, escolhidas da biblioteca de media. Precisa de `@tiptap/extension-image` (dependência nova).
- Imagens no texto guardam-se **pelo id da media, não pelo URL**: `<img data-media-id="…" alt="…">`. Motivo: `MediaService.replace` muda o URL de propósito e apaga os ficheiros antigos, e `MediaService.delete` só conhece referências por FK, por isso com URLs um artigo ficaria com imagens partidas sem aviso. Decisão minha (anti-objetivo «links partidos»; a utilizadora não é técnica).
  - Tabela `post_media (post_id, media_id)` reescrita a cada gravação a partir dos `data-media-id` do corpo. `MediaRepository.references()` passa a contá-la, para que apagar uma imagem usada num artigo seja bloqueado com mensagem clara (como já acontece com as outras referências).
  - Na leitura (endpoints públicos, endpoint de admin para o editor e `noscript` do `server/seo`), cada `data-media-id` é resolvido para `src` (+ `srcset`/`width`/`height` das variantes). Um id que já não exista faz a imagem ser omitida.
- Sanitizer da API: novo perfil `sanitize_post_body` = `RICHTEXT_TAGS` + `img` (atributos `data-media-id` e `alt` apenas; `src` vindo do cliente é descartado). Um `data-media-id` que não exista na tabela `media` é rejeitado (422). Limite de tamanho próprio (os 20 000 caracteres de `MAX_VALUE_LENGTH` são curtos para um artigo); proponho 100 000.

**Site público**
- `GET /api/posts` devolve só os publicados, mais recente primeiro: `slug`, `title`, `excerpt`, `publishedAt`, capa (URL + variantes). `Blog.tsx` deixa de usar o mock.
- O markup do cartão mantém-se exatamente como está (data, título, resumo). **A capa não aparece no cartão**: só na página do artigo, na miniatura do admin e no OG. Como os cartões nunca foram mostrados com dados, os screenshots antes/depois só cobrem o estado vazio. Para os cartões, a garantia é não tocar nas classes nem na estrutura de `Blog.tsx` além do link.
- Os cartões passam a ser links para `/blog/<slug>`, **sem mudança visual**: o `<Link>` envolve o conteúdo do `FadeIn` sem cor de link, sublinhado nem hover novos. Verificar com screenshots antes/depois (desktop e mobile).
- Data no cartão: formato `pt-PT` por extenso («12 de novembro de 2026»), em maiúsculas pelo CSS existente. Decisão minha; hoje o campo mostra a string tal como vem.
- `GET /api/posts/{slug}`: artigo publicado → 200; slug antigo → resposta que indica o slug atual (o Express devolve 301 e o SPA navega com `replace`); rascunho ou inexistente → 404.
- Pré-visualização: quem tem sessão e acesso ao blog abre um rascunho pelo endpoint de admin e vê-o na página do artigo com uma faixa «Pré-visualização — rascunho». Para quem não tem sessão, 404.

**Permissões (API e frontend)**
- Ver, criar, editar, publicar, despublicar e apagar artigos: página `blog` + capacidade `text` (`ensure_can(user, "text", "blog")`). Carregar uma imagem nova continua a exigir `images` (o endpoint de media já o garante); escolher uma existente não. Decisão minha, seguindo o modelo atual.
- `RequireAuth` ganha a opção de exigir uma página (`page="blog"`), e o `AdminShell` mostra «Blog» no menu só a quem a tem.
- Todas as escritas ficam no `audit` (`entity="post"`), como o resto do conteúdo.

**SEO (`server/seo`)**
- `/blog` deixa de depender de `SEO_INDEX_BLOG`: é indexável quando há pelo menos um artigo publicado. `SEO_INDEX_BLOG` deixa de ser usado (retirar dos docs e do `.env.example`).
- Rotas `/blog/<slug>`: o loader busca o artigo na API. Publicado → title (`seo_title` ou `title`), description (`seo_description` ou `excerpt`), canonical, OG com a capa (ou a imagem OG da página `blog`), JSON-LD `BlogPosting` + `BreadcrumbList`, `<noscript>` com título e corpo. Inexistente/rascunho → 404 com `noindex`.
- `sitemap.xml` inclui `/blog` e cada artigo publicado (`lastmod` = `updated_at`), o que o torna assíncrono.
- `noscript` de `/blog` passa a listar os artigos publicados (título + link).

## Restrições

- Stack existente: FastAPI + SQLAlchemy + Alembic + SQLite em `../marysite-api`; React + react-router 7 + TanStack Query + Tiptap 3 + Tailwind (tokens de `theme.css`) no `marysite`. Seguir `.agents` (ULID, RFC 9457, Bearer + refresh cookie).
- Migração Alembic nova (`0007_posts`) para `posts` e `post_slug_redirects`. Testada em `test_migrations.py`.
- O backoffice pode ter UI nova, mas usa os tokens e as classes de componente de `theme.css` (nada de hex ou valores arbitrários).
- Testes: pytest (API), vitest (frontend e `server/seo`), lint estrito e build a passar. Screenshots antes/depois de `/blog` (desktop e mobile, sem sessão) sem diferenças visuais.
- Os commits são feitos pelo utilizador.

## Por decidir (antes da fase da página do artigo)

- **Aspeto da página pública `/blog/<slug>`.** Há dois esboços em `.superpowers/brainstorm/*/content/artigo-layout.html`: A, igual às páginas legais (fundo `bg-muted`, cabeçalho centrado, texto num cartão branco), e B, estilo revista (fundo branco, capa larga, coluna estreita sem cartão). Também está por decidir o bloco final «Quer falar sobre isto?» com o botão de marcação. O utilizador adiou esta escolha. O plano deve deixar a página do artigo para o fim e pedir a decisão antes de a construir.

## Deixado a quem constrói

- Nomes exatos dos endpoints de admin (proposta: `GET/POST /api/admin/posts`, `GET/PATCH/DELETE /api/admin/posts/{id}`, `POST .../{id}/publish` e `.../{id}/unpublish`), formato das respostas e camadas (router → service → repository, como `submissions`).
- Como o SPA recebe o redirecionamento de slug antigo (campo na resposta ou 301 da API) e a estrutura de cache do TanStack Query.
- Textos da interface de admin (em `adminMessages.ts`), mensagens de validação e estados vazios da lista.
- Se `RichEditor` é estendido com um modo `post` ou se o formulário usa um editor próprio que reaproveita a barra de ferramentas.
