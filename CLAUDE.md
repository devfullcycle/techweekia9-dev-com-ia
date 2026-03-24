# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**FullCycle Mercadinho** — a B2C e-commerce API built with NestJS 11 and TypeScript. The product is an online retail store with Stripe payments, targeting the Brazilian market (BRL currency). See `docs/PRD.md` for the full product requirements document.

## Commands

**All project and database commands MUST be executed inside the Docker containers.** Never run `npm`, `npx`, `node`, or `psql` commands directly on the host.

```bash
# Execute commands inside the API container
docker compose exec nestjs-api <command>

# Install dependencies
docker compose exec nestjs-api npm install

# Development (watch mode)
docker compose exec nestjs-api npm run start:dev

# Build
docker compose exec nestjs-api npm run build

# Lint (auto-fix)
docker compose exec nestjs-api npm run lint

# Format
docker compose exec nestjs-api npm run format

# Unit tests (rootDir is src/, matches *.spec.ts)
docker compose exec nestjs-api npm test

# Run a single unit test
docker compose exec nestjs-api npx jest --testPathPattern=<pattern>

# E2E tests (config at test/jest-e2e.json, matches *.e2e-spec.ts)
docker compose exec nestjs-api npm run test:e2e

# Test coverage
docker compose exec nestjs-api npm run test:cov

# TypeORM migrations (uses ts-node + register script for nodenext resolution)
docker compose exec nestjs-api npx ts-node -r ./scripts/register-ts-paths.cjs -r tsconfig-paths/register node_modules/typeorm/cli.js migration:generate src/migrations/<MigrationName> -d src/data-source.ts
docker compose exec nestjs-api npx ts-node -r ./scripts/register-ts-paths.cjs -r tsconfig-paths/register node_modules/typeorm/cli.js migration:run -d src/data-source.ts

# PostgreSQL access
docker compose exec db psql -U fullcycle -d fullcycle
```

## Docker Development

The project uses Docker Compose (`compose.yaml`) with two services:
- **nestjs-api**: Node 25.6, mounts the project directory into `/home/node/app`, exposed on port 3000
- **db**: PostgreSQL 16 (database: `fullcycle`, user: `fullcycle`, password: `fullcycle`)

The dev container (`Dockerfile.dev`) runs as the `node` user and keeps the container alive with `tail -f /dev/null` — you exec into it to run commands.

## Architecture

### Layered Architecture (MVC)

Standard NestJS scaffold. Follow the layered architecture pattern with clear separation of concerns:
- **Controllers**: Handle HTTP requests, delegate to services, return responses. No business logic
- **Services**: Contain business logic, interact with repositories, perform operations. No HTTP or database code
- **Repositories**: Handle database interactions via TypeORM. No business logic
- **Modules**: Group related controllers, services, and repositories. No logic should break these boundaries. For example, controllers should never call repositories directly or contain business logic.

### Design Patterns

When implementing classes, watch for repetitive patterns and verbose code. Apply design patterns (Strategy, Factory, Builder, etc.) where they reduce duplication and improve clarity. Avoid premature abstraction — apply patterns only when the complexity justifies them.

### TypeScript

Always use TypeScript in strict mode. TypeScript is configured with `nodenext` module resolution, ES2023 target, and decorator metadata enabled (`emitDecoratorMetadata`/`experimentalDecorators`). The build excludes test files via `tsconfig.build.json`.

## REST API

This project is a REST API. Every endpoint must follow REST best practices: proper HTTP methods, precise status codes, consistent error payloads, input validation via DTOs, and pagination on list endpoints. 

## Testing

Every feature must include tests. No feature is complete without corresponding tests.

## Database & Migrations

The project uses TypeORM with PostgreSQL. Although `synchronize: true` is enabled for convenience during development, **every schema change that introduces or modifies entities must also have a corresponding migration file**. This ensures the schema can be reproduced reliably in any environment.

Workflow:
1. Create/modify the TypeORM entity.
2. Generate a migration using the command above.
3. Review the generated migration.
4. Run it using the command above.

## Documentation Validation

Use the **context7** MCP tool to look up and validate NestJS, TypeORM, class-validator, and other library APIs before implementing structures. This ensures implementations follow current library conventions and avoid deprecated patterns.

## Code Style

- **ESLint**: Flat config (`eslint.config.mjs`) with `typescript-eslint` recommended + type-checked rules, Prettier integration. `no-explicit-any` is off; `no-floating-promises` and `no-unsafe-argument` are warnings.
- **Prettier**: Single quotes, trailing commas everywhere, auto line endings.