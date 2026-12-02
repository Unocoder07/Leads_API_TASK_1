# White & Gold AI Solutions — Leads API

Secure backend-only REST API for Greater Toronto Area real-estate leads. Built with **Next.js App Router**, **TypeScript**, **Prisma**, **Supabase PostgreSQL**, **Zod**, and **libphonenumber-js**.

Interactive docs: [`/api-docs`](/api-docs) (Swagger UI) · OpenAPI JSON: [`/api/openapi`](/api/openapi)

## Setup

```bash
npm install
cp .env.example .env
# Fill DATABASE_URL, DIRECT_URL, API_KEY, and PORT
npx prisma migrate deploy
npm run dev
```

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Runtime Postgres URL (Supabase pooled URL on Vercel) |
| `DIRECT_URL` | Direct Postgres URL for Prisma migrations |
| `API_KEY` | Shared secret required in `x-api-key` on every API request |
| `PORT` | Local port for `npm run dev` and `npm start` (default `3000`) |

Get connection strings from your [Supabase](https://supabase.com) project → **Project Settings → Database**.

## Tests

```bash
npm test
```

Unit + integration tests use Vitest. Service/route tests mock Prisma so they never touch a production database.

## Endpoints

All routes require header: `x-api-key: <API_KEY>`

### `POST /api/leads` — create (always `status: new`)

```bash
curl -s -X POST http://localhost:3000/api/leads \
  -H "content-type: application/json" \
  -H "x-api-key: $API_KEY" \
  -d '{"name":"Rahul Sharma","phone":"+1 (416) 234-5678","source":"website","budget":750000}'
```

### `GET /api/leads` — list / filter / paginate

Query: `status`, `source`, `page` (default 1), `limit` (default 20, max 100). Filtering and pagination run in PostgreSQL.

### `GET /api/leads/:id` — detail + notes (oldest → newest)

### `PATCH /api/leads/:id` — status and/or append note

```json
{ "status": "contacted", "note": "Called customer." }
```

## Policies

**Duplicates:** phone is normalized to Canadian E.164, then treated as unique. Same number in different formats → `409 DUPLICATE_LEAD`. Assumption: one lead per phone (not a full contact + enquiry model).

**Status transitions:**

| From | To |
|---|---|
| `new` | `contacted` |
| `contacted` | `qualified`, `closed_lost` |
| `qualified` | `closed_won`, `closed_lost` |
| `closed_*` | terminal (notes still allowed) |

Invalid transition → `409 INVALID_STATUS_TRANSITION`. Same-status PATCH is a no-op.

**Errors:** `{ "success": false, "error": { "code", "message", "details?" } }`  
Optional fields omitted on create are returned as `null`.

## Deploy

1. Push to a public GitHub repo.
2. Create a Supabase project; run `npx prisma migrate deploy`.
3. Import into Vercel; set `DATABASE_URL`, `DIRECT_URL`, `API_KEY`.
4. Set build command to include Prisma generate (default `npm run build` does this).

**Live URL:** _add after Vercel deploy_  
Share the evaluator API key privately — never commit it.

## Intentionally out of scope

Frontend CRM, auth users/JWT/RBAC, notifications, lead deletion, AI scoring.

## AI usage note

Cursor (Composer) was used to scaffold modules from `IMPLEMENTATION.md`. One real correction: the first Prisma install pulled a Prisma 8 release candidate that conflicted with Vitest peer deps; packages were pinned to Prisma 6 + Vitest 3 after verifying versions. Zod 4 also uses `z.email()` / slightly different issue shapes than older Zod 3 examples — validators were adjusted against the installed API, not tutorial snippets.
