# Plano: Fase 2 — Carrinho de Compras

## Contexto

A Fase 1 (Auth & Users) está funcionalmente completa. A Fase 2 implementa o carrinho de compras, que é pré-requisito da Fase 3 (Pedidos). O módulo `cart/` ainda não existe — é implementação greenfield. O plano segue estritamente a arquitetura do projeto (Controllers → Services → Repositories) e os padrões já estabelecidos.

---

## Design: Carrinho Anônimo + Autenticado

**Estratégia REST sem sessão no servidor:**
- Usuário **autenticado**: carrinho identificado por `userId` (extraído do JWT via `@CurrentUser()`)
- Usuário **anônimo**: carrinho identificado por `sessionId` (UUID gerado pelo cliente, enviado no header `X-Session-Id`)
- **Merge**: endpoint `POST /cart/merge` chamado pelo cliente após login, passando o `sessionId` antigo

**Preço snapshot**: `CartItem.unitPrice` armazena `product.promotionalPrice ?? product.price` no momento da adição.

**Alerta de estoque**: No `GET /cart`, cada item recebe `hasStockIssue: boolean` quando `product.stock < cartItem.quantity` — sem remover o item.

---

## Estrutura de Arquivos

```
src/cart/
├── entities/
│   ├── cart.entity.ts          # Cart: id, userId?, sessionId?, items, timestamps
│   └── cart-item.entity.ts     # CartItem: id, cart, product, quantity, unitPrice, timestamps
├── dto/
│   ├── add-item.dto.ts         # productId (UUID), quantity (int, min 1)
│   ├── update-item.dto.ts      # quantity (int, min 1)
│   └── merge-cart.dto.ts       # sessionId (string, notEmpty)
├── cart.controller.ts
├── cart.service.ts
├── cart.repository.ts
└── cart.module.ts

src/migrations/<timestamp>-CreateCarts.ts   # tabelas carts + cart_items
```

---

## API Endpoints

| Método | Rota | Auth | Descrição |
|--------|------|------|-----------|
| GET | `/cart` | opcional | Retorna carrinho com itens, subtotais e total |
| POST | `/cart/items` | opcional | Adiciona item (incrementa se já existe) |
| PATCH | `/cart/items/:itemId` | opcional | Atualiza quantidade de um item |
| DELETE | `/cart/items/:itemId` | opcional | Remove item específico |
| DELETE | `/cart` | opcional | Esvazia carrinho |
| POST | `/cart/merge` | JWT obrigatório | Migra carrinho anônimo para o usuário |

---

## Checklist de Implementação

### Dados & Modelo
- [ ] `Cart` entity: `id` (UUID), `userId` (nullable FK users), `sessionId` (nullable, unique), `items` (OneToMany cascade), `createdAt`, `updatedAt`
- [ ] `CartItem` entity: `id` (UUID), `cart` (ManyToOne), `product` (ManyToOne, FK), `quantity` (int), `unitPrice` (decimal 10,2 — snapshot), `createdAt`, `updatedAt`

### Schema
- [ ] Migration: tabela `carts` (`id`, `user_id` nullable FK → users ON DELETE CASCADE, `session_id` nullable unique, timestamps)
- [ ] Migration: tabela `cart_items` (`id`, `cart_id` FK ON DELETE CASCADE, `product_id` FK, `quantity`, `unit_price`, timestamps)

### CartRepository
- [ ] `findByUserId(userId)` — com items e relations product
- [ ] `findBySessionId(sessionId)` — com items e relations product
- [ ] `findItemById(itemId)` — item com cart e product
- [ ] `save(cart)` — upsert
- [ ] `saveItem(cartItem)` — upsert
- [ ] `deleteItem(itemId)`
- [ ] `clearItems(cartId)` — remove todos os itens do carrinho

### CartService
- [ ] `getOrCreateCart(userId?, sessionId?)` — retorna carrinho existente ou cria novo
- [ ] `getCart(userId?, sessionId?)` — retorna carrinho enriquecido (hasStockIssue, subtotals, total)
- [ ] `addItem(dto, userId?, sessionId?)` — cria/obtém carrinho; se produto já existe, incrementa quantidade; valida produto ativo + estoque
- [ ] `updateItem(itemId, dto, userId?, sessionId?)` — valida ownership + estoque; atualiza quantidade
- [ ] `removeItem(itemId, userId?, sessionId?)` — valida ownership; remove item
- [ ] `clearCart(userId?, sessionId?)` — esvazia carrinho
- [ ] `mergeCart(userId, sessionId)` — itera itens do carrinho anônimo: se produto já existe no cart autenticado, soma quantidades (limitado ao estoque); se não, move o item; ao final deleta o carrinho anônimo

### Validações (dentro de CartService)
- [ ] Produto inativo → `DomainValidationException` "Product is not available" (RN01)
- [ ] `quantity < 1` → `DomainValidationException` "Quantity must be at least 1" (RN09)
- [ ] `quantity > product.stock` → `DomainValidationException` "Insufficient stock" (RN10)
- [ ] Item não encontrado → `NotFoundException` do common
- [ ] Item de outro usuário/sessão → `UnauthorizedException`

### CartController
- [ ] `GET /cart` — chama `getCart()`, retorna 200 com items + totais
- [ ] `POST /cart/items` — chama `addItem()`, retorna 201 com carrinho atualizado
- [ ] `PATCH /cart/items/:itemId` — chama `updateItem()`, retorna 200 com carrinho atualizado
- [ ] `DELETE /cart/items/:itemId` — chama `removeItem()`, retorna 204
- [ ] `DELETE /cart` — chama `clearCart()`, retorna 204
- [ ] `POST /cart/merge` — chama `mergeCart()`, retorna 200 com carrinho mesclado

**Resolução de identidade no controller** (helper privado):
- Se JWT presente (`@CurrentUser()`): usa `userId`
- Senão: usa `req.headers['x-session-id']`

### CartModule
- [ ] `TypeOrmModule.forFeature([Cart, CartItem])`
- [ ] Importar `ProductsModule` (para buscar produtos e validar estoque)
- [ ] Providers: `CartService`, `CartRepository`
- [ ] Exports: `CartService` (para Fase 3 — Orders)
- [ ] Registrar `CartModule` em `AppModule`

### Testes
- [ ] `cart.service.spec.ts`:
  - Adicionar item novo (cria carrinho + item)
  - Adicionar item duplicado (incrementa quantidade)
  - Validar produto inativo → exceção
  - Validar estoque insuficiente → exceção
  - Validar quantity < 1 → exceção
  - Atualizar quantidade de item
  - Remover item
  - Esvaziar carrinho
  - Merge: produto igual → soma quantidades
  - Merge: produto novo → move item para carrinho autenticado
- [ ] `cart.service.int.spec.ts`: fluxo completo com banco real (add → update → remove → clear)
- [ ] `cart.controller.spec.ts`: endpoints com autenticação opcional (via JWT e via X-Session-Id)

---

## Arquivos Críticos a Modificar

| Arquivo | Ação |
|---------|------|
| `src/app.module.ts` | Importar `CartModule` |
| `src/common/exceptions/` | Reutilizar exceções existentes (não criar novas) |
| `src/products/products.module.ts` | Verificar se `ProductsService` já está exported (para o CartModule importar) |

## Reutilizar (sem modificar)
- `src/auth/guards/jwt-auth.guard.ts` — proteger endpoint de merge
- `src/auth/decorators/current-user.decorator.ts` — extrair userId
- `src/common/exceptions/*.ts` — todas as 4 exceções de domínio
- `src/products/products.service.ts` — método `findById` para buscar produto com estoque

---

## Verificação

```bash
# Rodar migration
docker compose exec nestjs-api npx ts-node -r ./scripts/register-ts-paths.cjs -r tsconfig-paths/register node_modules/typeorm/cli.js migration:run -d src/data-source.ts

# Testes unitários
docker compose exec nestjs-api npx jest --testPathPattern=cart

# Lint
docker compose exec nestjs-api npm run lint
```

**Fluxo manual de validação:**
1. `POST /cart/items` sem JWT → cria carrinho anônimo com `X-Session-Id`
2. `GET /cart` com mesmo header → visualiza carrinho
3. `POST /auth/login` → obtém JWT
4. `POST /cart/merge` com JWT + `{ sessionId }` → carrinho migrado
5. `GET /cart` com JWT → confirma itens migrados
