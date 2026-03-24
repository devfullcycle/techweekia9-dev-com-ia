# Plano de Fases — FullCycle Mercadinho

**Produto:** FullCycle Mercadinho
**Versão:** 1.0
**Data:** Março 2026

---

## Visão Geral

Este documento organiza o desenvolvimento do FullCycle Mercadinho em fases sequenciais, respeitando as dependências entre funcionalidades. O objetivo é entregar valor incremental a cada fase, mantendo o produto sempre em estado funcional. 

### Resumo das Fases

| Fase | Tema | Status | Depende de |
|--------|------|--------|------------|
| Fase 0 | Fundação de Catálogo | ✅ Concluído | — | 
| Fase 1 | Autenticação & Usuários | A fazer | Fase 0 |
| Fase 2 | Carrinho de Compras | A fazer | Fase 1 |
| Fase 3 | Pedidos & Checkout | A fazer | Fases 1, 2 |
| Fase 4 | Pagamentos (Stripe) | A fazer | Fase 3 |
| Fase 5 | Notificações por Email | A fazer | Fases 1, 4 |
| Fase 6 | Área Administrativa | A fazer | Fase 3 |
| Fase 7 | Qualidade, Segurança & Produção | A fazer | Fases 4, 5, 6 |

### Diagrama de Dependências

```
Fase 0 (Catálogo)
    └── Fase 1 (Auth/Usuários)  ← BLOQUEANTE
            ├── Fase 2 (Carrinho)
            │       └── Fase 3 (Pedidos/Checkout)
            │               ├── Fase 4 (Stripe/Pagamentos)
            │               └── Fase 6 (Área Admin)
            │
            └── Fase 5 (Email) ← aguarda Fase 1 + Fase 4
                    └── Fase 7 (QA/Produção)
```

> **Fases 5 e 6 podem rodar em paralelo** após a conclusão de Fase 3 e Fase 4.

---

## Fase 0 — Fundação de Catálogo ✅

**Status:** Concluído
**Objetivo:** Estabelecer a infraestrutura do projeto e entregar o catálogo de produtos completo.

### O que foi entregue

- Infraestrutura Docker com NestJS 11 e PostgreSQL 16
- Gestão de categorias: criar, editar, ordenar, excluir
- Gestão de produtos: CRUD completo com fotos, preços, estoque e preço promocional
- Busca, filtros, ordenação e paginação no catálogo
- Indicador de disponibilidade (em estoque, poucas unidades, esgotado)
- Estrutura de testes automatizados

### PRD coberto

- Seção 4.1 — Catálogo de Produtos (completo)
- Seção 4.6 — Gestão de produtos e categorias (parcial)

---

## Fase 1 — Autenticação & Usuários

**Status:** A fazer
**Objetivo:** Permitir que clientes criem conta, façam login e gerenciem seu perfil. Esta fase é **bloqueante** — nenhuma outra funcionalidade de negócio pode ser construída sem ela.

### O que será entregue

- Cadastro de conta (nome, email, senha)
- Login e logout com sessão segura (JWT)
- Edição de perfil (nome, email, telefone)
- Cadastro, edição e remoção de endereços de entrega
- Recuperação de senha (geração de token — o envio do email fica na Fase 5)

### Regras de negócio cobertas

- **RN02** — O checkout exige que o cliente esteja autenticado

### Riscos

| Risco | Mitigação |
|-------|-----------|
| Senhas mal protegidas | Usar bcrypt com salt rounds adequado |
| Tokens JWT expostos | Expiração curta + refresh token |

### PRD coberto

- Seção 4.2 — Conta do Cliente (completo)

---

## Fase 2 — Carrinho de Compras

**Status:** A fazer
**Objetivo:** Permitir que qualquer visitante (mesmo sem conta) adicione produtos ao carrinho e que o carrinho seja preservado ao fazer login.

**Depende de:** Fase 1 (usuários autenticados)

### O que será entregue

- Adicionar produto ao carrinho (da listagem ou da página de detalhe)
- Visualizar carrinho com itens, quantidades, subtotais e total
- Alterar quantidade ou remover item do carrinho
- Carrinho de visitante anônimo mantido na sessão
- Migração automática do carrinho anônimo ao fazer login
- Validação em tempo real: não adicionar além do estoque disponível

### Regras de negócio cobertas

- **RN01** — Não é possível comprar produto com estoque zerado
- **RN06** — O carrinho de visitante é migrado para o usuário ao fazer login
- **RN09** — Quantidade mínima por item no carrinho é 1
- **RN10** — Não é possível adicionar ao carrinho mais unidades que o estoque disponível

### Riscos

| Risco | Mitigação |
|-------|-----------|
| Estoque reservado por carrinho sem compra | Não reservar estoque no carrinho; validar no checkout |
| Conflito de carrinhos na migração | Definir estratégia de merge (somar quantidades ou priorizar carrinho logado) |

### PRD coberto

- Seção 4.3 — Carrinho de Compras (completo)

---

## Fase 3 — Pedidos & Checkout

**Status:** A fazer
**Objetivo:** Transformar o carrinho em um pedido confirmado, com endereço de entrega, frete e resumo financeiro.

**Depende de:** Fase 1 (endereços do usuário), Fase 2 (carrinho)

### O que será entregue

- Fluxo de checkout: revisão do carrinho → endereço → resumo → confirmação
- Seleção de endereço salvo ou cadastro de novo endereço no momento
- Cálculo de frete (valor fixo ou por faixa de CEP)
- Resumo completo do pedido antes de pagar (itens, frete, total)
- Criação do pedido com status inicial "pendente"
- Histórico de pedidos do cliente (lista e detalhe)
- Página de sucesso e página de cancelamento pós-pagamento

### Estados do pedido

`pendente` → `pago` → `enviado` → `entregue`
`pendente` → `cancelado`

### Regras de negócio cobertas

- **RN01** — Validar estoque disponível no momento do checkout
- **RN02** — Redirecionar para login se não autenticado
- **RN03** — Pedido muda para "Pago" somente após confirmação do Stripe (webhook)
- **RN04** — Estoque só é decrementado após pagamento confirmado
- **RN05** — Pedido cancelado no Stripe não altera estoque

### Riscos

| Risco | Mitigação |
|-------|-----------|
| Produto esgota entre carrinho e checkout | Revalidar estoque no momento de criar o pedido |
| Pedido criado sem pagamento confirmado | Manter status "pendente" até webhook do Stripe confirmar |

### PRD coberto

- Seção 4.4 — Checkout (completo)
- Seção 4.2 — Histórico de pedidos e detalhe do pedido

---

## Fase 4 — Pagamentos (Stripe)

**Status:** A fazer
**Objetivo:** Integrar o Stripe como meio de pagamento, garantindo que o pedido só seja confirmado após pagamento real, com total segurança nos dados do cartão.

**Depende de:** Fase 3 (pedidos criados)

### O que será entregue

- Geração de sessão de checkout no Stripe ao confirmar pedido
- Redirecionamento seguro para a página de pagamento do Stripe
- Recebimento do webhook do Stripe para confirmação de pagamento
- Atualização automática do pedido para "Pago" após confirmação
- Decremento do estoque somente após pagamento confirmado
- Tratamento de pagamento cancelado (pedido permanece "pendente" ou "cancelado")

### Regras de negócio cobertas

- **RN03** — O pedido só muda para "Pago" após confirmação real do Stripe
- **RN04** — Estoque decrementado somente após pagamento confirmado
- **RN05** — Cancelamento no Stripe não altera estoque
- **RN08** — Preços sempre em BRL (R$)

### Riscos

| Risco | Mitigação |
|-------|-----------|
| Webhook do Stripe não chega | Implementar retry automático e reconciliação manual |
| Venda acima do estoque | Validar estoque no webhook antes de decrementar |
| Fraude em pagamentos | Usar Stripe Radar (proteção antifraude nativa) |
| Indisponibilidade do Stripe | Monitorar status do Stripe; exibir mensagem ao cliente |

### PRD coberto

- Seção 4.5 — Pagamento via Stripe (completo)

---

## Fase 5 — Notificações por Email

**Status:** A fazer
**Objetivo:** Comunicar os clientes nos momentos mais importantes da jornada de compra, aumentando confiança e reduzindo fricção.

**Depende de:** Fase 1 (cadastro/auth), Fase 4 (pagamento confirmado)
**Pode rodar em paralelo com:** Fase 6

### O que será entregue

- Email de boas-vindas ao criar conta
- Email com link de redefinição de senha
- Email de confirmação de pedido (após pagamento aprovado pelo Stripe)
- Email de atualização de status (quando pedido for enviado ou entregue)

### Regras de negócio cobertas

- **RN02** — Suporte ao fluxo de recuperação de senha (complementa Fase 1)

### Riscos

| Risco | Mitigação |
|-------|-----------|
| Email de confirmação não disparado | Usar eventos assíncronos; garantir que o webhook Stripe sempre dispara o email |
| Emails caindo em spam | Configurar SPF/DKIM; usar provedor confiável (ex: SendGrid, SES) |

### PRD coberto

- Seção 4.7 — Notificações por Email (completo)

---

## Fase 6 — Área Administrativa

**Status:** A fazer
**Objetivo:** Dar ao gestor da loja visibilidade e controle sobre pedidos, clientes e operações do dia a dia.

**Depende de:** Fase 3 (pedidos existentes)
**Pode rodar em paralelo com:** Fase 5

### O que será entregue

- Listagem de pedidos com filtros por status e data
- Visualização do detalhe de cada pedido (itens, cliente, endereço, valor)
- Atualização manual do status do pedido (pago → enviado → entregue)
- Visualização da lista de clientes cadastrados
- Dashboard com métricas básicas (pedidos recentes, total do dia)

> **Nota:** Gestão de produtos e categorias já foi entregue na Fase 0.

### PRD coberto

- Seção 4.6 — Área Administrativa (completo)

---

## Fase 7 — Qualidade, Segurança & Produção

**Status:** A fazer
**Objetivo:** Garantir que o produto está pronto para uso real, com qualidade, segurança e performance adequadas.

**Depende de:** Fases 4, 5, 6 (produto funcionalmente completo)

### O que será entregue

- Testes end-to-end das três jornadas principais do PRD (primeira compra, compra recorrente, gestão pelo admin)
- Proteção contra abuso: rate limiting nas rotas públicas e de pagamento
- Configuração de CORS para o domínio de produção
- Segurança de variáveis de ambiente (nenhum segredo no código)
- Otimizações de performance: índices no banco, queries revisadas
- Documentação da API (Swagger/OpenAPI) para integração com frontend

### Riscos

| Risco | Mitigação |
|-------|-----------|
| Segredos expostos no código | Revisão de segurança antes do deploy; uso de .env + secrets manager |
| Performance degradada sob carga | Testes de carga antes do go-live |

---

## Jornadas vs Fases

| Jornada (PRD seção 5) | Fases necessárias |
|-----------------------|---------------------|
| Jornada 1 — Primeira compra | Fases 0, 1, 2, 3, 4, 5 |
| Jornada 2 — Compra recorrente | Fases 0, 1, 2, 3, 4 |
| Jornada 3 — Gestão pelo administrador | Fases 0, 1, 3, 6 |

---

## Mapeamento Completo: PRD → Fases

| Seção PRD | Funcionalidade | Fase |
|-----------|---------------|--------|
| 4.1 | Catálogo (listagem, busca, filtros, paginação, estoque) | Fase 0 ✅ |
| 4.2 | Conta do cliente (cadastro, login, perfil, endereços) | Fase 1 |
| 4.2 | Histórico e detalhe de pedidos | Fase 3 |
| 4.3 | Carrinho de compras | Fase 2 |
| 4.4 | Checkout (endereço, frete, resumo, confirmação) | Fase 3 |
| 4.5 | Pagamento via Stripe + webhook | Fase 4 |
| 4.6 | Gestão de produtos e categorias | Fase 0 ✅ |
| 4.6 | Gestão de pedidos, clientes, dashboard | Fase 6 |
| 4.7 | Notificações por email | Fase 5 |

---

## Regras de Negócio por Fase

| Regra | Descrição resumida | Fase |
|-------|--------------------|--------|
| RN01 | Não comprar produto sem estoque | Fase 2, 3 |
| RN02 | Checkout exige autenticação | Fase 1, 3 |
| RN03 | Pedido "Pago" só após webhook Stripe | Fase 4 |
| RN04 | Estoque decrementado após pagamento | Fase 4 |
| RN05 | Cancelamento Stripe não altera estoque | Fase 4 |
| RN06 | Carrinho de visitante migra ao login | Fase 2 |
| RN07 | Produto deve ter ao menos uma imagem | Fase 0 ✅ |
| RN08 | Preços sempre em BRL (R$) | Fase 4 |
| RN09 | Quantidade mínima no carrinho é 1 | Fase 2 |
| RN10 | Não adicionar mais que o estoque ao carrinho | Fase 2 |
