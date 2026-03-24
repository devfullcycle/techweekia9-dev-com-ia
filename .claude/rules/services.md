---
paths:
  - "src/**/*.service.ts"
---

## Services

Services contain all business logic and are HTTP-agnostic. A service **must not** import or use any HTTP concept — no `Request`/`Response` objects, no `HttpException` or HTTP status codes, no header manipulation. Services throw domain-specific errors (custom exception classes) that controllers or exception filters map to HTTP responses. This ensures services are reusable by any client (CLI, queue worker, gRPC, etc.).

## Unit Tests for Services

Test business logic in isolation. Mock repositories and external dependencies.
