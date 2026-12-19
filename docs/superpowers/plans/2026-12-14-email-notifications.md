# Notificações por email Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cada marcação ou mensagem de contacto submetida gera um email de confirmação para quem submeteu e um aviso para a Mariline, enviados em segundo plano.

**Architecture:** `SubmissionService.create()` devolve um `SubmissionSnapshot` (dados já sanitizados, sem sessão de BD). O router agenda `send_submission_emails(snapshot)` em `BackgroundTasks`. `email_service` renderiza templates Jinja2 de `app/templates/email/` em `EmailMessage` (texto + HTML) e entrega por `aiosmtplib`. Nada nunca propaga exceções para o pedido.

**Tech Stack:** FastAPI, pydantic-settings, Jinja2, aiosmtplib, structlog, pytest + pytest-asyncio.

**Spec:** `marysite/docs/superpowers/specs/2026-12-14-email-notifications-design.md`

Todo o código fica em `marysite-api/` (repositório git próprio). Os caminhos abaixo são relativos a essa pasta. Testes: `.venv/bin/python -m pytest -q` (linha de base: 207 passed).

## Global Constraints

- O utilizador faz os commits: **nenhum passo faz `git commit`**. Cada tarefa termina com a suite completa verde.
- A palavra-passe SMTP só existe em `marysite-api/.env` (gitignored). Nunca em código, testes, docs, `.env.example` ou memória.
- Remetente `EMAIL_FROM`; SMTP Zoho `smtp.zoho.eu`, porta `465`, SSL (`SMTP_USE_SSL=true`).
- Todos os emails saem de `mariline@asuapsicologa.pt` (`EMAIL_FROM`), incluindo a confirmação para quem submeteu. O aviso à Mariline vai para `marilineboto.psi@gmail.com`: `NOTIFY_EMAIL_TO` é uma lista separada por vírgulas com esse valor.
- Assuntos exatos: confirmação «Recebemos o seu pedido de marcação» / «Recebemos a sua mensagem»; aviso «Novo pedido de marcação — {nome}» / «Nova mensagem de contacto — {nome}».
- Frase do aviso: marcação «{nome} ({email}, {telemóvel}) pediu uma marcação de consulta»; contacto «{nome} ({email}) enviou uma mensagem».
- Reply-To do aviso = email de quem submeteu. A confirmação não tem links nem botões.
- Só português (`DEFAULT_LANG`). Rótulos de horário: `morning` «Dias úteis: 10h-13h», `afternoon` «Dias úteis: 15h-20h», `noPreference` «Sem preferência de horário» (como em `marysite/src/lib/adminMessages.ts`).
- Aspeto: tabelas + CSS inline, fundo branco, cabeçalho `#D7E4EF` com «Mariline Bôto» em `Marcellus, Georgia, serif`, texto `#1D1D1F` em `'DM Sans', Helvetica, Arial, sans-serif`, destaques `#3E7BB3`, bordas `#E5E7EB`. Sem imagens remotas.
- Sem dados pessoais nos logs: só `kind`, `id` e o nome da classe do erro.
- Não alterar o site público nem o backoffice.

## Review Focus

- Testes com `.env` real a conter credenciais SMTP: nenhum teste pode enviar email real (Task 1 blinda).
- Nome com `\r\n` + `Bcc:` não pode injetar cabeçalhos nem partir o envio (Task 2).
- `<script>` no nome, assunto ou mensagem sai escapado no HTML (Task 2).
- SMTP em baixo, lento ou a recusar um dos dois emails: o POST devolve 201, o pedido fica gravado, o outro email continua a ser tentado (Task 3).
- `NOTIFY_EMAIL_TO` com espaços, vírgulas a mais ou vazio não pode rebentar nem enviar para destinatário vazio (Task 1).

## File Structure

- Modify `app/config.py`: campos SMTP/email e propriedades `email_enabled`, `notify_recipients`.
- Modify `requirements.txt`, `.env.example`, `README.md`.
- Create `app/services/email_service.py`: `SubmissionSnapshot`, renderização, entrega, `send_submission_emails`.
- Create `app/templates/email/{base.html,confirmation.html,notification.html,confirmation.txt,notification.txt}`.
- Modify `app/services/submission_service.py` e `app/routers/public.py`.
- Create `app/scripts/preview_emails.py`.
- Modify `tests/conftest.py`; create `tests/test_email.py`; modify `tests/test_config.py`.

---

### Task 1: Configuração, dependências e blindagem dos testes

**Files:**
- Modify: `app/config.py`, `requirements.txt`, `.env.example`, `tests/conftest.py`
- Test: `tests/test_config.py`

**Interfaces:**
- Produces em `Settings`: `SMTP_HOST: str | None`, `SMTP_PORT: int = 465`, `SMTP_USER: str | None`, `SMTP_PASSWORD: str | None`, `SMTP_USE_SSL: bool = True`, `EMAIL_FROM: str | None`, `NOTIFY_EMAIL_TO: str | None`, `PUBLIC_SITE_URL: str | None`; `email_enabled -> bool`; `notify_recipients -> list[str]`.

- [ ] **Step 1: Testes que falham** em `tests/test_config.py`, usando o `make()` existente:
  - `test_email_disabled_by_default`: `make().email_enabled is False` e `make().notify_recipients == []`.
  - `test_email_enabled_needs_every_setting`: com `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM`, `NOTIFY_EMAIL_TO` definidos → `True`; remover cada um à vez (também com `""`) → `False`.
  - `test_notify_recipients_are_trimmed_and_non_empty`: `NOTIFY_EMAIL_TO=" a@x.pt, b@y.pt ,, "` → `["a@x.pt", "b@y.pt"]`.
  - `test_smtp_defaults`: `SMTP_PORT == 465` e `SMTP_USE_SSL is True`.
- [ ] **Step 2:** `.venv/bin/python -m pytest tests/test_config.py -q` → falha (atributos inexistentes).
- [ ] **Step 3:** Em `app/config.py` acrescentar os campos acima (bloco «Email» com comentário) e as duas propriedades; `email_enabled` é verdadeiro só se os cinco primeiros obrigatórios forem não vazios.
- [ ] **Step 4:** Instalar e fixar dependências: `.venv/bin/pip install aiosmtplib Jinja2`, depois acrescentar `aiosmtplib==<versão instalada>` e `Jinja2==<versão instalada>` a `requirements.txt`.
- [ ] **Step 5:** Acrescentar a `.env.example` o bloco Email só com placeholders vazios (`SMTP_HOST=`, `SMTP_PORT=465`, `SMTP_USER=`, `SMTP_PASSWORD=`, `SMTP_USE_SSL=true`, `EMAIL_FROM=`, `NOTIFY_EMAIL_TO=`, `PUBLIC_SITE_URL=http://localhost:3000`), com um comentário a dizer que sem estes valores os emails ficam desligados.
- [ ] **Step 6: Blindar os testes** em `tests/conftest.py`, junto às outras variáveis `os.environ[...]` (antes de qualquer import de `app`): definir `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM`, `NOTIFY_EMAIL_TO`, `PUBLIC_SITE_URL` como `""` (variáveis de ambiente sobrepõem o `.env` real, como já acontece com `DATABASE_URL`).
- [ ] **Step 7:** `.venv/bin/python -m pytest -q` → todos passam (211 ou mais; nenhum falha).

---

### Task 2: Renderização dos emails (templates)

**Files:**
- Create: `app/services/email_service.py` (só renderização nesta tarefa), `app/templates/email/base.html`, `confirmation.html`, `notification.html`, `confirmation.txt`, `notification.txt`
- Test: `tests/test_email.py`

**Interfaces:**
- Produces em `app/services/email_service.py`:
  - `@dataclass(frozen=True) class SubmissionSnapshot`: `id: str`, `kind: Literal["booking", "contact"]`, `name: str`, `email: str`, `message: str`, `phone: str | None = None`, `subject: str | None = None`, `schedule: tuple[str, ...] = ()`, `schedule_details: str | None = None`.
  - `render_confirmation(s: SubmissionSnapshot) -> EmailMessage` (To = `s.email`, sem Reply-To).
  - `render_notification(s: SubmissionSnapshot) -> EmailMessage` (To = `settings.notify_recipients`, Reply-To = `s.email`).
  - Ambas usam `settings.EMAIL_FROM` como From e devolvem `multipart/alternative` (texto + HTML).

- [ ] **Step 1: Testes que falham** em `tests/test_email.py`. Fixture `smtp(monkeypatch)` em `tests/test_email.py`: define `settings.SMTP_HOST="smtp.test"`, `SMTP_USER="u"`, `SMTP_PASSWORD="p"`, `EMAIL_FROM="Mariline Bôto <mariline@asuapsicologa.pt>"`, `NOTIFY_EMAIL_TO="marilineboto.psi@gmail.com"`, `PUBLIC_SITE_URL="https://site.test"` com `monkeypatch.setattr(settings, ...)`. Helpers `BOOKING = SubmissionSnapshot(id="1", kind="booking", name="Ana Silva", email="ana@example.com", phone="+351 912 345 678", message="Ansiedade no trabalho", schedule=("morning", "noPreference"), schedule_details="Só às terças")` e `CONTACT = SubmissionSnapshot(id="2", kind="contact", name="Rui", email="rui@example.com", subject="Dúvida", message="Olá!")`. Testes:
  - `test_confirmation_booking`: `To == "ana@example.com"`, `Subject == "Recebemos o seu pedido de marcação"`, `Reply-To` ausente; texto e HTML contêm «Ana Silva», «ana@example.com», «+351 912 345 678», «Ansiedade no trabalho», «Dias úteis: 10h-13h», «Sem preferência de horário», «Só às terças»; HTML não contém `<a `.
  - `test_confirmation_contact`: `Subject == "Recebemos a sua mensagem"`; contém «Rui», «rui@example.com», «Dúvida», «Olá!».
  - `test_notification_booking`: `Subject == "Novo pedido de marcação — Ana Silva"`, `From` contém `mariline@asuapsicologa.pt`, `To == "marilineboto.psi@gmail.com"`, `Reply-To == "ana@example.com"`, texto contém «Ana Silva (ana@example.com, +351 912 345 678) pediu uma marcação de consulta».
  - `test_notification_contact`: `Subject == "Nova mensagem de contacto — Rui"`, texto contém «Rui (rui@example.com) enviou uma mensagem» e «Dúvida».
  - `test_notification_links_to_backoffice`: com `PUBLIC_SITE_URL` definido o HTML contém `https://site.test/admin/submissions`; com `""` não contém «/admin/submissions».
  - `test_notification_with_several_recipients`: `NOTIFY_EMAIL_TO="a@x.pt, b@y.pt"` → `msg.get_all("To")` junta ambos.
  - `test_html_is_escaped`: nome `<script>alert(1)</script>`, mensagem `<b>x</b> & y` → o HTML contém `&lt;script&gt;` e nunca `<script>`; o texto simples contém o valor literal.
  - `test_newlines_in_name_cannot_inject_headers`: nome `"Ana\r\nBcc: evil@x.com"` → `render_notification` e `render_confirmation` não levantam, `msg["Bcc"] is None`, `"\n" not in msg["Subject"]`.
  - `test_unicode_and_line_breaks_are_kept`: mensagem `"Olá 😊\nSegunda linha — ação"` → texto simples preserva-a; HTML usa `white-space: pre-wrap` (ou `<br>`) e contém «Segunda linha — ação».
- [ ] **Step 2:** `.venv/bin/python -m pytest tests/test_email.py -q` → falha por import. Acrescentar também ao `test_confirmation_booking` e ao `test_confirmation_contact` o assert de que `From` contém `mariline@asuapsicologa.pt`.
- [ ] **Step 3:** Implementar `SubmissionSnapshot` e as funções de renderização. Ambiente Jinja2 com `FileSystemLoader(app/templates)`, `autoescape=select_autoescape(["html"])` e `trim_blocks`. Montar em Python o contexto genérico `fields: list[tuple[str, str]]` por tipo (marcação: Nome, Email, Telemóvel, Horários, Detalhes do horário, Mensagem; contacto: Nome, Email, Assunto, Mensagem; omitir campos vazios) para os templates serem iguais nos dois tipos. Função auxiliar `_one_line(value: str) -> str` (colapsa espaços e quebras de linha) usada em Subject, e `Subject`/`To`/`Reply-To` só recebem texto de uma linha. Os templates HTML estendem `base.html` (cabeçalho com «Mariline Bôto», quadro `fields`, rodapé a dizer que é uma mensagem automática); textos exatos são da escolha do implementador respeitando as constantes globais.
- [ ] **Step 4:** `.venv/bin/python -m pytest tests/test_email.py -q` → passa; depois a suite completa.

---

### Task 3: Entrega em segundo plano e ligação ao formulário

**Files:**
- Modify: `app/services/email_service.py`, `app/services/submission_service.py`, `app/routers/public.py`, `tests/conftest.py`
- Test: `tests/test_email.py`, `tests/test_submissions.py` (só se algum assert existente depender do retorno de `create`)

**Interfaces:**
- Consumes: Task 2 (`SubmissionSnapshot`, `render_confirmation`, `render_notification`).
- Produces:
  - `async def _deliver(message: EmailMessage) -> None`: `aiosmtplib.send(message, hostname=settings.SMTP_HOST, port=settings.SMTP_PORT, username=settings.SMTP_USER, password=settings.SMTP_PASSWORD, use_tls=settings.SMTP_USE_SSL, start_tls=not settings.SMTP_USE_SSL, timeout=10)`. É o único ponto de rede, e é o que os testes substituem.
  - `async def send_submission_emails(s: SubmissionSnapshot) -> None`: se `not settings.email_enabled` regista `email.disabled` (nível warning, uma linha) e sai; senão tenta a confirmação e depois o aviso, cada um no seu `try/except Exception` e regista `email.failed` com `kind`, `id`, `which` («confirmation»/«notification») e `error=type(exc).__name__`, e `email.sent` em sucesso. Nunca levanta.
  - `SubmissionService.create(data) -> SubmissionSnapshot | None` (`None` no honeypot). O snapshot é construído a partir da linha **antes** do `commit`, com `schedule=tuple(...)`.

- [ ] **Step 1: Blindagem em `tests/conftest.py`:** fixture autouse `_never_reach_real_smtp(monkeypatch)` que substitui `app.services.email_service._deliver` por uma função async que levanta `AssertionError("os testes nunca falam com um SMTP real")`. Na fixture `smtp` de `tests/test_email.py`, voltar a substituir `_deliver` por uma função que acrescenta a mensagem a uma lista `sent` devolvida pela fixture.
- [ ] **Step 2: Testes que falham** em `tests/test_email.py` (usando `client` e `db`, `PUBLIC = "/api/v1/public/submissions"`):
  - `test_booking_submission_sends_confirmation_and_notification`: POST de uma marcação → 201; `sent` tem 2 mensagens, uma para o email de quem submeteu e outra para os destinatários de aviso.
  - `test_contact_submission_sends_both_emails`: idem para contacto.
  - `test_honeypot_sends_nothing_and_stores_nothing`: POST com `website="http://spam"` → 201, `sent == []`.
  - `test_email_disabled_still_stores_submission`: sem fixture `smtp` (config vazia), POST → 201 e uma linha gravada; `_deliver` nunca é chamado.
  - `test_smtp_failure_does_not_break_submission`: `_deliver` levanta `OSError("boom")` → POST 201 e uma linha gravada.
  - `test_one_failing_email_does_not_block_the_other`: `_deliver` falha só no 1.º envio e regista o 2.º → `sent` tem 1 mensagem.
  - `test_logs_contain_no_personal_data`: com `structlog.testing.capture_logs()` e uma falha SMTP cuja mensagem contém o email da pessoa, nenhum evento capturado contém o nome, o email, o telefone nem a mensagem do pedido.
- [ ] **Step 3:** `.venv/bin/python -m pytest tests/test_email.py -q` → os novos falham.
- [ ] **Step 4:** Implementar `_deliver` e `send_submission_emails` em `email_service.py`.
- [ ] **Step 5:** Alterar `SubmissionService.create` para devolver o snapshot (ou `None` no honeypot), mantendo o log `submission.created` sem dados pessoais.
- [ ] **Step 6:** Em `app/routers/public.py`, `create_submission` recebe `background: BackgroundTasks`, e depois de `snapshot = await service.create(body)` faz `background.add_task(send_submission_emails, snapshot)` quando `snapshot` não é `None`. A resposta continua `SubmissionReceipt()`.
- [ ] **Step 7:** `.venv/bin/python -m pytest -q` → tudo verde, incluindo `tests/test_submissions.py` sem alterações aos seus asserts.

---

### Task 4: Pré-visualização, documentação e configuração real

**Files:**
- Create: `app/scripts/preview_emails.py`
- Modify: `README.md`, `.env` (não versionado)

**Interfaces:**
- Consumes: `render_confirmation`, `render_notification`, `SubmissionSnapshot` (Task 2).
- Produces: `python -m app.scripts.preview_emails <pasta>` escreve `confirmacao-marcacao.html`, `confirmacao-contacto.html`, `aviso-marcacao.html`, `aviso-contacto.html` em `<pasta>` com dados de exemplo e sem enviar nada nem exigir SMTP configurado (usa valores de exemplo para o remetente e destinatário se faltarem).

- [ ] **Step 1:** Implementar o script de pré-visualização e correr `.venv/bin/python -m app.scripts.preview_emails /private/tmp/claude-501/s/174905060998/scratchpad/email-preview`. Esperado: os quatro ficheiros existem e abrem no browser.
- [ ] **Step 2:** Rever os quatro HTML no browser (largura desktop e ~375 px) contra as constantes de aspeto; corrigir os templates até ficarem legíveis e coerentes com o site. Mostrar ao utilizador os caminhos completos para aprovação do layout.
- [ ] **Step 3:** `README.md`: secção curta «Emails» com as variáveis (sem valores reais), o comportamento quando faltam, e o comando de pré-visualização.
- [ ] **Step 4:** Acrescentar o bloco real a `marysite-api/.env`: `SMTP_HOST=smtp.zoho.eu`, `SMTP_PORT=465`, `SMTP_USE_SSL=true`, `SMTP_USER=mariline@asuapsicologa.pt`, `SMTP_PASSWORD=` (valor dado pelo utilizador na conversa; escrever só neste ficheiro), `EMAIL_FROM=Mariline Bôto <mariline@asuapsicologa.pt>`, `NOTIFY_EMAIL_TO=marilineboto.psi@gmail.com`, `PUBLIC_SITE_URL=http://localhost:3000`. Confirmar com `git status` e `git check-ignore -v .env` que o `.env` continua ignorado e que a palavra-passe não aparece em nenhum ficheiro versionado (`git grep` por um excerto dela devolve nada).
- [ ] **Step 5:** Suite completa `.venv/bin/python -m pytest -q` com o `.env` real presente → verde e nenhum email enviado (a blindagem da Task 1).
- [ ] **Step 6 (só com autorização explícita do utilizador, depois de aprovar o layout):** um único envio real de verificação com um pedido de teste claramente identificado, para o email que o utilizador indicar.
