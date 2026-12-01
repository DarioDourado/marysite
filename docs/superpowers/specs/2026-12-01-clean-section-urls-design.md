# Endereços sem `#` para as secções

Data: 2026-12-01 · Estado: aprovado em conversa.

## Intenção

O utilizador não quer endereços com `#` (`/#about`): o Google ignora o que vem depois do `#`. Escolheu a abordagem A: endereços limpos, em português, que abrem a mesma página e descem até à secção. O design não muda.

## Abordagens consideradas

| | Abordagem | Decisão |
|---|---|---|
| ✓ | **A. Endereço limpo, mesma página** (`/sobre-mim` mostra a página inicial e desce até «Sobre Mim»; canonical `/`) | Escolhida: design intacto. Avisado de que não traz ganho no Google além de endereços limpos. |
| ✗ | B. Páginas próprias por secção (só a secção, título/descrição próprios, no sitemap) | Recusada pelo utilizador. |

## Mapa

| Antes | Depois | Mostra |
|---|---|---|
| `/#about` | `/sobre-mim` | Início, desce até `#about` |
| `/#approach` | `/abordagem` | Início, desce até `#approach` |
| `/#contacts` | `/contactos` | Início, desce até `#contacts` |
| `/#booking-section` | `/marcacoes` | Início, desce até `#booking-section` |
| `/areas#<slug>` | `/areas/<slug>` | Áreas, desce até essa área |

Tudo em português (pedido explícito). Os `id` das secções no HTML não mudam (não são endereços).

## Comportamento

- Menu, botões «Marcações Online»/«Marcar consulta» (menu, Áreas, artigo), cartões de áreas na página inicial e submenu da página Áreas usam os endereços novos, sem mudar classes nem estrutura.
- Links do rodapé vêm do CMS: migração `0008` troca `link_url` só quando o valor ainda é o antigo exato (não desfaz edições); o seed passa a usar os novos.
- Links antigos com `#` (`/#about`, `/areas#trauma`) continuam a funcionar e são substituídos (`replace`) pelo endereço limpo.
- SEO: os endereços novos têm `canonical` para `/` ou `/areas`, robots `index, follow` (igual à página canónica), não entram no sitemap. `/areas/<slug>` com área inexistente → 404 no servidor.
- JSON-LD: o `url` de cada `Service` passa a `/areas/<slug>`; os `@id` internos (`#business`, `#person`…) ficam (são identificadores, não endereços).

## Fora de âmbito

Mudar `/areas`, `/blog`, `/privacidade`, `/termos` (já sem `#`), páginas próprias por secção, rotas do admin.
