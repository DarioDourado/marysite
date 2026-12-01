# Endereços sem `#` — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Trocar `/#about`, `/#approach`, `/#contacts`, `/#booking-section` e `/areas#<slug>` por `/sobre-mim`, `/abordagem`, `/contactos`, `/marcacoes` e `/areas/<slug>`, sem mudar o design.

**Architecture:** Um mapa único `SECTION_PATHS` em `src/lib/sectionPaths.ts`, usado pelo frontend (rotas, scroll, links, SEO no cliente) e pelo `server/seo` (classificação e canonical). Migração `0008` na API para os links do CMS.

**Tech Stack:** React 19 + react-router 7, Express (`server/seo`), FastAPI + Alembic.

**Spec:** `docs/superpowers/specs/2026-12-01-clean-section-urls-design.md`

## Global Constraints

- Design intacto: só mudam `href`/`to`; classes e estrutura iguais (um `<a href>` pode virar `<Link to>` com a mesma `className`).
- Endereços em português, exatamente: `/sobre-mim`, `/abordagem`, `/contactos`, `/marcacoes`, `/areas/<slug>`.
- Sem commits (o utilizador faz os commits).

## Review Focus

1. Abrir `/sobre-mim` diretamente (recarregar) → página inicial desce até «Sobre Mim» depois de o conteúdo do CMS carregar.
2. Link antigo `/#about` ou `/areas#trauma` partilhado → continua a funcionar e o endereço passa a limpo.
3. Clicar «Sobre Mim» estando já em `/sobre-mim` (depois de fazer scroll) → volta a descer até à secção.
4. Rodapé editado pela cliente com outro URL → migração não o altera.
5. `/areas/nao-existe` → 404 no servidor.

---

### Task 1: Mapa de secções + scroll + rotas

**Files:** Create `src/lib/sectionPaths.ts`, `src/lib/sectionPaths.test.ts`; Modify `src/components/layout/ScrollManager.tsx`, `src/routes/routes.config.tsx`; Test `src/components/layout/ScrollManager.test.tsx`.

**Interfaces — Produces:**
- `SECTION_PATHS: Record<string, string>` = `{ '/sobre-mim': 'about', '/abordagem': 'approach', '/contactos': 'contacts', '/marcacoes': 'booking-section' }`.
- `sectionPath(id: 'about' | 'approach' | 'contacts' | 'booking-section'): string` (inverso).
- `areaPath(slug: string): string` → `/areas/<slug>`.
- `scrollTargetFor(pathname: string): string | null` → id da secção (`/sobre-mim` → `about`; `/areas/trauma` → `trauma`; outros → `null`).
- `cleanPathForHash(pathname: string, hash: string): string | null` → `/` + `#about` → `/sobre-mim`; `/areas` + `#trauma` → `/areas/trauma`; resto → `null`.
- `canonicalPathFor(pathname: string): string` → alias de secção → `/`; `/areas/<slug>` → `/areas`; resto → o próprio.
- Rotas dentro do `Layout`: `sobre-mim`, `abordagem`, `contactos`, `marcacoes` → `Home`; `areas/:slug` → `Areas`.
- `ScrollManager`: hash antigo convertível → `navigate(clean, { replace: true })`; alvo de `scrollTargetFor` → scroll até ao elemento (tentando até ele existir, máx. ~2 s); senão comportamento atual.

- [ ] Testes (falham): mapa/funções acima com os valores exatos; `ScrollManager` chama `scrollIntoView` no elemento `#about` ao abrir `/sobre-mim` e substitui `/#about` por `/sobre-mim`.
- [ ] Implementar; `npx vitest run src/lib/sectionPaths.test.ts src/components/layout` → PASS.

### Task 2: Links do site

**Files:** Modify `Navbar.tsx` (itens e botão de marcação; `handleLogoClick` mantém-se), `Areas.tsx` (submenu `<a href="#slug">` → `<Link to={areaPath(slug)}>` com a mesma `className`; botão `/#booking-section`), `AreasSection.tsx` (`/areas#slug`), `Post.tsx` (botão). Test: `Post.test.tsx` (href `/marcacoes`) + grep.
- [ ] Teste do `Post` passa a esperar `/marcacoes` (falha), implementar, PASS.
- [ ] `grep -rnE "/#|areas#|href=\{\`#" src` → só testes/nada.
- [ ] Repetir a mesma secção (já em `/sobre-mim` depois de scroll): clicar no link volta a descer (Navbar: `onClick` com o mesmo caminho chama scroll).

### Task 3: SEO no cliente e no servidor

**Files:** Modify `src/hooks/cms/useSeo.ts` (canonical e robots com `canonicalPathFor(pathname)`), `server/seo/routes.ts` (`classify`: alias → rota `home` com `canonicalPath: '/'`; `/areas/<slug>` → rota `areas`, `canonicalPath: '/areas'`, `areaSlug`), `server/seo/meta.ts` (canonical usa `canonicalPath ?? pathname`), `server/seo/index.ts` (`/areas/<slug>` com slug fora de `areaList(content)` → 404 quando há conteúdo), `server/seo/jsonld.ts` (`Service.url` → `/areas/<slug>`). Test: `server/seo/seo.test.ts`.
- [ ] Testes (falham): `/sobre-mim` → 200, canonical `https://exemplo.pt/`, não no sitemap; `/areas/trauma` → canonical `/areas`; `/areas/nao-existe` → 404; JSON-LD `Service.url` = `https://exemplo.pt/areas/trauma`.
- [ ] Implementar; `npx vitest run server/seo` → PASS.

### Task 4: Links do CMS (API)

**Files:** Create `../marysite-api/alembic/versions/0008_clean_section_urls.py`; Modify `app/seed_data/site.py`; Test `tests/test_migrations.py`.
- [ ] Teste (falha): base em `0007` com links `/#about`, `/#approach`, `/#booking-section` e um editado `https://x.pt` → depois de `upgrade head` ficam `/sobre-mim`, `/abordagem`, `/marcacoes` e `https://x.pt`; `downgrade 0007` repõe os antigos.
- [ ] Implementar (UPDATE por valor exato, mapa inclui `/#contacts` → `/contactos`); `.venv/bin/pytest -q` → PASS.
- [ ] Correr `alembic upgrade head` na base de desenvolvimento.

### Task 5: Verificação

- [ ] `npm run lint && npm test && npm run build`; `pytest -q`.
- [ ] Capturas antes/depois de `/` e `/areas` (desktop e mobile) sem diferenças; abrir `/sobre-mim`, `/marcacoes`, `/areas/trauma`, `/#about` no browser e confirmar o scroll e o endereço.
