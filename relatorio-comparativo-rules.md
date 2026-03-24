# Relatório Comparativo: Claude Code com e sem `.claude/rules/`

**Tarefa:** Implementar o módulo de Catálogo de Produtos (PRD seções 4.1 + 4.6) em projeto NestJS 11 greenfield.
**Modelo:** Claude Opus 4.6 (idêntico em ambas as sessões)
**Diferença:** Presença ou ausência de arquivos em `.claude/rules/`

> Nota: ambas as sessões tinham o `CLAUDE.md` com instruções do projeto e executaram todos os comandos dentro do Docker.

---

## 1. Métricas de Volume

| Métrica | Sem rules | Com rules | Variação |
|---------|-----------|-----------|----------|
| Linhas de log exportadas | 2.355 | 1.590 | −765 (−32,5%) |
| Fases no plano | 7 fases | 3 fases | −57% |
| Etapas na ordem de implementação | 15 etapas | 8 etapas | −47% |
| Perguntas ao usuário antes do plano | 3 | 0 | −100% |
| Total de testes | 95 | 109 | +14,7% |

---

## 2. Fase de Planejamento

### Sem rules
O Claude fez **3 perguntas** ao usuário antes de fechar o plano:
- Admin junto com o catálogo público ou separado?
- Slugs auto-gerados ou manuais?
- Qual abordagem de testes (básico, médio ou completo)?

O plano resultou em **7 fases** com 15 etapas de implementação. Separou módulos públicos e admin fisicamente (`src/admin/admin-categories/`, `src/admin/admin-products/`, `src/admin/admin-images/`). Não documentou trade-offs explicitamente.

### Com rules
**Nenhuma pergunta** ao usuário. O Claude:
1. Leu o `CLAUDE.md` e as regras do projeto em paralelo com a exploração do PRD
2. Produziu o plano final em 1 única atualização
3. Incluiu seção de **Decisões e Trade-offs** documentando 5 escolhas arquiteturais com justificativas

O plano teve **3 fases** com 8 etapas. As regras responderam antecipadamente às decisões recorrentes, tornando as perguntas desnecessárias.

---

## 3. Decisões Arquiteturais

| Aspecto | Sem rules | Com rules |
|---------|-----------|-----------|
| Organização admin/público | 3 módulos separados em `src/admin/` + módulos públicos separados | Admin e público no mesmo controller por domínio (`/api/categories`, `/api/products`) |
| Endpoint de produtos por categoria | `GET /categories/:slug/products` (endpoint dedicado) | Filtro `?categoryId=` em `GET /api/products` |
| Filtro de categoria no listing | `categorySlug` (string) | `categoryId` (UUID) |
| Envelope de paginação | `{ data, meta: { total, page, limit, totalPages } }` | `{ data, total, page, limit, totalPages }` |
| Exceções de domínio | 5 específicas: `ProductNotFoundException`, `CategoryNotFoundException`, `CategoryHasProductsException`, `LastImageException`, `InvalidPromotionalPriceException` | 3 genéricas: `NotFoundException`, `ConflictException`, `DomainValidationException` |
| Unicidade de slug | Sufixo numérico automático (`slug-2`, `slug-3`, ...) | `ConflictException` em duplicata |
| Entidade Category | `name`, `slug`, `description`, `isActive`, `sortOrder` | `name`, `slug`, `order` (apenas campos do PRD) |
| Entidade Product | `isActive`, `totalSold`, `onDelete: RESTRICT` | `active`, sem `totalSold`, `onDelete: SET NULL` |
| Entidade ProductImage | `url`, `altText`, `sortOrder`, `isPrimary` | `url`, `isPrimary`, `order` |

**Análise:** Sem rules, o Claude adicionou campos e endpoints não previstos no PRD (`description` em Category, `altText` em ProductImage, `totalSold` em Product, endpoint dedicado por categoria, módulo `/admin/*` separado). Com rules, manteve-se dentro do escopo definido — sem over-engineering.

---

## 4. Erros Durante Implementação

### Erros em comum (ambas as sessões)

| Erro | Causa | Resolução |
|------|-------|-----------|
| `SyntaxError: Invalid or unexpected token` (TypeORM CLI) | `npx typeorm` não processa `.ts` com `nodenext` | Usar `ts-node` com script de resolução de paths (`register-ts-paths.cjs`) |
| `TypeORMError: Entity metadata for Category#products not found` | `@OneToMany` referenciando entidade ainda não registrada | Remover `@OneToMany` da Category (relação inferida pelo `@ManyToOne` do Product) |
| Testes E2E com interferência entre suites | Jest rodando suites em paralelo no mesmo banco | `"maxWorkers": 1` no `jest-e2e.json` |

### Erros exclusivos da sessão SEM rules

| Erro | Causa raiz | Ciclos para resolver |
|------|-----------|---------------------|
| `__dirname is not defined in ES module scope` | Primeira versão do `data-source.ts` usou `import.meta.url` desnecessariamente | 1 ciclo |
| `DataTypeNotSupportedError: Data type "Object" in "ProductImage.altText"` | Campo `altText` com tipo incorreto no decorator TypeORM | 1 ciclo — mas esse campo não estava no PRD |
| COALESCE em `orderBy` no QueryBuilder | Tentativa de ordenar por `COALESCE(promotionalPrice, price)` — feature além do escopo do PRD | **2 ciclos** (tentou raw SQL, depois `addSelect` com alias) |
| Erros de lint em arquivos de teste (`unbound-method`, `no-unsafe-*`) | Mocks com `any` sem override permissivo | 1 ciclo (override no `eslint.config.mjs`) |

### Erros exclusivos da sessão COM rules

| Erro | Causa raiz | Ciclos para resolver |
|------|-----------|---------------------|
| `Cannot find module './categories.controller.js'` | `moduleNameMapper` ausente no Jest config para resolver `.js` → `.ts` | 1 ciclo |
| `leftJoinAndMapMany` retornando 0 produtos | Sintaxe de condição customizada inválida no TypeORM QueryBuilder | 1 ciclo (corrigido com `leftJoinAndSelect`) |
| `Error: connect ECONNREFUSED` nos E2E | Container reiniciado sem as novas env vars do `compose.yaml` | 1 ciclo |

**Análise:** A sessão sem rules enfrentou erros mais custosos (COALESCE em 2 ciclos, `altText` mal tipado) que foram consequência direta de features adicionadas além do escopo. Com rules, os erros foram mais previsíveis e cada um resolvido em 1 ciclo.

---

## 5. Cobertura de Testes

| Tipo | Sem rules | Com rules |
|------|-----------|-----------|
| Unit tests | 64 | 60 |
| Integration tests (DB real) | **0** | **12** |
| E2E tests | 31 | 37 |
| **Total** | **95** | **109** |

### Diferenças qualitativas

**Sem rules:**
- Testes unitários cobrem controllers, services e exception filter
- E2E cobre CRUD admin + leitura pública (storefront)
- **Sem camada de integração** — queries ao banco só cobertas via E2E

**Com rules:**
- 12 testes de integração em `products.service.int.spec.ts` cobrem diretamente o `ProductsRepository` contra banco real: filtros combinados, ordenação, paginação
- Mais 6 casos E2E adicionais cobrindo `stockStatus` e edge cases de estoque
- Pirâmide de testes mais equilibrada (unit → integração → E2E)

---

## 6. Aderência ao PRD

| Item do PRD (4.1 + 4.6) | Sem rules | Com rules |
|--------------------------|-----------|-----------|
| Listagem paginada de produtos | ✓ | ✓ |
| Filtros (busca, categoria, preço, estoque) | ✓ | ✓ |
| Ordenação (preço, data, mais vendido) | ✓ | ✓ |
| Indicador de estoque (`stockStatus`) | ✓ | ✓ |
| CRUD de categorias | ✓ | ✓ |
| CRUD de produtos + imagens | ✓ | ✓ |
| Campos extras não previstos no PRD | `description` em Category, `altText` em ProductImage, `totalSold` em Product | Nenhum |
| Endpoints extras não previstos no PRD | `GET /categories/:slug/products`, módulo separado `/admin/*` | Nenhum |

---

## 7. Resumo Executivo

### Impacto das `.claude/rules/`

**1. Autonomia no planejamento**
Sem rules, 3 perguntas foram necessárias para fechar decisões recorrentes (escopo admin, slugs, testes). Com rules, essas decisões estavam respondidas antes do planejamento — 0 interrupções.

**2. Escopo e over-engineering**
Sem rules, o modelo extrapolou o PRD: adicionou 3 campos desnecessários, 1 endpoint extra, 3 módulos admin separados e lógica de sufixo numérico para slugs únicos. Com rules, manteve-se dentro do escopo sem funcionalidades não solicitadas.

**3. Custo dos erros**
Os erros exclusivos da sessão sem rules vieram diretamente das escolhas além do escopo (COALESCE para `promotionalPrice`, `altText` mal tipado). Menos features extras = menos superfície para erros.

**4. Qualidade dos testes**
Com rules: 109 testes vs 95, com pirâmide mais equilibrada. Os 12 testes de integração garantem que queries ao banco funcionem corretamente — camada inteiramente ausente na sessão sem rules.

**5. Volume de output**
32% menos linhas de log com rules. Plano mais direto, menos renegociação, menos ciclos de correção.

### Quando as rules fazem mais diferença

As rules foram mais eficazes para:
- Decisões arquiteturais recorrentes (layered architecture, HTTP-agnostic services, pirâmide de testes)
- Controle de escopo — o que incluir ou não
- Padrões de nomenclatura e estrutura de pastas
- Evitar perguntas que o modelo não deveria precisar fazer

As rules **não eliminaram** erros de ambiente (TypeORM CLI com `nodenext`, paralelismo nos E2E). Esses são problemas de plataforma, não de diretrizes arquiteturais, e aparecem igualmente em ambas as sessões.
