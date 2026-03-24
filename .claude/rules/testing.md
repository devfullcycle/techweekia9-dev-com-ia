---
paths:
  - "src/**/*.spec.ts"
  - "src/**/*.int.spec.ts"
  - "test/**/*.e2e-spec.ts"
---

## Testing Strategy

Every feature must include tests. No feature is complete without tests. Follow this testing pyramid:

### Unit Tests (`*.spec.ts`)

Unit tests validate behavior in isolation. Mock **only** external dependencies — those that cross process or network boundaries (database, HTTP clients, file system, message brokers, etc.). Internal structures such as domain objects, helpers, and utilities can be instantiated directly without mocking.

- **Controllers**: Mock the service layer. Verify that the controller delegates correctly, validates inputs, and returns the proper HTTP responses and status codes.
- **Services**: Mock repositories and any external dependency. Test business logic and edge cases in isolation.
- **Other structures** (guards, pipes, interceptors, etc.): Instantiate directly and test loading and behavior.
- Always verify that the module compiles and all dependencies resolve (DI wiring).

### Integration Tests (`*.int.spec.ts`)

Use integration tests for any project component that depends on **local infrastructure** (database, cache, file system, message brokers, or any other service running alongside the application). Run them inside Docker against real instances — never mock local infrastructure.

- Don't need integration tests for typeorm repositories, unless they are custom repositories. TypeORM already has its own integration tests, so we don't need to test TypeORM, just our custom code.
- If a service or other project artifact has any logic that depends on local infrastructure, such as database access, then it should have integration tests to validate that logic against the real infrastructure. For example, if a service has a function that saves data to the database and then does something based on the result, that function should be covered by an integration test.


**Third-party HTTP APIs (Stripe, payment gateways, external services) must always be mocked** — never call them directly in tests. Doing so introduces real side effects (charges, rate limits), creates external service dependencies, and makes tests fragile and environment-dependent.

### E2E Tests (`*.e2e-spec.ts`)

E2E tests validate the system end-to-end through the HTTP layer. They exercise the full request lifecycle: HTTP request → controller → service → database → HTTP response.

- Prepare all required database state before each test.
- Issue the necessary HTTP calls in sequence when the scenario requires it.
- Assert HTTP status codes, response bodies, error payloads, and persisted data.
- Run inside Docker against real infrastructure.

---

## Test Design Principles

Tests are not just a safety net — they **discover bugs, validate behavior, document how things work, and expose edge cases**. Design tests with this intent in mind:

- **One scenario per test**: each `it`/`test` block must validate a single, well-defined scenario. Never assert multiple unrelated behaviors in the same test.
- **Descriptive names**: the test name must communicate the scenario and expected outcome clearly (e.g., `should return 404 when product does not exist`).
- **Cover more than the happy path**: always include tests for invalid inputs, boundary values, missing data, unauthorized access, and other edge cases.
- **Avoid linear test scripts**: do not write tests that simply walk through a feature step by step. Think about what can go wrong, what invariants must hold, and what behaviors need documentation.
- **Independent tests**: each test must set up its own state and must not rely on the execution order or side effects of other tests.
- **Certain components require both unit and integration tests**: if a service or other component has logic that depends on local infrastructure (such as database access), it should have unit tests for the isolated logic and integration tests to validate behavior with the real infrastructure. For example, a service that saves data to the database and then does something based on the result should have unit tests for the isolated logic and integration tests to validate behavior with the real database.