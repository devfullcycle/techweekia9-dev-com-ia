# Plano: Backlog Detalhado por Fase — FullCycle Mercadinho

## Contexto

O usuário quer um planejamento de ação de baixo nível por fase, no formato de todo-list, para controlar o desenvolvimento. Não é foco em código, mas nos pontos/funcionalidades a serem desenvolvidos. O `docs/high-level-plan.md` já existe (visão high-level); agora precisamos de uma visão detalhada por fase. O PRD (`docs/PRD.md`) é a fonte de verdade das funcionalidades.

## Estado Atual

**Já implementado (Fase 0 - concluído):**
- Scaffold NestJS 11 + Docker (Node 25.6 + PostgreSQL 16)
- `categories/` — CRUD completo, testes, migration
- `products/` — CRUD, busca, filtros, paginação, ordenação, estoque, imagens, testes, migration
- `common/` — exceções, filtro global, PaginatedResult
- Diretórios vazios: `auth/`, `users/`

**A implementar:** Auth, Users/Endereços, Carrinho, Pedidos/Checkout, Stripe, Emails, Área Admin

## Estrutura das Fases

### Fase 0 — Fundação de Catálogo ✅ (concluído)
- Infraestrutura, Categories, Products
- Cobre: PRD 4.1 (catálogo completo)

### Fase 1 — Autenticação & Usuários (BLOQUEANTE)
- **Objetivo:** Autenticar usuários; é pré-requisito de tudo
- **Entregas:** Registro, login/logout (JWT), perfil, endereços salvos
- **RNs cobertas:** RN02 (checkout requer auth)
- **Depende de:** Fase 0
- **Bloqueia:** Fases 2, 3, 4, 5, 6

### Fase 2 — Carrinho de Compras
- **Objetivo:** Compras anônimas e autenticadas com migração
- **Entregas:** Adicionar/remover/alterar itens, persistência de sessão, migração ao login, validação de estoque
- **RNs cobertas:** RN01, RN06, RN09, RN10
- **Depende de:** Fase 1 (Users/Auth)
- **Bloqueia:** Fase 3

### Fase 3 — Pedidos & Checkout
- **Objetivo:** Transformar carrinho em pedido, calcular frete, confirmar pagamento
- **Entregas:** Criar pedido a partir do carrinho, seleção de endereço, cálculo de frete, resumo, histórico de pedidos
- **RNs cobertas:** RN01, RN02, RN03, RN04, RN05
- **Depende de:** Fase 1 (endereços), Fase 2 (carrinho)
- **Bloqueia:** Fase 4

### Fase 4 — Pagamentos Stripe
- **Objetivo:** Integrar Stripe com segurança via webhook
- **Entregas:** Stripe Checkout Session, webhook de confirmação, decremento de estoque pós-pagamento, página de sucesso/cancelamento
- **RNs cobertas:** RN03, RN04, RN05
- **Depende de:** Fase 3 (Orders)
- **Paralelo possível com:** Fase 6 (parcialmente)

### Fase 5 — Notificações por Email
- **Objetivo:** Comunicar usuários nos momentos-chave
- **Entregas:** Email de boas-vindas, confirmação de pedido, atualização de status, recuperação de senha
- **RNs cobertas:** RN02 (fluxo de senha)
- **Depende de:** Fase 1 (Auth), Fase 4 (Pagamentos)
- **Paralelo possível com:** Fase 6

### Fase 6 — Área Administrativa
- **Objetivo:** Dar ao admin controle sobre pedidos, estoque e clientes
- **Entregas:** Gestão de pedidos (listar, filtrar, mudar status), dashboard de métricas básicas, gestão de clientes
- **Depende de:** Fase 3 (Orders)
- **Paralelo possível com:** Fase 5

### Fase 7 — Qualidade, Segurança & Produção
- **Objetivo:** Preparar para produção com qualidade e segurança
- **Entregas:** Testes E2E das jornadas completas, rate limiting, CORS, variáveis de ambiente, índices de performance, Swagger/OpenAPI

## Diagrama de Dependências

```
Fase 0 (Catálogo)
    └── Fase 1 (Auth/Users)
            ├── Fase 2 (Cart)
            │       └── Fase 3 (Orders/Checkout)
            │               └── Fase 4 (Stripe)
            │               └── Fase 6 (Admin) ─┐
            └──────────────────────────────────────┴── Fase 5 (Email)
                                                           └── Fase 7 (QA/Prod)
```

## Mapeamento PRD → Fases

| PRD | Funcionalidade | Fase |
|-----|---------------|--------|
| 4.1 | Catálogo de Produtos | Fase 0 ✅ |
| 4.2 | Conta do Cliente | Fase 1 |
| 4.3 | Carrinho de Compras | Fase 2 |
| 4.4 | Checkout | Fase 3 |
| 4.5 | Pagamento (Stripe) | Fase 4 |
| 4.6 | Área Administrativa | Fase 6 |
| 4.7 | Notificações (Email) | Fase 5 |

## Estrutura dos Arquivos

Um arquivo Markdown por fase em `docs/fases/`:
- `fase-1.md` — Auth & Usuários
- `fase-2.md` — Carrinho de Compras
- `fase-3.md` — Pedidos & Checkout
- `fase-4.md` — Pagamentos Stripe
- `fase-5.md` — Notificações por Email
- `fase-6.md` — Área Administrativa
- `fase-7.md` — Qualidade, Segurança & Produção

Cada arquivo contém checkboxes `- [ ]` organizados por categoria temática (não por camada técnica).

## Conteúdo por Fase

### Fase 1 — Auth & Usuários
**Dados & Modelo:**
- [ ] Definir campos da conta de usuário: nome, email, senha (hash), telefone, papel (cliente/admin)
- [ ] Definir campos de endereço: CEP, logradouro, número, complemento, bairro, cidade, estado, rótulo (casa/trabalho), padrão

**Autenticação:**
- [ ] Registro de conta (nome, email, senha)
- [ ] Login com email e senha → token de acesso
- [ ] Logout
- [ ] Solicitar redefinição de senha (gerar link seguro com validade)
- [ ] Redefinir senha via token recebido por email
- [ ] Proteção de rotas: apenas usuários autenticados acessam recursos privados

**Perfil:**
- [ ] Consultar próprio perfil
- [ ] Editar nome, email e telefone
- [ ] Alterar senha (exige senha atual)

**Endereços:**
- [ ] Listar endereços salvos
- [ ] Cadastrar novo endereço
- [ ] Editar endereço existente
- [ ] Remover endereço
- [ ] Marcar endereço como padrão

**Papéis & Permissões:**
- [ ] Separar papel de cliente e administrador
- [ ] Rotas administrativas bloqueadas para clientes comuns

**Validações & Regras:**
- [ ] Email único no sistema
- [ ] Senha com mínimo de 8 caracteres
- [ ] Token de recuperação de senha expira após 1 hora

**Testes:**
- [ ] Registro e login funcionam corretamente
- [ ] Rotas protegidas bloqueiam acesso não autenticado
- [ ] Fluxo de recuperação de senha (geração e consumo do token)
- [ ] CRUD de endereços

**Schema:**
- [ ] Migration: tabela `users`
- [ ] Migration: tabela `addresses`

---

### Fase 2 — Carrinho de Compras
**Dados & Modelo:**
- [ ] Definir estrutura do carrinho: associado a usuário ou sessão anônima
- [ ] Definir item do carrinho: produto, quantidade, preço no momento da adição

**Funcionalidades:**
- [ ] Adicionar produto ao carrinho (autenticado ou anônimo)
- [ ] Visualizar carrinho: itens, quantidades, preços unitários, subtotais e total
- [ ] Alterar quantidade de um item
- [ ] Remover item do carrinho
- [ ] Esvaziar carrinho
- [ ] Migrar carrinho anônimo para a conta ao fazer login (RN06)

**Validações & Regras:**
- [ ] Não adicionar produto inativo (RN01)
- [ ] Não adicionar mais que o estoque disponível (RN10)
- [ ] Quantidade mínima por item é 1 (RN09)
- [ ] Alertar no carrinho se item ficou sem estoque (sem remover automaticamente)

**Testes:**
- [ ] Adicionar, alterar e remover itens
- [ ] Validação de estoque e produto ativo
- [ ] Migração do carrinho anônimo ao fazer login

**Schema:**
- [ ] Migration: tabela `carts`
- [ ] Migration: tabela `cart_items`

---

### Fase 3 — Pedidos & Checkout
**Dados & Modelo:**
- [ ] Definir estrutura do pedido: cliente, endereço, status, subtotal, frete, total
- [ ] Snapshot dos itens no pedido (nome e preço no momento da compra, independente de alterações futuras)
- [ ] Histórico de status do pedido

**Fluxo de Checkout:**
- [ ] Iniciar checkout a partir do carrinho
- [ ] Selecionar endereço de entrega (salvo ou novo)
- [ ] Calcular valor de frete (fixo ou por faixa de CEP)
- [ ] Exibir resumo: itens, subtotal, frete, total
- [ ] Confirmar pedido → cria pedido com status "pendente"
- [ ] Redirecionar para pagamento (integra com Fase 4)

**Pedidos do Cliente:**
- [ ] Listar pedidos com status e data
- [ ] Ver detalhe do pedido: itens, valores, endereço, status atual

**Páginas de retorno:**
- [ ] Página de sucesso após pagamento aprovado
- [ ] Página de cancelamento com opção de tentar novamente

**Validações & Regras:**
- [ ] Revalidar estoque no momento de criar o pedido (RN01)
- [ ] Carrinho deve ter ao menos 1 item
- [ ] Apenas usuário autenticado acessa checkout (RN02)
- [ ] Pedido só muda para "Pago" via confirmação do Stripe — nunca manual aqui (RN03)

**Testes:**
- [ ] Criar pedido a partir do carrinho
- [ ] Checkout bloqueado para não autenticados
- [ ] Validação de estoque no momento do pedido
- [ ] Listagem e detalhe de pedidos do cliente

**Schema:**
- [ ] Migration: tabela `orders`
- [ ] Migration: tabela `order_items`

---

### Fase 4 — Pagamentos (Stripe)
**Integração:**
- [ ] Gerar sessão de checkout no Stripe ao confirmar pedido
- [ ] Redirecionar cliente para a página segura do Stripe
- [ ] Receber evento de pagamento aprovado via webhook do Stripe
- [ ] Receber evento de pagamento cancelado via webhook
- [ ] Atualizar pedido para "Pago" após confirmação do webhook (RN03)
- [ ] Decrementar estoque somente após pagamento confirmado (RN04)
- [ ] Pedido cancelado não altera estoque (RN05)

**Configurações:**
- [ ] Chaves de API do Stripe em variáveis de ambiente (nunca no código)
- [ ] URLs de retorno configuradas (sucesso e cancelamento)
- [ ] Moeda configurada como BRL (R$) (RN08)
- [ ] Validar assinatura do webhook para rejeitar requisições falsas

**Testes:**
- [ ] Webhook de pagamento aprovado → pedido atualizado + estoque decrementado
- [ ] Webhook de cancelamento → pedido permanece sem alterar estoque
- [ ] Assinatura inválida → webhook rejeitado

---

### Fase 5 — Notificações por Email
**Configuração:**
- [ ] Integrar provedor de email (SendGrid, Amazon SES ou SMTP)
- [ ] Credenciais do provedor em variáveis de ambiente
- [ ] Criar template: boas-vindas ao novo cliente
- [ ] Criar template: link de recuperação de senha
- [ ] Criar template: confirmação de pedido (com resumo dos itens)
- [ ] Criar template: pedido enviado
- [ ] Criar template: pedido entregue

**Eventos que disparam emails:**
- [ ] Criação de conta → email de boas-vindas
- [ ] Solicitação de recuperação de senha → email com link (integra Fase 1)
- [ ] Pagamento aprovado → email de confirmação do pedido (integra Fase 4)
- [ ] Status do pedido muda para "enviado" → email de aviso ao cliente
- [ ] Status do pedido muda para "entregue" → email de aviso ao cliente

**Testes:**
- [ ] Emails disparados nos eventos corretos
- [ ] Falha no envio de email não interrompe o fluxo principal (ex: pedido criado mesmo se email falhar)

---

### Fase 6 — Área Administrativa
**Gestão de Pedidos:**
- [ ] Listar todos os pedidos (com filtros: status, período, cliente)
- [ ] Ver detalhe completo de qualquer pedido
- [ ] Atualizar status do pedido: pago → enviado → entregue
- [ ] Cancelar pedido manualmente quando necessário

**Dashboard:**
- [ ] Total de pedidos agrupados por status
- [ ] Receita total do período selecionado
- [ ] Lista dos pedidos mais recentes
- [ ] Alertas de produtos com estoque baixo

**Gestão de Clientes:**
- [ ] Listar clientes cadastrados (nome, email, data de cadastro)
- [ ] Ver perfil de um cliente com seu histórico de pedidos

**Controle de Acesso:**
- [ ] Todas as rotas `/admin` exigem autenticação + papel admin (RN02)
- [ ] Clientes comuns recebem erro 403 ao tentar acessar área admin

**Testes:**
- [ ] Cliente não acessa rotas administrativas
- [ ] Admin atualiza status de pedido corretamente
- [ ] Filtros de listagem funcionam

---

### Fase 7 — Qualidade, Segurança & Produção
**Testes End-to-End (jornadas do PRD):**
- [ ] Jornada 1: primeira compra (anônimo → registro → carrinho → checkout → pagamento → confirmação)
- [ ] Jornada 2: compra recorrente (login → carrinho → checkout → pagamento)
- [ ] Jornada 3: gestão pelo admin (login admin → pedidos → atualizar status)

**Segurança:**
- [ ] Rate limiting nas rotas públicas (catálogo, registro)
- [ ] Rate limiting reforçado nas rotas de autenticação (evitar brute force)
- [ ] Cabeçalhos de segurança HTTP (Helmet)
- [ ] CORS configurado para o domínio de produção
- [ ] Nenhum segredo presente no código-fonte
- [ ] Arquivo `.env.example` com todas as variáveis necessárias documentadas

**Performance:**
- [ ] Índices criados nos campos de busca frequente (email, slug, status de pedido)
- [ ] Paginação presente em todas as listagens
- [ ] Queries com múltiplos JOINs revisadas (evitar N+1)

**Documentação:**
- [ ] Swagger/OpenAPI gerado automaticamente a partir dos endpoints
- [ ] README atualizado com instruções completas de setup local e produção

## Verificação do Plano

- [ ] Todo item do PRD (4.1-4.7) tem ao menos 1 checkbox em algum fase
- [ ] RN01-RN10 referenciadas nos checkboxes correspondentes
- [ ] Checkboxes em linguagem de desenvolvimento (não de código)
- [ ] Arquivos criados em `docs/fases/fase-{1..7}.md`
