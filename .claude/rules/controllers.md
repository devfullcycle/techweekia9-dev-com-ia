---
paths: 
  - src/**/*.controller.ts
---

## Controllers

Controllers are thin HTTP intermediaries. They handle request parsing, input validation (via DTOs/pipes), HTTP status codes, and response shaping. They delegate all business logic to services. Controllers are the only layer that knows about HTTP (request, response, headers, status codes).

## REST API Best Practices

Every endpoint must follow these conventions:

- **URL design**: Use plural nouns for resources (`/products`, `/orders`). Nest sub-resources logically (`/orders/:id/items`). Avoid verbs in URLs.
- **HTTP methods**: `GET` (read), `POST` (create), `PUT` (full replace), `PATCH` (partial update), `DELETE` (remove). Use them semantically.
- **Status codes**: Use precise codes — `201 Created` for POST success, `204 No Content` for DELETE, `400 Bad Request` for validation errors, `404 Not Found`, `409 Conflict`, `422 Unprocessable Entity`, etc. Never return `200` for everything.
- **Input validation**: All incoming data must be validated using class-validator DTOs with NestJS `ValidationPipe`. Never trust raw input.
- **Error responses**: Return consistent error payloads with `statusCode`, `message`, and `error` fields. Use NestJS exception filters for centralized error handling.
- **Headers**: Set appropriate `Content-Type`, handle `Accept` headers. Use pagination headers or envelope when listing resources.
- **Pagination**: List endpoints must support pagination (`limit`/`offset` or cursor-based).

## Unit Tests for Controllers

Test that controllers delegate correctly to services, validate inputs, and return proper HTTP responses/status codes. Mock the service layer.
