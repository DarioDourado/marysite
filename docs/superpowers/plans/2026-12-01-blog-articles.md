# Blog: artigos geridos no backoffice — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Artigos de blog com tabela própria na API, gestão em `/admin/blog`, listagem real em `/blog`, página `/blog/<slug>` e SEO por artigo.

**Architecture:** API FastAPI (`../marysite-api`): modelos `Post`, `PostSlugRedirect`, `PostMedia` + migração `0007`; `PostService` com routers admin (`/api/v1/admin/posts`) e público (`/api/v1/public/posts`). Frontend (`marysite`): tipos zod + transporter + hooks TanStack Query; páginas `AdminBlog` (lista) e `AdminPostEditor` (formulário); `Blog.tsx` passa a ler da API. Servidor de SEO (`server/seo`) passa a conhecer artigos (meta, JSON-LD, noscript, sitemap, 301).

**Tech Stack:** FastAPI, SQLAlchemy 2 async, Alembic, SQLite, nh3, pytest · React 19, react-router 7 (`createBrowserRouter`), TanStack Query 5, Tiptap 3, zod, Tailwind 4, vitest · Express (`server.ts`).

**Spec:** `docs/superpowers/specs/2026-12-01-blog-articles-design.md`

## Global Constraints

- **Nunca mudar o design do site público.** Em `/blog`, o markup e as classes dos cartões e dos estados ficam iguais; o cartão só ganha um `<Link>` sem estilo visível. A página pública do artigo (Task 12) só se constrói depois de o utilizador escolher o aspeto.
- **Sem commits:** o utilizador faz os commits. Cada task termina com «deixar o diff pronto», não com `git commit`.
- API: seguir `.agents` (ULID via `IdMixin`, erros `ApiError` → RFC 9457, schemas `CamelInput`/`CamelOutput`, `extra="forbid"`), camadas router → service → repository como em `submissions`.
- Todas as escritas de artigos ficam no audit (`AuditRepository.log(user.id, "post", post.id, action, before, after)`).
- Permissão em todos os endpoints de admin de artigos: `ensure_can(user, "text", "blog")`.
- Backoffice só com tokens e classes de `src/theme.css` (sem hex, `rounded-2xl`, valores arbitrários `[...]`). Textos de UI em `src/lib/adminMessages.ts` (só PT).
- Limites: `title` ≤ 200, `slug` ≤ 120 e `^[a-z0-9]+(?:-[a-z0-9]+)*$`, `excerpt` ≤ 300, `seo_title` ≤ 255, `seo_description` ≤ 500, `body` ≤ 100 000 caracteres.
- «Hoje» = data em `Europe/Lisbon`.
- Comandos: API `cd ../marysite-api && .venv/bin/pytest -q`; frontend `npm run lint && npm test && npm run build` (em `marysite`).

## Review Focus

1. **Slug com acentos/símbolos** («Luto: o que ninguém nos diz?») → `luto-o-que-ninguem-nos-diz`; título só com símbolos → `artigo`; colisão com outro artigo → 409 `SLUG_TAKEN` (Task 2 e Task 3).
2. **Imagem do texto trocada ou apagada na biblioteca** → artigo continua a mostrar a imagem nova; apagar fica bloqueado com `MEDIA_IN_USE` (Task 4).
3. **HTML malicioso no corpo** (`<img src=x onerror>`, `<script>`, `src` externo) → só sobra `<img data-media-id alt>` válido; `data-media-id` inexistente → 422 (Task 2 e Task 3).
4. **Duas pessoas a editar o mesmo artigo** → a segunda gravação recebe 409 `STALE_VERSION` e a UI mostra `admin.error.stale` (Task 3 e Task 9).
5. **Mudar o endereço de um artigo publicado duas vezes** (A→B→C) → `/blog/A` e `/blog/B` fazem 301 para `/blog/C` (Task 4 e Task 11).

---

### Task 1: Modelos e migração `0007_posts`

**Files:**
- Create: `../marysite-api/app/models/post.py`
- Create: `../marysite-api/alembic/versions/0007_posts.py`
- Modify: `../marysite-api/app/models/__init__.py`
- Test: `../marysite-api/tests/test_migrations.py`

**Interfaces:**
- Produces:
  - `Post(Base, IdMixin, TimestampMixin)`, `__tablename__ = "posts"`: `title: str(200)`, `slug: str(120) unique index`, `status: str(20) default "draft" index` (`POST_STATUSES = ("draft", "published")`), `published_at: date | None index`, `first_published_at: datetime | None`, `excerpt: Text default ""`, `body: Text default ""`, `cover_image_id: FK media.id ON DELETE RESTRICT, nullable, index`, `seo_title: str(255) default ""`, `seo_description: Text default ""`, `version: int` com `__mapper_args__ = {"version_id_col": version}`; relação `cover: Media | None` (`lazy="selectin"`).
  - `PostSlugRedirect(Base)`, `post_slug_redirects`: `old_slug: str(120) PK`, `post_id: FK posts.id ON DELETE CASCADE index`, `created_at`.
  - `PostMedia(Base)`, `post_media`: PK composta `(post_id FK posts.id CASCADE, media_id FK media.id RESTRICT)`.

- [ ] **Step 1: Teste falha**: acrescentar `"posts", "post_slug_redirects", "post_media"` a `EXPECTED_TABLES` em `test_migrations.py`.
- [ ] **Step 2:** `.venv/bin/pytest tests/test_migrations.py -q` → FAIL (tabelas em falta).
- [ ] **Step 3:** criar os modelos, exportá-los em `app/models/__init__.py` e gerar `0007` com `alembic revision --autogenerate -m posts --rev-id 0007` (down_revision `0006`). Rever o ficheiro gerado (`batch_alter_table` nos índices, como em `0003`).
- [ ] **Step 4:** `.venv/bin/pytest tests/test_migrations.py -q` → PASS, incluindo `test_models_and_migrations_have_no_drift` e `test_downgrade_base_removes_everything`.
- [ ] **Step 5:** diff pronto (sem commit).

### Task 2: Slug e sanitização do corpo

**Files:**
- Create: `../marysite-api/app/core/slug.py`
- Modify: `../marysite-api/app/core/sanitize.py`
- Test: `../marysite-api/tests/test_post_text.py`

**Interfaces:**
- Produces:
  - `slugify(title: str) -> str`: NFKD sem acentos, minúsculas, não alfanuméricos → `-`, sem hífenes repetidos ou nas pontas, corte em 120 sem hífen final; vazio → `"artigo"`.
  - `SLUG_PATTERN = r"^[a-z0-9]+(?:-[a-z0-9]+)*$"`.
  - `POST_BODY_MAX = 100_000`; `sanitize_post_body(value: str) -> str` com tags `RICHTEXT_TAGS | {"img"}`, atributos `RICHTEXT_ATTRIBUTES | {"img": {"data-media-id", "alt"}}`.
  - `media_ids_in(html: str) -> list[str]`: ids únicos, pela ordem, dos `data-media-id` (regex sobre o HTML já sanitizado).

- [ ] **Step 1: Testes falham:**

```python
def test_slugify_strips_accents_and_symbols():
    assert slugify("Luto: o que ninguém nos diz?") == "luto-o-que-ninguem-nos-diz"
    assert slugify("  Ansiedade   & Trabalho!! ") == "ansiedade-trabalho"
    assert slugify("?!") == "artigo"
    assert len(slugify("a" * 300)) == 120

def test_post_body_keeps_media_images_only():
    html = '<p>x</p><img src="https://evil/x.png" data-media-id="01ABC" alt="Foto" onerror="alert(1)"><script>1</script>'
    assert sanitize_post_body(html) == '<p>x</p><img data-media-id="01ABC" alt="Foto">'

def test_media_ids_in_body():
    assert media_ids_in('<img data-media-id="A" alt=""><img data-media-id="B" alt=""><img data-media-id="A" alt="">') == ["A", "B"]
```

- [ ] **Step 2:** `.venv/bin/pytest tests/test_post_text.py -q` → FAIL (import).
- [ ] **Step 3:** implementar em `slug.py` e `sanitize.py`.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** diff pronto.

### Task 3: CRUD de admin dos artigos

**Files:**
- Create: `../marysite-api/app/schemas/post.py`, `app/repositories/post_repository.py`, `app/services/post_service.py`, `app/routers/admin_posts.py`
- Modify: `app/dependencies/services.py` (`get_post_service`), `app/main.py` (`include_router(admin_posts.router, prefix=f"{API_V1}/admin/posts", tags=["Admin posts"])`)
- Test: `../marysite-api/tests/test_posts_admin.py`, `tests/factories.py` (`add_post(db, **fields) -> Post`)

**Interfaces:**
- Consumes: `slugify`, `SLUG_PATTERN`, `sanitize_post_body`, `media_ids_in`, `POST_BODY_MAX` (Task 2); modelos (Task 1); `image_ref` de `tree_service`.
- Produces (schemas, camelCase):
  - `PostWrite(CamelInput)`: `title: str (1..200)`, `slug: str | None (pattern, ≤120)`, `published_at: date | None`, `excerpt: str (≤300) = ""`, `cover_image_id: str | None`, `body: str (≤100 000) = ""`, `seo_title: str (≤255) = ""`, `seo_description: str (≤500) = ""`, `version: int | None` (obrigatório no PATCH, ignorado no POST).
  - `PostAdminOut(CamelOutput)`: `id, title, slug, status, published_at, excerpt, cover: ImageRef | None, body, seo_title, seo_description, version, created_at, updated_at`. O `body` sai **resolvido para o editor**: cada `<img data-media-id>` ganha `src` (URL atual) mantendo `data-media-id`.
  - `PostListItem(CamelOutput)`: `id, title, slug, status, published_at, cover, updated_at`. `PostList(CamelOutput)`: `items: list[PostListItem]`.
  - Endpoints: `GET ""?status=draft|published&q=` → `PostList`; `POST ""` → 201 `PostAdminOut`; `GET /{id}`; `GET /by-slug/{slug}`; `PATCH /{id}`; `DELETE /{id}` → 204. Publicar/despublicar ficam na Task 4.
  - `PostService.resolve_body(html: str, media: dict[str, Media], keep_ids: bool) -> str` (usado também na Task 5): substitui cada `<img data-media-id="X" alt="…">` por `<img src="/media/…" srcset="…" width height alt …>`; com `keep_ids=True` mantém `data-media-id`; id ausente em `media` → remove a tag.
- Regras:
  - Escrita: título/excerpt/SEO com `sanitize_text`; corpo com `sanitize_post_body`. Qualquer id de `media_ids_in` ou `cover_image_id` que não exista → 422 `VALIDATION_ERROR` com `errors=[{"field": "body"|"coverImageId", ...}]`. `post_media` reescrita a cada gravação.
  - Slug: `slug or slugify(title)`; se já pertencer a outro artigo → 409 `SLUG_TAKEN`. Se existir em `post_slug_redirects` de outro artigo, apagar esse redirecionamento.
  - PATCH com `version` diferente da guardada (ou `StaleDataError`) → 409 `STALE_VERSION`, como em `content_service.patch_item`.
  - Ordem da lista: `published_at IS NULL` primeiro, depois `published_at DESC`, depois `updated_at DESC`. `q` filtra `title` com `ilike` escapado (reaproveitar `_escape_like`).

- [ ] **Step 1: Testes falham** em `test_posts_admin.py` (fixture `editor = create_user(db, capabilities=("text",), pages=("blog",))`):
  - `test_create_generates_slug_and_starts_as_draft`: POST `{"title": "Luto: o que ninguém nos diz?"}` → 201, `slug == "luto-o-que-ninguem-nos-diz"`, `status == "draft"`, `version == 1`.
  - `test_requires_text_capability_and_blog_page`: utilizador com `pages=("home",)` → 403 em GET lista e POST; sem token → 401.
  - `test_slug_taken_is_409`: dois POST com o mesmo título → segundo 409 `code == "SLUG_TAKEN"`.
  - `test_body_is_sanitized_and_unknown_media_rejected`: corpo com `<script>` → guardado sem script; `data-media-id="NOPE"` → 422.
  - `test_admin_body_is_resolved_with_src_and_id`: media `a.webp` no corpo → GET devolve `<img data-media-id="{id}" src="/media/a.webp"` (pode ter mais atributos).
  - `test_stale_version_is_409`: PATCH com `version: 1` duas vezes → segundo 409 `STALE_VERSION`.
  - `test_list_order_filter_and_search`: rascunho sem data, publicado 2026-11-03 e publicado 2026-11-12 → ordem `[rascunho, 12, 03]`; `?status=published` → 2; `?q=luto` → só o do título.
  - `test_delete_writes_audit`: DELETE → 204 e existe `ContentAuditLog(entity_type="post", action="delete")`.
- [ ] **Step 2:** `.venv/bin/pytest tests/test_posts_admin.py -q` → FAIL.
- [ ] **Step 3:** implementar schemas, repository (`get`, `get_by_slug`, `list(status, q)`, `slug_owner(slug)`, `redirect_for(slug)`, `replace_media(post_id, ids)`), service e router.
- [ ] **Step 4:** → PASS; `.venv/bin/pytest -q` completo → PASS.
- [ ] **Step 5:** diff pronto.

### Task 4: Publicar, redirecionamentos e referências de media

**Files:**
- Modify: `app/services/post_service.py`, `app/routers/admin_posts.py`, `app/repositories/media_repository.py`
- Test: `tests/test_posts_admin.py`, `tests/test_media.py`

**Interfaces:**
- Produces: `POST /{id}/publish` → `PostAdminOut`; `POST /{id}/unpublish` → `PostAdminOut`. Ambos recebem `{"version": int}` (`PostVersion(CamelInput)`).
- Regras:
  - Publicar exige `title`, `excerpt` e `body` não vazios (corpo sem texto e sem imagens conta como vazio); em falta → 422 `POST_INCOMPLETE` com `errors=[{"field": "excerpt"}, ...]`. `published_at` vazio → hoje em Europe/Lisbon. `first_published_at` fica preenchido na primeira publicação.
  - Mudança de `slug` num artigo com `first_published_at` → insere `PostSlugRedirect(old_slug, post_id)`; os redirecionamentos já existentes desse artigo continuam a apontar para ele (A→B→C: A e B resolvem para C).
  - `MediaRepository.references()` passa a incluir `{"page": "blog", "section": "post", "item": <slug>}` por cada artigo que use a media como capa ou em `post_media`.

- [ ] **Step 1: Testes falham:**
  - `test_publish_requires_excerpt_and_body`: publicar só com título → 422 `POST_INCOMPLETE`, `errors` contém `excerpt` e `body`.
  - `test_publish_sets_today_in_lisbon`: congelar a data (`freezegun` não existe; injetar `today: Callable[[], date]` no `PostService`, por omissão `lambda: datetime.now(ZoneInfo("Europe/Lisbon")).date()`) → `publishedAt == today`.
  - `test_unpublish_returns_to_draft`.
  - `test_slug_change_after_publish_creates_chain_redirects`: publicar `a`, mudar para `b`, depois para `c` → redirects `a→post`, `b→post`.
  - `test_slug_change_on_never_published_draft_creates_no_redirect`.
  - Em `test_media.py`: `test_delete_media_used_in_post_body_is_blocked` e `..._as_cover_is_blocked` → 409 `MEDIA_IN_USE`.
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3:** implementar.
- [ ] **Step 4:** `.venv/bin/pytest -q` → PASS.
- [ ] **Step 5:** diff pronto.

### Task 5: Endpoints públicos

**Files:**
- Modify: `app/routers/public.py`, `app/services/post_service.py`, `app/schemas/post.py`
- Test: `tests/test_posts_public.py`

**Interfaces:**
- Produces:
  - `GET /api/v1/public/posts` → `PublicPostList { items: list[PostCard] }`, `PostCard = { slug, title, excerpt, publishedAt, cover: ImageRef | None, updatedAt }`, só publicados, `published_at DESC, updated_at DESC`.
  - `GET /api/v1/public/posts/{slug}` → `PublicPostLookup { post: PublicPost | None, redirectSlug: str | None }`. `PublicPost = PostCard + { body, seoTitle, seoDescription }` com `seoTitle`/`seoDescription` já efetivos (vazio → `title`/`excerpt`) e `body` resolvido **sem** `data-media-id`. Publicado → `post`; slug antigo de artigo publicado → `redirectSlug`; rascunho/inexistente → 404 `NOT_FOUND`.
  - Ambos com `Cache-Control: no-cache`, como `/pages/{slug}`.

- [ ] **Step 1: Testes falham:** `test_list_only_published_newest_first`, `test_draft_is_404`, `test_old_slug_returns_redirect_slug`, `test_redirect_to_unpublished_post_is_404`, `test_seo_falls_back_to_title_and_excerpt`, `test_public_body_has_src_without_media_id`, `test_replaced_media_shows_new_url` (usar `MediaService.replace` com um PNG pequeno gerado por Pillow, ou atualizar `filename` diretamente).
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3:** implementar.
- [ ] **Step 4:** `.venv/bin/pytest -q` → PASS.
- [ ] **Step 5:** diff pronto.

### Task 6: Tipos, transporter e hooks no frontend

**Files:**
- Create: `src/types/posts/posts.types.ts`, `src/types/posts/index.ts`, `src/services/transporters/posts/postsTransporter.ts`, `src/services/transporters/posts/index.ts`, `src/hooks/posts/usePosts.ts`, `src/hooks/posts/index.ts`
- Modify: `src/services/transporters/_queryKeys.ts`, `src/lib/cms/errorKey.ts`, `src/lib/adminMessages.ts`
- Test: `src/types/posts/posts.types.test.ts`, `src/lib/cms/errorKey.test.ts`

**Interfaces:**
- Produces:
  - zod: `postStatusSchema = z.enum(['draft','published'])`; `postListItemSchema`, `postAdminSchema`, `postCardSchema`, `publicPostSchema`, `publicPostLookupSchema` (campos iguais aos da Task 3/5, `cover: imageRefSchema.nullable()`, datas como `z.string()`). `PostWrite` (tipo TS do corpo do POST/PATCH).
  - `postsTransporter`: `list(filters: { status: PostStatus | ''; q: string }) → PostListItem[]`, `get(id)`, `getBySlug(slug)`, `create(input)`, `update(id, input & {version})`, `publish(id, version)`, `unpublish(id, version)`, `remove(id)` (via `authClient.api`), `publicList() → PostCard[]`, `publicGet(slug) → PublicPostLookup` (via `publicApi`).
  - `queryKeys.posts = { all: ['posts'], list: (status, q) => ['posts','list',status,q], detail: (id) => ['posts','detail',id], public: ['posts','public'], publicDetail: (slug) => ['posts','public',slug] }`.
  - Hooks: `useAdminPosts(filters)`, `useAdminPost(id | undefined)`, `usePostMutations()` → `{ create, update, publish, unpublish, remove }` (invalidam `queryKeys.posts.all`, notificam com `notify` do `EditModeContext` como `useSubmissionMutation`), `usePublicPosts()`, `usePublicPost(slug)`.
  - `cmsErrorKey`: 409 `SLUG_TAKEN` → `admin.error.slugTaken`; 422 `POST_INCOMPLETE` → `admin.error.postIncomplete`.
  - `adminMessages.admin.blog`: `title: 'Blog'`, `new: 'Novo artigo'`, `search: 'Pesquisar por título…'`, `status: 'Estado'`, `all: 'Todos'`, `statuses: { draft: 'Rascunho', published: 'Publicado' }`, `noDate: 'sem data'`, `edit: 'Editar'`, `view: 'Ver no site'`, `preview: 'Pré-visualizar'`, `publish: 'Publicar'`, `unpublish: 'Despublicar'`, `saveDraft: 'Guardar rascunho'`, `save: 'Guardar'`, `back: 'Artigos'`, `cover: 'Imagem de capa'`, `chooseCover`, `removeCover`, `fieldTitle: 'Título'`, `date: 'Data'`, `slug: 'Endereço'`, `excerpt: 'Resumo (aparece no cartão)'`, `body: 'Texto'`, `seo: 'Google e redes sociais (opcional)'`, `seoTitle`, `seoDescription`, `seoHint: 'Se ficar vazio, usa o título e o resumo.'`, `empty: 'Ainda não há artigos.'`, `emptyFiltered`, `deleteTitle`, `deleteMessage`, `deleted`, `published`, `unpublished`, `unsaved: 'Tem alterações por guardar. Sair mesmo assim?'`, `previewBanner: 'Pré-visualização — rascunho'`; `admin.toolbar.blog: 'Blog'`; `admin.error.slugTaken: 'Já existe um artigo com este endereço.'`, `admin.error.postIncomplete: 'Para publicar, preencha o título, o resumo e o texto.'`.

- [ ] **Step 1: Testes falham:** `postAdminSchema.parse(fixture)` aceita a resposta da API (camelCase, `cover: null`); `cmsErrorKey` devolve as duas chaves novas.
- [ ] **Step 2:** `npx vitest run src/types/posts src/lib/cms/errorKey.test.ts` → FAIL.
- [ ] **Step 3:** implementar.
- [ ] **Step 4:** → PASS; `npm run lint` → sem erros.
- [ ] **Step 5:** diff pronto.

### Task 7: Acesso e navegação do backoffice

**Files:**
- Modify: `src/components/admin/RequireAuth.tsx`, `src/components/admin/AdminShell.tsx`, `src/components/cms/EditToolbar.tsx`, `src/routes/routes.config.tsx`
- Test: `src/components/admin/RequireAuth.test.tsx`, `src/components/admin/AdminShell.test.tsx`

**Interfaces:**
- Produces:
  - `RequireAuth` ganha `page?: string`: sem `user.pages.includes(page)` (e não superuser) → `Navigate to="/"`.
  - `canManageBlog(user: AuthUser | null): boolean` em `src/lib/auth/permissions.ts` (novo): `user.capabilities.includes('text') && user.pages.includes('blog')`.
  - Link «Blog» para `/admin/blog` no `AdminShell` (depois de Media) e na `EditToolbar`, só com `canManageBlog`.
  - Rotas: `/admin/blog` → `AdminBlog`, `/admin/blog/novo` → `AdminPostEditor`, `/admin/blog/:id` → `AdminPostEditor`, todas em `<RequireAuth capability="text" page="blog">`, `lazy` como as outras.
- [ ] **Step 1: Testes falham:** `RequireAuth` com `page="blog"` redireciona um utilizador com `pages: ['home']` e deixa passar com `['blog']`; `AdminShell` mostra «Blog» só com `canManageBlog`.
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3:** implementar (as páginas podem ser stubs até às Tasks 8 e 9).
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** diff pronto.

### Task 8: Página `/admin/blog` (lista)

**Files:**
- Create: `src/pages/Admin/Blog/AdminBlog.tsx`, `PostRow.tsx`, `useAdminBlogPage.ts`, `index.ts`
- Test: `src/pages/Admin/Blog/AdminBlog.test.tsx`

**Interfaces:**
- Consumes: `useAdminPosts`, `usePostMutations` (Task 6); `AdminShell`, `ConfirmDialog`, `mediaUrl`.
- Produces: `AdminBlog` (export nomeado). Estrutura igual ao esboço aprovado: cabeçalho com `h1` e botão «+ Novo artigo» (`btn-primary`, link para `/admin/blog/novo`), pesquisa (`input`, com `useDeferredValue`) + `select` de estado, lista `<ul>` de `PostRow` (`bg-surface rounded-card border border-line`), cada uma com miniatura (`cover` ou bloco `bg-primary`), título `font-serif`, `/blog/<slug> · <data pt-PT ou 'sem data'>`, etiqueta de estado (classes das etiquetas do `SubmissionCard`), ações Editar (link) · Ver no site/Pré-visualizar (`target="_blank"` para `/blog/<slug>`) · Publicar/Despublicar · Eliminar (`ConfirmDialog`).
- [ ] **Step 1: Testes falham** (harness `src/test/harness.tsx`, transporter mockado): mostra as linhas com a etiqueta certa; rascunho mostra «Pré-visualizar» e «Publicar»; «Eliminar» pede confirmação e chama `remove`; lista vazia mostra `admin.blog.empty`.
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3:** implementar.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** diff pronto.

### Task 9: Formulário de artigo

**Files:**
- Create: `src/pages/Admin/Blog/AdminPostEditor.tsx`, `usePostForm.ts`, `CoverField.tsx`, `src/lib/slug.ts`
- Modify: `src/components/cms/RichEditor.tsx` (modo `'post'`), `package.json` (`@tiptap/extension-image` na mesma versão `^3.32.0`)
- Test: `src/lib/slug.test.ts`, `src/pages/Admin/Blog/AdminPostEditor.test.tsx`

**Interfaces:**
- Consumes: `useAdminPost`, `usePostMutations` (Task 6), `MediaPicker`, `RichEditor`.
- Produces:
  - `slugify(title: string): string` em `src/lib/slug.ts` com as mesmas regras e os mesmos casos de teste da Task 2 (o servidor é a fonte de verdade; esta só dá a pré-visualização).
  - `RichMode = 'inline' | 'block' | 'post'`. O modo `post` = `block` + `Image` estendida com o atributo `mediaId` ↔ `data-media-id` (`parseHTML`/`renderHTML`) e o botão 🖼 na barra, que abre o `MediaPicker` e insere `{ src: media.url, mediaId: media.id, alt: media.altText }`.
  - Formulário numa coluna, pela ordem: capa (`CoverField`: pré-visualização + «Escolher imagem»/«Remover»), título, linha com data (`<input type="date">`) + endereço (prefixo `/blog/`), resumo (`textarea`, contador /300), texto (`RichEditor mode="post"`), `<details>` «Google e redes sociais (opcional)» com título SEO e descrição SEO e a dica. Barra no topo com «← Artigos», «Guardar rascunho»/«Guardar» e «Publicar»/«Despublicar».
  - O endereço acompanha `slugify(título)` enquanto não for editado à mão e enquanto o artigo nunca tiver sido publicado (`status === 'draft'` e o slug carregado for igual a `slugify` do título carregado).
  - «Guardar» cria (POST, e depois `navigate('/admin/blog/<id>', { replace: true })`) ou atualiza (PATCH com `version`). «Publicar» grava primeiro se houver alterações e depois chama `publish`.
  - Aviso de alterações por guardar: `useBlocker(isDirty)` com `ConfirmDialog` (`admin.blog.unsaved`) + `beforeunload` enquanto `isDirty`.
- [ ] **Step 1: Testes falham:** `slug.test.ts` (casos da Task 2); no editor: escrever o título preenche o endereço; editar o endereço à mão deixa de o acompanhar; «Publicar» com resumo vazio mostra `admin.error.postIncomplete` (resposta 422 mockada); sair com alterações abre o aviso.
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3:** `npm install @tiptap/extension-image@^3.32.0` e implementar.
- [ ] **Step 4:** → PASS; `npm run lint && npm test` → PASS.
- [ ] **Step 5:** verificação manual (skill `run`): API + `npm run dev`, entrar, `/admin/blog` → «+ Novo artigo» → criar com capa e imagem no texto → Guardar rascunho → Publicar; a lista mostra «Publicado».
- [ ] **Step 6:** diff pronto. **É aqui que o utilizador já consegue criar artigos.**

### Task 10: `/blog` público com artigos reais

**Files:**
- Modify: `src/pages/Blog/Blog.tsx`, `src/pages/Blog/useBlogHook.ts`
- Delete: `src/pages/Blog/BlogTransporter.ts`
- Create: `src/lib/formatDate.ts`
- Test: `src/pages/Blog/Blog.test.tsx`, `src/lib/formatDate.test.ts`

**Interfaces:**
- Consumes: `usePublicPosts` (Task 6).
- Produces: `formatLongDate(iso: string): string` → `'12 de novembro de 2026'` (`Intl.DateTimeFormat('pt-PT', { dateStyle: 'long', timeZone: 'UTC' })` sobre `YYYY-MM-DD`). `useBlogHook` devolve `{ t, posts, loading, error }` com a mesma forma de hoje.
- Cartão: o `FadeIn` mantém exatamente as mesmas classes e filhos (`time`, `h2`, `p`). O `<Link to={`/blog/${post.slug}`} className="block">` fica **dentro** do `FadeIn` e envolve os três filhos, sem cores, sublinhado ou hover. `<time dateTime={post.publishedAt}>`.
- [ ] **Step 1: Screenshots ANTES** (Chromium headless, sem sessão, 1440×900 e 390×844) de `/blog` com a API sem artigos → guardar em `../screens/blog-before-*.png`.
- [ ] **Step 2: Testes falham:** `formatLongDate('2026-11-12') === '12 de novembro de 2026'`; o `Blog` renderiza um cartão por artigo, com link para `/blog/<slug>`, e o estado vazio quando a lista vem vazia.
- [ ] **Step 3:** → FAIL. **Step 4:** implementar. **Step 5:** → PASS.
- [ ] **Step 6: Screenshots DEPOIS** do estado vazio → diff de píxeis igual ao antes (tolerância da animação, ~0.1%). Criar um artigo e confirmar a olho que o cartão tem o aspeto do código anterior (sem sublinhado nem cor de link).
- [ ] **Step 7:** diff pronto.

### Task 11: SEO dos artigos (`server/seo` + `server.ts`)

**Files:**
- Modify: `server/seo/content.ts`, `routes.ts`, `meta.ts`, `jsonld.ts`, `html.ts`, `sitemap.ts`, `index.ts`, `server.ts`, `docs/seo/final-seo-report.md` (retirar `SEO_INDEX_BLOG`), `.env.example` se a variável lá estiver
- Test: `server/seo/seo.test.ts`

**Interfaces:**
- Consumes: `postCardSchema`, `publicPostLookupSchema` (Task 6); endpoints da Task 5.
- Produces:
  - `SeoContent` ganha `posts: PostCard[]` (carregado com o resto, mesma cache e o mesmo fallback). `ContentLoader` ganha `loadPost(slug: string): Promise<PublicPostLookup | null>` (cache por slug de 60 s; erro de rede → `null`; 404 → `{ post: null, redirectSlug: null }`).
  - `publicRoutes()` deixa de receber `indexBlog`; `/blog` é indexável quando `content.posts.length > 0`. `createSeo` deixa de aceitar `indexBlog`; `server.ts` deixa de ler `SEO_INDEX_BLOG`.
  - `classify` reconhece `/blog/<slug>` (`SLUG_PATTERN`) como `{ kind: 'post', slug }`.
  - `render()` devolve `RenderResult & { redirect?: string }`. Artigo publicado → meta (title = `seoTitle`, description = `seoDescription`, OG = capa ou imagem OG da página `blog`, `og:type=article`), JSON-LD `BlogPosting` (`headline`, `datePublished`, `dateModified`, `image`, `author: { '@id': '#person' }`) + `BreadcrumbList` (Início › Blog › título), noscript com `h1`, data, resumo e `htmlToText(body)`. `redirectSlug` → `redirect: '/blog/<novo>'`. Inexistente → 404 `noindex`.
  - `sendPage` em `server.ts`: com `redirect` → `res.redirect(301, redirect)`.
  - `sitemapXml(siteUrl, routes, posts)`: acrescenta `/blog/<slug>` com `<lastmod>` (`updatedAt`, só a data) para cada artigo.
  - noscript de `/blog`: `h1`, intro e `<ul>` com link para cada artigo.
- [ ] **Step 1: Testes falham** (em `seo.test.ts`, com loader falso):
  - `blog sem artigos fica noindex` mantém-se; com 1 artigo → `index, follow` e no sitemap com `/blog/<slug>` e `<lastmod>`.
  - `/blog/ansiedade` publicado → `<title>` = seoTitle, `og:type` article, JSON-LD com `"@type":"BlogPosting"`.
  - slug antigo → `redirect === '/blog/novo'`; inexistente → status 404 e `noindex`.
  - corpo com `<script>` no noscript sai escapado.
- [ ] **Step 2:** `npx vitest run server/seo` → FAIL. **Step 3:** implementar. **Step 4:** → PASS; `npm run lint && npm test && npm run build` → PASS.
- [ ] **Step 5:** diff pronto.

### Task 12: Página pública do artigo — **bloqueada até à decisão do utilizador**

**Files:**
- Create: `src/pages/Blog/Post.tsx`, `src/pages/Blog/usePostPage.ts`
- Modify: `src/routes/routes.config.tsx` (`{ path: 'blog/:slug', element: withSuspense(Post) }` antes de `*`), `src/hooks/cms/useSeo.ts` se precisar de aceitar title/description diretos
- Test: `src/pages/Blog/Post.test.tsx`

- [ ] **Step 0: Perguntar ao utilizador** e esperar resposta: aspeto A (igual às páginas legais: reutiliza a estrutura de `LegalPage.tsx`, `bg-muted`, cabeçalho centrado, corpo em cartão `bg-surface rounded-tile border border-line shadow-card` com `RICH_STYLES`) ou B (estilo revista); com ou sem o bloco final «Quer falar sobre isto?» com o botão de marcação. Esboço: `.superpowers/brainstorm/*/content/artigo-layout.html`.
- [ ] **Step 1: Testes falham:**
  - publicado → `h1` com o título, data por extenso, corpo com a imagem resolvida;
  - `redirectSlug` → `navigate('/blog/<novo>', { replace: true })`;
  - 404 sem sessão → `NotFound`;
  - 404 com sessão e `canManageBlog` → busca `getBySlug`, mostra o rascunho com a faixa `admin.blog.previewBanner`.
- [ ] **Step 2:** → FAIL. **Step 3:** implementar com o aspeto escolhido, só com tokens e classes existentes, corpo sanitizado por `RichHtml`/`sanitize.ts` do frontend (permitir `img` com `src`, `srcset`, `width`, `height`, `alt`). Título e descrição da página no `document.title`/meta via `useSeo` alargado.
- [ ] **Step 4:** → PASS; `npm run lint && npm test && npm run build`.
- [ ] **Step 5:** screenshots desktop/mobile da página nova para o utilizador aprovar; screenshots de `/`, `/areas`, `/blog` sem diferenças face ao antes.
- [ ] **Step 6:** diff pronto. Atualizar memória `cms-backoffice-project` e `docs/cms-content-map.md` (secção blog).
