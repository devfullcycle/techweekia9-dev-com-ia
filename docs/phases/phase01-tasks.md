# Plano: Fase 1 — Auth & Usuários

## Contexto

Implementar autenticação JWT e gerenciamento de usuários/endereços no projeto FullCycle Mercadinho. É o pré-requisito bloqueante de todas as outras fases (carrinho, pedidos, admin). Os diretórios `auth/` e `users/` existem mas estão vazios. Nenhuma biblioteca de auth está instalada.

---

## Passo 0 — Instalar dependências

```bash
docker compose exec nestjs-api npm install @nestjs/jwt @nestjs/passport passport passport-jwt bcrypt
docker compose exec nestjs-api npm install -D @types/passport-jwt @types/bcrypt
```

Adicionar ao `.env` (e `compose.yaml` se necessário):
```
JWT_SECRET=<segredo-longo-aleatório>
JWT_EXPIRES_IN=7d
```

---

## Estrutura de arquivos a criar

```
src/
├── common/exceptions/
│   └── unauthorized.exception.ts           (NEW)
├── users/
│   ├── enums/
│   │   ├── role.enum.ts
│   │   └── address-label.enum.ts
│   ├── entities/
│   │   ├── user.entity.ts
│   │   └── address.entity.ts
│   ├── dto/
│   │   ├── update-profile.dto.ts
│   │   ├── change-password.dto.ts
│   │   ├── create-address.dto.ts
│   │   └── update-address.dto.ts
│   ├── users.repository.ts
│   ├── addresses.repository.ts
│   ├── users.service.ts
│   ├── users.service.spec.ts
│   ├── users.service.int.spec.ts
│   ├── users.controller.ts
│   ├── users.controller.spec.ts
│   └── users.module.ts
├── auth/
│   ├── decorators/
│   │   ├── current-user.decorator.ts
│   │   └── roles.decorator.ts
│   ├── dto/
│   │   ├── register.dto.ts
│   │   ├── login.dto.ts
│   │   ├── request-password-reset.dto.ts
│   │   └── reset-password.dto.ts
│   ├── guards/
│   │   ├── jwt-auth.guard.ts
│   │   └── roles.guard.ts
│   ├── strategies/
│   │   └── jwt.strategy.ts
│   ├── auth.service.ts
│   ├── auth.service.spec.ts
│   ├── auth.controller.ts
│   ├── auth.controller.spec.ts
│   └── auth.module.ts
└── migrations/
    ├── <timestamp>-CreateUsers.ts           (gerado pelo CLI)
    └── <timestamp>-CreateAddresses.ts       (gerado pelo CLI)
```

**Arquivo modificado:** `src/common/filters/domain-exception.filter.ts` — adicionar `UnauthorizedException` ao `@Catch()` e ao `statusMap` com `HttpStatus.UNAUTHORIZED`.

**Arquivo modificado:** `src/app.module.ts` — adicionar `AuthModule` e `UsersModule` ao array `imports`.

---

## Ordem de implementação

### 1. UnauthorizedException
`src/common/exceptions/unauthorized.exception.ts` — mesma estrutura de `not-found.exception.ts` (estende `Error`, seta `this.name`).

Depois atualizar `domain-exception.filter.ts` para mapear → 401.

### 2. Enums
- `role.enum.ts`: `CUSTOMER = 'customer'`, `ADMIN = 'admin'`
- `address-label.enum.ts`: `HOME = 'home'`, `WORK = 'work'`

### 3. Entidades

**`user.entity.ts`:**
- `id`: uuid
- `name`: `varchar(100)`
- `email`: `varchar(150)`, unique
- `password`: `varchar(255)` (hash bcrypt)
- `phone`: `varchar(20)`, nullable
- `role`: enum `Role`, default `CUSTOMER`
- `resetToken`: `varchar(255)`, nullable (hash bcrypt do token bruto)
- `resetTokenExpiresAt`: `timestamptz`, nullable
- `addresses`: `@OneToMany(() => Address, ...)`
- `createdAt`, `updatedAt`

**`address.entity.ts`:**
- `id`: uuid
- `zip`: `varchar(10)`
- `street`: `varchar(200)`
- `number`: `varchar(20)` (string para suportar "S/N")
- `complement`: `varchar(100)`, nullable
- `neighborhood`: `varchar(100)`
- `city`: `varchar(100)`
- `state`: `varchar(2)` (UF, ex: SP)
- `label`: enum `AddressLabel`, default `HOME`
- `isDefault`: `boolean`, default false
- `user`: `@ManyToOne(() => User, ..., { onDelete: 'CASCADE' })` + `@JoinColumn({ name: 'user_id' })`
- `createdAt`, `updatedAt`

### 4. Repositórios

**`users.repository.ts`** — métodos:
- `findById(id)`, `findByEmail(email)`, `findAllWithActiveResetToken()`, `save(user)`, `delete(id)`

**`addresses.repository.ts`** — métodos:
- `findByUserId(userId)`, `findById(id)`, `findDefaultByUserId(userId)`, `save(address)`, `delete(id)`, `clearDefaultForUser(userId)`

### 5. DTOs

| DTO | Validações principais |
|-----|----------------------|
| `register.dto.ts` | `name` (string, notEmpty), `email` (IsEmail), `password` (MinLength 8) |
| `login.dto.ts` | `email` (IsEmail), `password` (notEmpty) |
| `request-password-reset.dto.ts` | `email` (IsEmail) |
| `reset-password.dto.ts` | `token` (notEmpty), `newPassword` (MinLength 8) |
| `update-profile.dto.ts` | todos opcionais: name, email, phone |
| `change-password.dto.ts` | `currentPassword` (notEmpty), `newPassword` (MinLength 8) |
| `create-address.dto.ts` | zip, street, number, neighborhood, city, state obrigatórios; complement e label opcionais |
| `update-address.dto.ts` | `PartialType(CreateAddressDto)` |

### 6. JwtStrategy

`src/auth/strategies/jwt.strategy.ts`:
- `ExtractJwt.fromAuthHeaderAsBearerToken()`
- `secretOrKey` via `ConfigService`
- `validate(payload)` retorna `{ id: payload.sub, email, role }`

### 7. Guards e Decorators

**`jwt-auth.guard.ts`** — estende `AuthGuard('jwt')`, sobrescreve `handleRequest` para lançar `UnauthorizedException` do projeto (não do `@nestjs/common`).

**`roles.guard.ts`** — lê metadados via `Reflector`, compara `user.role` com `@Roles(...)`, lança `UnauthorizedException` se insuficiente.

**`current-user.decorator.ts`** — `createParamDecorator` que retorna `request.user` (objeto `{ id, email, role }`).

**`roles.decorator.ts`** — `SetMetadata('roles', roles)`.

### 8. UsersService

Métodos principais:
- `findById(id)` — NotFoundException se não encontrado
- `createUser(name, email, password)` — hash bcrypt (rounds 12), ConflictException se email duplicado
- `updateProfile(userId, dto)` — ConflictException se novo email já existe
- `changePassword(userId, dto)` — `bcrypt.compare` da senha atual, DomainValidationException se errada
- `generatePasswordResetToken(email)` — gera token bruto (`crypto.randomBytes(32).toString('hex')`), armazena hash bcrypt + expiração em 1h; se email não existe, retorna silenciosamente (não vaza info)
- `resetPassword(rawToken, newPassword)` — busca candidatos com token ativo, `bcrypt.compare` em cada um, DomainValidationException se nenhum bate
- Métodos de endereço: `getAddresses`, `createAddress`, `updateAddress`, `deleteAddress`, `setDefaultAddress` (todos validam ownership)

### 9. AuthService

Métodos:
- `register(dto)` → delega para `usersService.createUser`, retorna user sem password
- `login(dto)` → `findByEmail` + `bcrypt.compare` + `jwtService.sign({ sub, email, role })`; mesmo erro para email ou senha incorretos (UnauthorizedException)
- `logout()` → stateless, retorna `{ message: 'Logged out' }`
- `requestPasswordReset(dto)` → delega para `usersService.generatePasswordResetToken`
- `resetPassword(dto)` → delega para `usersService.resetPassword`

### 10. Módulos

**`users.module.ts`:**
```ts
imports: [TypeOrmModule.forFeature([User, Address])]
providers: [UsersService, UsersRepository, AddressesRepository]
exports: [UsersService]
```

**`auth.module.ts`:**
```ts
imports: [UsersModule, PassportModule, JwtModule.registerAsync({ useFactory: (config) => ({ secret, signOptions }) })]
providers: [AuthService, JwtStrategy]
```

### 11. Controllers

**`auth.controller.ts`** — sem guard no nível de classe; só `logout` usa `@UseGuards(JwtAuthGuard)`:
```
POST /auth/register     → 201, user sem password
POST /auth/login        → 200, { accessToken }
POST /auth/logout       → 200  (JwtAuth)
POST /auth/password-reset    → 204
PATCH /auth/password-reset   → 204
```

**`users.controller.ts`** — `@UseGuards(JwtAuthGuard)` no nível de classe:
```
GET   /users/me                      → 200, user sem password
PATCH /users/me                      → 200, user sem password
PATCH /users/me/password             → 204
GET   /users/me/addresses            → 200, Address[]
POST  /users/me/addresses            → 201, Address
PATCH /users/me/addresses/:id        → 200, Address
DELETE /users/me/addresses/:id       → 204
PATCH  /users/me/addresses/:id/default → 200, Address
```

Usar `@CurrentUser()` para obter userId. Nunca retornar o campo `password` — destruturar: `const { password: _, ...safe } = user`.

### 12. Atualizar AppModule

Adicionar `AuthModule`, `UsersModule` ao `imports` de `app.module.ts`.

### 13. Migrações

Após criar as entidades (TypeORM `synchronize: true` vai criar as tabelas no dev):
```bash
# Gerar
docker compose exec nestjs-api npx ts-node -r ./scripts/register-ts-paths.cjs -r tsconfig-paths/register node_modules/typeorm/cli.js migration:generate src/migrations/CreateUsers -d src/data-source.ts
docker compose exec nestjs-api npx ts-node -r ./scripts/register-ts-paths.cjs -r tsconfig-paths/register node_modules/typeorm/cli.js migration:generate src/migrations/CreateAddresses -d src/data-source.ts
# Executar
docker compose exec nestjs-api npx ts-node -r ./scripts/register-ts-paths.cjs -r tsconfig-paths/register node_modules/typeorm/cli.js migration:run -d src/data-source.ts
```
Revisar SQL gerado antes de executar: verificar enum `role`, FK `user_id` com `ON DELETE CASCADE`, `UNIQUE` em `email`.

---

## Testes

| Arquivo | Escopo | Principais casos |
|---------|--------|-----------------|
| `auth.service.spec.ts` | Unit | register ok/conflict; login ok/wrong-email/wrong-password; logout; password-reset flow |
| `users.service.spec.ts` | Unit | createUser com hash; changePassword com senha errada; resetPassword inválido/expirado; setDefault limpa anteriores |
| `users.service.int.spec.ts` | Integration (DB real) | persistência de hash; ciclo completo de reset token; unicidade de email |
| `auth.controller.spec.ts` | Unit | delegações; response sem password; status codes |
| `users.controller.spec.ts` | Unit | delegações; @CurrentUser extrai userId correto |

Padrão dos mocks: seguir `categories.service.spec.ts`. Padrão de integração: seguir `products.service.int.spec.ts`.

---

## Arquivos críticos de referência

- `src/common/filters/domain-exception.filter.ts` — único arquivo existente a ser modificado
- `src/common/exceptions/not-found.exception.ts` — padrão para `unauthorized.exception.ts`
- `src/categories/categories.service.ts` — padrão de service (lógica, exceções de domínio)
- `src/products/products.service.int.spec.ts` — padrão para integration tests
- `src/app.module.ts` — padrão de `JwtModule.registerAsync` (espelha `TypeOrmModule.forRootAsync`)
- `src/products/entities/product.entity.ts` — padrão de `@ManyToOne` / `@JoinColumn`

---

## Verificação

1. `docker compose exec nestjs-api npm test` — todos os testes passam
2. `docker compose exec nestjs-api npm run test:e2e` — testes E2E passam (se houver)
3. Fluxo manual via HTTP:
   - `POST /api/auth/register` → 201 sem campo `password`
   - `POST /api/auth/login` → 200 com `accessToken`
   - `GET /api/users/me` com Bearer token → 200
   - `GET /api/users/me` sem token → 401
   - `POST /api/users/me/addresses` → 201
   - `PATCH /api/users/me/addresses/:id/default` → 200, `isDefault: true`
   - `POST /api/auth/password-reset` → 204 (independente do email existir)
