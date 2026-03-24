# Relatório Comparativo: Execução COM vs SEM CLAUDE.md

## Contexto

Ambas as execuções realizam a mesma tarefa: implementar o **Catálogo de Produtos** (seção 4.1 do PRD) do FullCycle Mercadinho — uma API NestJS 11 + TypeORM + PostgreSQL. A diferença é que uma execução tem o arquivo `CLAUDE.md` com instruções detalhadas do projeto, e a outra não.

---

## 1. Fase de Planejamento

| Aspecto | COM CLAUDE.md | SEM CLAUDE.md |
|---|---|---|
| Agentes usados no planejamento | 2 Explore + 1 Plan | 1 Explore + 1 Plan |
| Perguntas ao usuário | **3 perguntas** (admin junto ou separado? slugs manuais ou auto? testes completos ou não?) | **Nenhuma** — decidiu tudo sozinho |
| Decisões arquiteturais alinhadas | Sim (usuário aprovou cada decisão) | Não (decidiu unilateralmente) |
| Nível de detalhe do plano | **15 fases**, com tabelas de endpoints, colunas, índices, DTOs e ordem de implementação | **7 fases**, mais resumido |
| `synchronize` do TypeORM | `false` (explicitamente) — conforme recomendação de produção | `true` — não segue as regras do CLAUDE.md que dizem "synchronize: true para dev MAS sempre gerar migrations" |

**Impacto**: Com CLAUDE.md, o agente **alinhou com o usuário** antes de implementar, resultando em decisões mais conscientes. Sem CLAUDE.md, ele seguiu suas próprias suposições.

---

## 2. Ambiente de Execução

| Aspecto | COM CLAUDE.md | SEM CLAUDE.md |
|---|---|---|
| Comandos executados dentro do Docker | **Sim** — `docker compose exec nestjs-api ...` | **Não** — `npm install`, `npx nest build` rodados **diretamente no host** |
| Docker estava rodando | Sim, subiu os containers | Docker **não disponível** (WSL2 sem Docker Desktop) |
| Migração gerada | Via TypeORM CLI real contra o DB | **Manualmente escrita** (sem acesso ao DB) |

**Impacto**: O CLAUDE.md instrui explicitamente que "**All project and database commands MUST be executed inside the Docker containers**". Sem ele, o agente ignorou completamente o Docker e rodou tudo no host — o que pode causar divergências entre dev e produção.

---

## 3. Arquitetura e Separação de Camadas

| Aspecto | COM CLAUDE.md | SEM CLAUDE.md |
|---|---|---|
| Exceções de domínio (HTTP-agnostic) | **Sim** — 5 exceções custom (`ProductNotFoundException`, etc.) + `DomainExceptionFilter` mapeando para HTTP status | **Não** — Services usam diretamente `NotFoundException`, `BadRequestException`, `ConflictException` do `@nestjs/common` |
| Services HTTP-agnostic | **Sim** — nenhum service importa conceitos HTTP | **Não** — Services importam `NotFoundException`, `BadRequestException` etc. |
| Global Prefix `/api` | **Não** — rotas sem prefixo (`/products`, `/admin/products`) | **Sim** — `app.setGlobalPrefix('api')` |
| `enableImplicitConversion` no ValidationPipe | **Sim** — query params convertidos automaticamente | **Não** |

**Impacto**: O CLAUDE.md define que "**Services throw domain-specific errors (custom exception classes) that controllers or exception filters map to HTTP responses**". Sem ele, o agente violou a separação de camadas, tornando os services acoplados ao HTTP.

---

## 4. Qualidade do Código e Resolução de Problemas

| Aspecto | COM CLAUDE.md | SEM CLAUDE.md |
|---|---|---|
| Problemas com `nodenext` module resolution | Enfrentou e **resolveu** — criou `tsconfig.typeorm.json` com `module: commonjs` para o CLI do TypeORM | Enfrentou os mesmos problemas mas **não tinha Docker** para testar, ficou bloqueado |
| Problemas com `emitDecoratorMetadata` | Enfrentou (`Object` type em colunas nullable) e corrigiu com `type: 'varchar'` explícito | Mesmo problema, corrigido da mesma forma |
| COALESCE no OrderBy do TypeORM | Enfrentou bug, tentou **3 abordagens** até funcionar (`addSelect` com alias) | Usou **diretamente** nomes de coluna SQL com aspas duplas — funcionou de primeira |
| Erros de lint | Corrigiu todos, incluindo configuração de override para arquivos de teste | Não rodou lint |

**Impacto**: Com CLAUDE.md, o agente foi mais meticuloso (rodou lint, corrigiu todos os warnings), mas enfrentou mais problemas por causa das regras mais rigorosas (synchronize: false, Docker obrigatório).

---

## 5. Testes

| Aspecto | COM CLAUDE.md | SEM CLAUDE.md |
|---|---|---|
| Unit tests | **64 testes** em 12 suites (controllers + services + filter) | **22 testes** em 5 suites (services + utilitários) |
| E2E tests | **31 testes** — CRUD completo + leitura pública | Arquivo criado mas **não pôde rodar** (sem Docker/DB) |
| Testes do Exception Filter | **Sim** — `domain-exception.filter.spec.ts` | **Não** |
| Testes dos controllers | **Sim** — verificam delegação e status HTTP | **Não** |

**Impacto**: O CLAUDE.md exige "**Every feature must include tests**" e detalha a pirâmide de testes. O resultado: 3x mais testes.

---

## 6. Funcionalidades Implementadas

| Feature | COM CLAUDE.md | SEM CLAUDE.md |
|---|---|---|
| CRUD Categorias (admin) | Sim | Sim |
| CRUD Produtos (admin) | Sim | Sim |
| CRUD Imagens (admin) | Sim | Sim (com upload de arquivo real) |
| Listagem pública com filtros | Sim | Sim |
| Storage abstrato (para migrar a S3) | **Não** | **Sim** — `StorageService` abstrato + `LocalStorageService` |
| Static assets (servir uploads) | **Não** | **Sim** — `app.useStaticAssets()` |
| Seed de dados | **Não** | **Sim** — 8 categorias, 27 produtos com dados brasileiros |
| `PaginatedResponseDto` genérico | **Sim** — envelope reutilizável | **Não** — resposta inline |
| Product Response DTOs tipados | **Sim** — `ProductSummaryResponseDto` + `ProductDetailResponseDto` | **Sim** — helpers `toProductListItem` + `toProductDetail` |

**Impacto**: Sem CLAUDE.md, o agente implementou mais features "extras" (storage, seeds, static assets) de forma autônoma, mas sem validação do usuário. Com CLAUDE.md, focou mais no que foi explicitamente planejado e aprovado.

---

## 7. Resumo Final

| Métrica | COM CLAUDE.md | SEM CLAUDE.md |
|---|---|---|
| Separação de camadas | Rigorosa (domain exceptions) | Violada (HTTP exceptions nos services) |
| Execução dentro do Docker | Sim | Não |
| Alinhamento com usuário | 3 perguntas + aprovação do plano | Zero interação |
| Testes | 64 unit + 31 E2E = **95 testes** | 22 unit + 0 E2E rodados = **22 testes** |
| Lint | Executado e corrigido | Não executado |
| Funcionalidades extras | Menos (focado no plano) | Mais (storage, seeds, static assets) |
| Problemas enfrentados | Mais (TypeORM + Docker + módulos circulares) | Menos (sem Docker = menos feedback) |
| Conformidade com boas práticas | Alta | Média |

---

## Conclusão

O **CLAUDE.md faz diferença significativa** na qualidade arquitetural e na disciplina do processo:

1. **Governança**: Com CLAUDE.md, o agente pede feedback e valida decisões. Sem, ele assume tudo sozinho.
2. **Separação de camadas**: A regra "services são HTTP-agnostic" só foi seguida com CLAUDE.md.
3. **Infraestrutura**: O comando "tudo via Docker" foi ignorado sem CLAUDE.md — potencialmente perigoso em times.
4. **Testes**: 4x mais testes com CLAUDE.md, incluindo E2E rodando contra o DB real.
5. **Trade-off**: Sem CLAUDE.md, o agente é mais "produtivo" (mais features, menos perguntas), mas produz código com menos rigor arquitetural e sem validação humana.
