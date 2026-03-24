# Plano: Fase 5 — Notificações por Email

## Contexto

A Fase 1 (Auth/Users) está completa. As Fases 3 e 4 (Orders e Stripe) serão implementadas antes desta fase. A Fase 5 adiciona notificações por email nos momentos-chave da jornada do cliente. O requisito do PRD é explícito: **falha no envio de email nunca deve interromper o fluxo principal**. Isso exige desacoplamento — emails são efeitos colaterais, não parte da transação principal.

---

## Design: Event-Driven com @nestjs/event-emitter

**Estratégia:**
- Módulos de negócio (`auth`, `orders`, futuramente `admin`) emitem eventos via `EventEmitter2`
- `MailService` escuta esses eventos com `@OnEvent()` e envia o email correspondente
- Cada handler envolto em `try/catch` — exceção de email é capturada silenciosamente
- `MailModule` é independente; nenhum módulo de negócio importa diretamente o `MailModule`

**Emails e eventos:**

| Evento | Gatilho | Template |
|--------|---------|----------|
| `user.registered` | `AuthService.register()` | `welcome.hbs` |
| `password.reset.requested` | `AuthService.requestPasswordReset()` | `password-reset.hbs` |
| `order.confirmed` | webhook Stripe (Fase 4) | `order-confirmation.hbs` |
| `order.shipped` | admin atualiza status (Fase 6) | `order-shipped.hbs` |
| `order.delivered` | admin atualiza status (Fase 6) | `order-delivered.hbs` |

**Problema identificado:** `UsersService.generatePasswordResetToken()` retorna `void` — precisa retornar `{ email: string; rawToken: string } | null` para que `AuthService` obtenha o token e o inclua na URL do email.

---

## Estrutura de Arquivos

```
src/mail/
├── mail.module.ts
├── mail.service.ts
├── mail.service.spec.ts
└── templates/
    ├── welcome.hbs
    ├── password-reset.hbs
    ├── order-confirmation.hbs
    ├── order-shipped.hbs
    └── order-delivered.hbs
```

---

## Passo 0 — Instalar dependências

```bash
docker compose exec nestjs-api npm install @nestjs/mailer nodemailer handlebars @nestjs/event-emitter
docker compose exec nestjs-api npm install -D @types/nodemailer
```

Adicionar ao `.env`:
```
MAIL_HOST=smtp.example.com
MAIL_PORT=587
MAIL_USER=noreply@fullcycle.com
MAIL_PASS=<password>
MAIL_FROM="FullCycle Mercadinho <noreply@fullcycle.com>"
APP_URL=http://localhost:3000
```

---

## Checklist de Implementação

### Configuração
- [ ] Instalar `@nestjs/mailer`, `nodemailer`, `handlebars`, `@nestjs/event-emitter`
- [ ] Instalar `@types/nodemailer` (dev)
- [ ] Adicionar variáveis: `MAIL_HOST`, `MAIL_PORT`, `MAIL_USER`, `MAIL_PASS`, `MAIL_FROM`, `APP_URL`

### EventEmitterModule
- [ ] `app.module.ts`: importar `EventEmitterModule.forRoot()` globalmente

### MailModule
- [ ] `mail.module.ts`: configurar `MailerModule.forRootAsync()` via `ConfigService`, `HandlebarsAdapter`, apontando templates para `src/mail/templates/`
- [ ] Importar `MailModule` em `AppModule`

### Templates Handlebars (`src/mail/templates/`)
- [ ] `welcome.hbs`: boas-vindas com nome do usuário
- [ ] `password-reset.hbs`: link de redefinição (`{{ resetUrl }}`, expira em 1h)
- [ ] `order-confirmation.hbs`: resumo do pedido — itens, subtotal, frete, total
- [ ] `order-shipped.hbs`: aviso de despacho com número do pedido
- [ ] `order-delivered.hbs`: aviso de entrega com número do pedido

### MailService (event listeners)
- [ ] `@OnEvent('user.registered')` → `sendWelcomeEmail()` — `try/catch` silencia falhas
- [ ] `@OnEvent('password.reset.requested')` → `sendPasswordResetEmail()` — monta `resetUrl` com `APP_URL + token`; `try/catch`
- [ ] `@OnEvent('order.confirmed')` → `sendOrderConfirmationEmail()` — `try/catch`
- [ ] `@OnEvent('order.shipped')` → `sendOrderShippedEmail()` — `try/catch`
- [ ] `@OnEvent('order.delivered')` → `sendOrderDeliveredEmail()` — `try/catch`

### Modificações em arquivos existentes

**`src/users/users.service.ts`**
- [ ] `generatePasswordResetToken(email)`: alterar retorno de `Promise<void>` para `Promise<{ email: string; rawToken: string } | null>` — retorna `null` quando email não encontrado (comportamento silencioso mantido)

**`src/auth/auth.service.ts`**
- [ ] Injetar `EventEmitter2`
- [ ] `register()`: emitir `user.registered` com `{ name, email }` após criar usuário
- [ ] `requestPasswordReset()`: emitir `password.reset.requested` com `{ email, rawToken }` **somente se** `generatePasswordResetToken()` não retornar null

**`src/app.module.ts`**
- [ ] Importar `EventEmitterModule.forRoot()` e `MailModule`

### Testes

**`mail.service.spec.ts`** (novo):
- [ ] Mock de `MailerService`
- [ ] `user.registered` → `sendMail` chamado com template `welcome`, destinatário correto
- [ ] `password.reset.requested` → template `password-reset`, URL contém token
- [ ] `order.confirmed` → template `order-confirmation`, itens e valores no contexto
- [ ] `order.shipped` → template `order-shipped`
- [ ] `order.delivered` → template `order-delivered`
- [ ] `MailerService` lança exceção → handler captura, fluxo não propagado

**`auth.service.spec.ts`** (atualizar):
- [ ] `register()` → `EventEmitter2.emit` chamado com `'user.registered'`
- [ ] `requestPasswordReset()` com email existente → `EventEmitter2.emit` chamado com `'password.reset.requested'`
- [ ] `requestPasswordReset()` com email inexistente → `EventEmitter2.emit` **não** chamado

**`users.service.spec.ts`** (atualizar):
- [ ] `generatePasswordResetToken()` usuário encontrado → retorna `{ email, rawToken }`
- [ ] `generatePasswordResetToken()` email inexistente → retorna `null`

---

## Arquivos Críticos

| Arquivo | Ação |
|---------|------|
| `src/mail/mail.module.ts` | CRIAR — configuração do MailerModule |
| `src/mail/mail.service.ts` | CRIAR — listeners de eventos |
| `src/mail/mail.service.spec.ts` | CRIAR — testes |
| `src/mail/templates/*.hbs` | CRIAR — 5 templates |
| `src/users/users.service.ts:75` | MODIFICAR — retorno de `generatePasswordResetToken` |
| `src/auth/auth.service.ts` | MODIFICAR — injetar EventEmitter2 e emitir eventos |
| `src/app.module.ts` | MODIFICAR — importar EventEmitterModule + MailModule |

## Reutilizar (sem modificar)
- `src/auth/guards/jwt-auth.guard.ts`
- `src/auth/decorators/current-user.decorator.ts`
- `ConfigService` — já configurado globalmente para ler variáveis de ambiente

---

## Verificação

```bash
# Instalar dependências
docker compose exec nestjs-api npm install @nestjs/mailer nodemailer handlebars @nestjs/event-emitter
docker compose exec nestjs-api npm install -D @types/nodemailer

# Testes unitários
docker compose exec nestjs-api npx jest --testPathPattern=mail
docker compose exec nestjs-api npx jest --testPathPattern=auth.service
docker compose exec nestjs-api npx jest --testPathPattern=users.service

# Lint
docker compose exec nestjs-api npm run lint
```

**Fluxo manual de validação:**
1. `POST /auth/register` com dados válidos → email de boas-vindas aparece no provedor SMTP configurado
2. `POST /auth/password-reset` com email cadastrado → email com link de reset chega; link contém rawToken
3. `POST /auth/password-reset` com email inexistente → retorna 200 (silencioso) e **nenhum** email disparado
4. (Após Fase 4) Webhook Stripe de pagamento aprovado → email de confirmação do pedido
5. (Após Fase 6) Admin altera status para "enviado" → email de despacho; para "entregue" → email de entrega
