# Problem 5: A Crude Server

A production-style RESTful CRUD API built with **Express.js**, **TypeScript**, and **SQLite**.

## Tech Stack

| Layer       | Technology                          |
| ----------- | ----------------------------------- |
| Runtime     | Node.js (≥ 18)                      |
| Language    | TypeScript 5 (strict mode)          |
| Framework   | Express.js 4                        |
| Database    | SQLite 3 (via `better-sqlite3`)     |
| Testing     | Jest + Supertest                    |
| Dev tools   | `ts-node`, `nodemon`                |

## Prerequisites

- **Node.js** ≥ 18 and **npm** installed

## Getting Started

```bash
# 1. Install dependencies
npm install

# 2. Run in development mode (auto-reload)
npm run dev

# 3. Or build & run production
npm run build
npm start

# 4. Run tests
npm test

# 5. Type-check without emitting
npm run typecheck
```

The server starts at **http://localhost:3000** by default.
Set the `PORT` environment variable to change it: `PORT=8080 npm run dev`.

The SQLite database file is created automatically at `data/app.db` on first run.

---

## API Endpoints

| Method | Endpoint           | Description                          |
| ------ | ------------------ | ------------------------------------ |
| GET    | `/health`          | Health check (uptime)                |
| GET    | `/`                | API info & endpoint list             |
| POST   | `/resources`       | Create a new resource                |
| GET    | `/resources`       | List resources (filtered, paginated) |
| GET    | `/resources/:id`   | Get a single resource                |
| PUT    | `/resources/:id`   | Update a resource                    |
| DELETE | `/resources/:id`   | Delete a resource                    |

---

## Usage Examples (cURL)

### Create a resource

```bash
curl -X POST http://localhost:3000/resources \
  -H "Content-Type: application/json" \
  -d '{"name": "My Resource", "description": "A sample resource", "category": "demo"}'
```

**Response** (201):
```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "name": "My Resource",
    "description": "A sample resource",
    "category": "demo",
    "status": "active",
    "created_at": "2026-02-27T12:00:00.000Z",
    "updated_at": "2026-02-27T12:00:00.000Z"
  }
}
```

### List resources with filters

```bash
# Basic listing
curl http://localhost:3000/resources

# With filters, search, sorting, pagination
curl "http://localhost:3000/resources?status=active&category=demo&search=sample&page=1&limit=5&sort_by=name&sort_order=asc"
```

**Query Parameters:**

| Param        | Type   | Default      | Description                            |
| ------------ | ------ | ------------ | -------------------------------------- |
| `status`     | string | —            | Filter by status (`active` / `inactive` / `archived`) |
| `category`   | string | —            | Filter by category                     |
| `search`     | string | —            | Search in name & description           |
| `page`       | number | 1            | Page number                            |
| `limit`      | number | 10 (max 100) | Items per page                         |
| `sort_by`    | string | `created_at` | `name`, `created_at`, or `updated_at`  |
| `sort_order` | string | `desc`       | `asc` or `desc`                        |

### Get / Update / Delete

```bash
# Get
curl http://localhost:3000/resources/<id>

# Update (partial)
curl -X PUT http://localhost:3000/resources/<id> \
  -H "Content-Type: application/json" \
  -d '{"name": "Updated Name", "status": "inactive"}'

# Delete
curl -X DELETE http://localhost:3000/resources/<id>
```

### Error Response Format

All errors follow a consistent structure:

```json
{
  "success": false,
  "error": "Validation failed: body.name is required"
}
```

| Status | Meaning                  |
| ------ | ------------------------ |
| 400    | Validation error         |
| 404    | Resource not found       |
| 500    | Internal server error    |

---

## Project Structure

```
problem5/
├── src/
│   ├── app.ts                    # Express app entry point
│   ├── config.ts                 # Centralized configuration
│   ├── logger.ts                 # Structured logger
│   ├── errors.ts                 # Custom AppError class
│   ├── database.ts               # SQLite setup, connection, test factory
│   ├── types.ts                  # TypeScript interfaces
│   ├── resource.service.ts       # Business logic (CRUD)
│   ├── resource.routes.ts        # Route definitions (clean, declarative)
│   ├── middleware/
│   │   ├── async-handler.ts      # Async error wrapper
│   │   ├── error-handler.ts      # Global error handler
│   │   ├── request-logger.ts     # HTTP request/response logging
│   │   └── validate.ts           # Schema-based input validation
│   └── __tests__/
│       └── resource.test.ts      # Integration tests (19 test cases)
├── jest.config.js
├── tsconfig.json
├── package.json
└── README.md
```

---

## Architecture & Design Decisions

### Layered Architecture

```
Routes ──▶ Validation ──▶ Service ──▶ Database
   │                         │
   └──── Error Handler ◄────┘
```

- **Routes** define endpoints, apply validation middleware, and delegate to the service.
- **Validation middleware** runs schema-based checks on `body`/`query` before the handler runs — keeps routes clean.
- **Service layer** contains all business logic and database interactions. Throws `AppError` on failures.
- **Global error handler** catches all errors (both `AppError` and unexpected) and sends consistent JSON responses.
- **Async handler** wrapper ensures promise rejections in async routes are caught (Express doesn't do this natively in v4).

### Key Design Choices

| Decision | Rationale |
| --- | --- |
| **SQLite** | Zero-config, file-based, perfect for a demo. Replace the database module to swap to PostgreSQL/MySQL. |
| **Service pattern** | Separates business logic from HTTP layer. Makes the service independently testable. |
| **Named SQL parameters** (`@param`) | More readable and less error-prone than positional `?` placeholders. |
| **Custom `AppError`** | Distinguishes operational errors (safe to expose) from unexpected bugs. Static factories like `AppError.notFound()` for readability. |
| **Schema-based validation** | Declarative validation rules co-located with route definitions. Easily extensible. |
| **In-memory test database** | `getTestDatabase()` creates a fresh SQLite `:memory:` DB for tests — fast, isolated, no cleanup needed. |
| **`require.main` guard** | `app.listen()` only runs when app.ts is executed directly, not when imported by tests. |
| **WAL mode + indexes** | WAL enables concurrent reads. Indexes on `status`, `category`, `name` speed up filtered queries. |
| **CHECK constraint** | Database-level enforcement of valid `status` values (`active`, `inactive`, `archived`). |
