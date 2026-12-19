# Notificações por email nos formulários públicos

Data: 2026-12-14 · Âmbito: `../marysite-api` (nenhuma alteração ao site público)

## Intenção

Hoje os pedidos de marcação e as mensagens de contacto só ficam guardados e visíveis em `/admin/submissions`. A Mariline só sabe que chegou um pedido se abrir o backoffice, e quem submete não recebe qualquer confirmação.

Cada submissão passa a gerar dois emails: uma confirmação para quem submeteu e um aviso para a Mariline.

## Objetivos

- Quem submete recebe um email de confirmação com os dados que enviou.
- A Mariline recebe um aviso com nome, email e telemóvel (marcação) ou nome, email e assunto (contacto), e pode responder diretamente.
- Os templates vivem no backend, em `app/templates/email/`, com o aspeto do site (mesmas cores e tipos de letra).
- Falhar o envio nunca falha nem atrasa a submissão.

## Não-objetivos

- Fila persistente ou reenvios automáticos.
- Emails de outros eventos (mudança de estado, resumos diários, etc.).
- Multi-idioma nos emails: só `DEFAULT_LANG` (pt), como o resto do site com `I18N=false`.
- Alterar o site público ou o backoffice.

## Anti-objetivos

- O formulário não pode ficar mais lento nem falhar por causa do email.
- A confirmação não pode servir para enviar spam a terceiros: só repete o que a pessoa escreveu, sem links nem botões. O rate limit por IP (`SUBMISSION_RATE_LIMIT`) mantém-se.
- Nenhum dado pessoal nos logs. A palavra-passe SMTP nunca entra em código, docs, `.env.example` ou memória.

## Abordagens consideradas

1. **`aiosmtplib` + Jinja2, em `BackgroundTasks` (escolhida).** Assíncrono, encaixa no FastAPI, templates HTML separados do código. Falhas ficam isoladas e registadas em log.
2. `smtplib` da stdlib numa thread. Sem dependência nova, mas bloqueante e mais código à volta.
3. Fila/tabela de reenvios. Mais robusto, mas infraestrutura a mais para um consultório com poucos pedidos por dia.

## Desenho

**Configuração** (`config.py`, valores reais só no `.env`, que não é versionado):
`SMTP_HOST`, `SMTP_PORT` (465), `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_USE_SSL` (true), `EMAIL_FROM`, `NOTIFY_EMAIL_TO` (lista separada por vírgulas), `PUBLIC_SITE_URL` (para o link ao backoffice). Se faltar `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM` ou `NOTIFY_EMAIL_TO`, o envio fica desligado e regista-se um aviso, sem partir o arranque.

**Estrutura:**
- `app/services/email_service.py`: monta e envia as mensagens (multipart texto + HTML, Reply-To, cabeçalhos limpos de quebras de linha).
- `app/templates/email/`: `base.html` (cabeçalho, quadro de dados, rodapé) e um template de confirmação e de aviso por tipo de pedido (marcação e contacto), mais a versão em texto simples.
- `SubmissionService.create()` agenda os dois envios depois do `commit`. O router passa as `BackgroundTasks`.

**Emails:**

| Email | Para | Assunto | Reply-To |
|---|---|---|---|
| Confirmação | quem submeteu | «Recebi o seu pedido de consulta online» / «Recebi a sua mensagem» (textos fornecidos pelo utilizador em 2026-12-19, com «Olá {nome},» e assinatura «Mariline Bôto - Psicóloga Clínica») | — |
| Aviso | `NOTIFY_EMAIL_TO` | «Novo pedido de consulta no site» (texto fornecido pelo utilizador em 2026-12-19; o quadro inclui tipo de pedido, nome e horários selecionados) / «Nova mensagem de contacto — {nome}» | email de quem submeteu |

- Marcação: nome, email, telemóvel, horários preferidos, detalhes de horário, mensagem.
- Contacto: nome, email, assunto, mensagem.
- O aviso inclui o link `PUBLIC_SITE_URL/admin/submissions`.

**Aspeto (revisto em 2026-12-19, por pedido do utilizador: «os templates têm de manter o mesmo design que o site»):** segue `src/theme.css` e as páginas legais do site. Layout em tabelas com CSS inline; página `#F3F4F6`; barra de topo branca com borda e o logótipo (`app/templates/email/assets/logo.png`, PNG do «Logotipo Lateral» do site, embutido no email por `cid:logo`, sem URLs remotas); linha pequena em maiúsculas `#3E7BB3` + título em Marcellus (fallback Georgia); cartão branco com borda `#E5E7EB`, cantos de 24px e sombra suave; quadro de dados em `#F7F9FC` com cantos de 16px; texto secundário `#555555`; botão em pílula `#3E7BB3`; DM Sans (fallback Helvetica/Arial). As fontes web não são embutidas (clientes de email não as carregam de forma fiável), por isso há fallbacks.

**Segurança e privacidade:** todo o conteúdo vem escapado (autoescape do Jinja2); o honeypot não gera emails; logs só com `kind` e `id`.

**Testes (pytest, SMTP falso):** envio dos dois emails por tipo, destinatários e Reply-To corretos, escape de HTML, tentativa de injeção de cabeçalhos, honeypot sem envio, falha do SMTP sem afetar a resposta 201 nem a gravação, e configuração em falta sem envio. Uma pré-visualização em HTML dos quatro emails serve para rever o layout antes de qualquer envio real.

## Decisões do utilizador

- Fluxo de dois emails por submissão, para marcações e contactos.
- Templates no backend, em pasta própria, com o padrão visual do site.
- Todos os emails saem de `mariline@asuapsicologa.pt`, via Zoho `smtp.zoho.eu:465` SSL, incluindo a confirmação para quem submeteu.
- O aviso de novo pedido ou contacto vai para `marilineboto.psi@gmail.com` (corrigido pelo utilizador depois da primeira versão deste doc).

## Calls minhas (a confirmar)

- `NOTIFY_EMAIL_TO` aceita vários endereços (separados por vírgulas), para se poder juntar mais alguém só com configuração.
- Sem imagens remotas, texto «Mariline Bôto» em vez do logótipo.
- Nenhum email real de teste até a pré-visualização ser aprovada.
- Dependências novas em `requirements.txt`: `aiosmtplib` e `Jinja2`.

## Fica para quem constrói

Textos exatos de cada email, nomes de ficheiros e funções, formato do assunto dos testes, e como o `.env` real de desenvolvimento é preenchido (o utilizador fornece a palavra-passe; está só no `.env`).
