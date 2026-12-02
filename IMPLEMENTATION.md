# Cursor Implementation Brief — White & Gold AI Solutions: Leads API

> **Purpose:** This document is the implementation specification for building the hiring assessment project. Read it fully before coding. Treat the assessment requirements as mandatory. Treat the clearly labelled recommendations and assumptions below as the chosen implementation decisions for this submission.
>
> **Source:** *White & Gold AI Solutions — Software Developer Assessment: Task 1 (Leads API)*, dated November 29, 2026 (4 pages).

---

## 0. Instructions to Cursor

Build the application described in this document in the currently opened workspace.

Before making changes:

1. Inspect the existing workspace, package manager, source files, and Git status.
2. If this workspace already contains a project, preserve its existing structure and useful code. Do not replace or delete files without a reason.
3. If the workspace is empty, scaffold a new Next.js App Router project with TypeScript.
4. Implement the project in small, coherent steps. Keep the application runnable after each major step.
5. Do not invent requirements or add features outside the defined scope.
6. Use current, mutually compatible stable package versions and their current APIs. Do not copy deprecated examples from old tutorials.
7. Do not claim that a command, test, migration, deployment, or API request succeeded unless you actually ran it and observed success.
8. If a required external credential or account is unavailable, finish the code and configuration that can be completed locally, then clearly tell the developer exactly which manual setup remains.
9. Do not place real secrets in source code, tests, documentation, terminal output, screenshots, or Git history.
10. Do not make up an AI-generated mistake for the README/video. Record a real issue encountered during development and explain how it was checked and corrected.

At the end, provide:

- A concise summary of what was implemented.
- The final project tree.
- Commands to install, configure, migrate, run, and test the project.
- Any checks actually executed and their results.
- Any remaining manual steps for Supabase, Vercel, GitHub, or video submission.
- Any assumptions or deviations from this specification.

Do not stop after generating a plan. Implement the working project.

---

## 1. Project objective

Build and deploy a small, secure REST API for a real estate agency operating in the Greater Toronto Area (GTA), Canada.

The agency receives leads from multiple channels:

- Website
- Instagram
- Facebook advertisements
- Phone calls
- Referrals

The API centralizes those leads in a Supabase PostgreSQL database. External systems can create leads. Agents or other authorized clients can list and filter leads, retrieve an individual lead, update its status, and append notes.

This is a **backend-only assessment**. Do not build a frontend, CRM dashboard, login page, or property-management interface.

### Main evaluation goals

The implementation must demonstrate:

- Correct REST endpoint behavior.
- Input validation and handling of inconsistent real-world phone formats.
- A clearly explained duplicate-lead policy.
- Sensible lead-status transition rules.
- Database integrity and useful indexes.
- API-key authentication on every API request.
- Pagination and filtering at the database level.
- Automated positive and negative tests.
- Safe handling of secrets.
- Clear README documentation and a short technical walkthrough.

The assessment estimates approximately 3–4 hours of focused work. Prioritize a clean, working core rather than unnecessary features.

---

## 2. Chosen technology stack

Use this stack unless the existing workspace makes it impractical:

| Concern | Choice |
|---|---|
| Language | TypeScript |
| Framework | Next.js App Router Route Handlers |
| Runtime | Node.js runtime on Vercel; do not use the Edge Runtime for Prisma handlers |
| Database | Supabase PostgreSQL |
| ORM | Prisma |
| Request validation | Zod |
| Canadian phone parsing | `libphonenumber-js` |
| Automated tests | Vitest; add a small HTTP/API test layer appropriate to the implementation |
| API inspection | Postman or curl |
| Deployment | Vercel |
| Source control | Public GitHub repository |

Use a modular monolith. Do not split the application into microservices.

### Architecture rules

- Keep route handlers thin. They should parse the request, authenticate it, validate input, call a service, and return a response.
- Put business logic in service modules, not directly inside route handlers.
- Put Prisma client initialization in one shared module so serverless requests do not create unnecessary Prisma clients during development/runtime reuse.
- Keep request validation schemas separate from database models.
- Keep phone normalization and status-transition logic in small, independently testable modules.
- Use Prisma queries/transactions for database access. Do not concatenate SQL using user input.
- Do not expose Prisma, database credentials, or the API key to browser code.
- Explicitly use the Node.js runtime for route handlers that use Prisma.

### Suggested project structure

Adapt this structure to the workspace if it already has a reasonable organization:

```text
.
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── src/
│   ├── app/
│   │   └── api/
│   │       └── leads/
│   │           ├── route.ts             # POST /api/leads, GET /api/leads
│   │           └── [id]/
│   │               └── route.ts         # GET /api/leads/:id, PATCH /api/leads/:id
│   ├── lib/
│   │   ├── auth/
│   │   │   └── api-key.ts
│   │   ├── db/
│   │   │   └── prisma.ts
│   │   ├── errors/
│   │   │   └── api-error.ts
│   │   ├── http/
│   │   │   └── response.ts
│   │   ├── phone/
│   │   │   └── normalize-canadian-phone.ts
│   │   ├── services/
│   │   │   └── leads.service.ts
│   │   └── validation/
│   │       └── leads.schemas.ts
│   └── tests/
│       ├── unit/
│       └── integration/
├── .env.example
├── .gitignore
├── README.md
├── package.json
└── tsconfig.json
```

Do not create empty placeholder modules just to match this tree. Every module should have a clear purpose.

---

## 3. Domain model and allowed values

### Lead fields

The API manages the following fields:

| Field | Required on create | Type / rule | Ownership |
|---|---:|---|---|
| `id` | No | UUID | Generated by the API/database |
| `name` | Yes | Non-empty full name | Client supplies |
| `phone` | Yes | Valid Canadian phone number; normalized before storage | Client supplies; API normalizes |
| `email` | No | Valid email when supplied | Client supplies |
| `source` | Yes | One of the allowed source values | Client supplies |
| `budget` | No | Non-negative number in CAD | Client supplies |
| `looking_for` | No | Free-text property requirement | Client supplies |
| `status` | No | Allowed status; new leads always start as `new` | API controls |
| `notes` | No | A history of agent notes | Appended through PATCH |
| `created_at` | No | UTC timestamp | API/database controls |
| `updated_at` | No | UTC timestamp | API/database controls |

### Allowed source values

The `source` value must be one of these exact logical values:

```text
website
instagram
facebook
phone
referral
```

Trim whitespace and normalize source input to lowercase before validation if appropriate. Do not accept arbitrary source strings.

### Allowed status values

```text
new
contacted
qualified
closed_won
closed_lost
```

A lead created through `POST /api/leads` must always start with `new`. A caller must not be able to set `status` during creation.

### Field validation recommendations

Use these bounds consistently in Zod and database constraints where practical:

- `name`: trim whitespace; required; 1–200 characters after trimming.
- `phone`: trim whitespace; parse as a Canadian number; store in E.164 format.
- `email`: optional; trim and lowercase; maximum 254 characters; validate format when non-empty. Treat omitted, `null`, or whitespace-only input as no email (`null`) if implemented consistently.
- `source`: required; one of the five allowed values.
- `budget`: optional; finite number; must be greater than or equal to zero; store with two decimal places in CAD. Reject strings, `NaN`, infinity, and negative values.
- `looking_for`: optional string; trim whitespace; maximum 2,000 characters. Normalize blank input to `null`.
- `note` on PATCH: when present, trim whitespace; must not be empty; maximum 5,000 characters.
- Reject unknown request-body fields instead of silently accepting misspelled or unsupported fields.

Do not accept client-supplied `id`, `status`, `created_at`, or `updated_at` in the create request.

---

## 4. Canadian phone-number handling

Phone normalization is a core requirement because the assessment explicitly says leads may arrive in many different formats.

### Required behavior

Accept common representations of the same valid Canadian phone number, such as:

```text
+1 (416) 234-5678
416-234-5678
416 234 5678
4162345678
1-416-234-5678
```

Normalize accepted values to E.164 before storing. For the example above, the normalized value is:

```text
+14162345678
```

### Implementation

- Use `libphonenumber-js` rather than writing a custom regular expression as the only phone validator.
- For numbers without a country prefix, parse using `CA` as the default country.
- Require the parsed number to be valid and Canadian (`country === 'CA'`) before accepting it. Remember that `+1` is shared by Canada and the United States; `+1` alone does not prove that a number is Canadian.
- Store only the normalized E.164 phone value in the database.
- Reject invalid, incomplete, unsupported, or non-Canadian numbers with a `400 Bad Request` response.
- Do not store the original unnormalized phone as the unique key.

Write unit tests for multiple formatting variations, invalid numbers, and non-Canadian numbers.

---

## 5. Duplicate-lead policy

The assessment asks the candidate to decide what should happen when the same person submits more than once. Use the following explicit policy for this implementation.

### Chosen policy

1. Normalize the phone number first.
2. Treat the normalized phone number as the duplicate-detection key.
3. Allow only one lead record per normalized phone number across the entire system.
4. If a lead with that phone already exists, do not create another row and do not silently overwrite the existing lead.
5. Return `409 Conflict` with a stable error code such as `DUPLICATE_LEAD`.
6. Add a PostgreSQL unique constraint/index on `leads.phone` so simultaneous requests cannot bypass duplicate detection.

Example: `+1 (416) 234-5678` and `4162345678` must resolve to the same stored phone value and therefore must not create two lead rows.

### Why this policy

It prevents the same contact from appearing multiple times because of formatting differences or submissions through different channels. Returning a conflict rather than merging automatically avoids accidentally replacing an agent's notes, status, or original lead information.

### Important assumption

This assessment implementation assumes one lead per normalized phone number. A real CRM might allow one person to create multiple enquiries and would therefore separate a customer/contact table from individual enquiries. Do not build that larger model for this assessment; document the simplification in the README.

---

## 6. Lead-status transition policy

The assessment supplies the allowed status values but asks the candidate to decide which transitions make sense. Implement and document this state machine:

| Current status | Allowed next status |
|---|---|
| `new` | `contacted` |
| `contacted` | `qualified`, `closed_lost` |
| `qualified` | `closed_won`, `closed_lost` |
| `closed_won` | No further status transition |
| `closed_lost` | No further status transition |

Rules:

- New leads are always created with `new`.
- A request that uses an unknown status is a validation error (`400`).
- A request that uses a known status but violates the transition table is a state conflict (`409`).
- Closed statuses are terminal. Reopening a closed lead is not supported in this assessment.
- Sending the lead's existing status again may be treated as an idempotent no-op.
- Adding a note is allowed even when a lead is closed; status finality must not prevent agents from recording later information.
- If a PATCH request contains both a status change and a note, process them atomically. If the status transition is invalid, do not append the note.

Put the transition map in a dedicated module and test every allowed and disallowed transition.

---

## 7. Database design

Use Supabase PostgreSQL. The recommended design has two tables because notes are appended over time and should not overwrite one another.

### Table: `leads`

| Column | Suggested PostgreSQL type | Rules |
|---|---|---|
| `id` | `UUID` | Primary key; generated by API/ORM |
| `name` | `VARCHAR(200)` | `NOT NULL`; non-empty after trimming |
| `phone` | `VARCHAR(16)` | `NOT NULL`; unique; normalized E.164 |
| `email` | `VARCHAR(254)` | Nullable |
| `source` | `VARCHAR(20)` | `NOT NULL`; CHECK constraint for allowed sources |
| `budget` | `NUMERIC(12,2)` | Nullable; CHECK `budget >= 0` when present |
| `looking_for` | `TEXT` | Nullable |
| `status` | `VARCHAR(20)` | `NOT NULL`; default `new`; CHECK constraint for allowed statuses |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`; default current timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL`; maintained by application/ORM on updates |

### Table: `lead_notes`

| Column | Suggested PostgreSQL type | Rules |
|---|---|---|
| `id` | `UUID` | Primary key |
| `lead_id` | `UUID` | `NOT NULL`; foreign key to `leads.id` |
| `note` | `TEXT` | `NOT NULL`; non-empty after trimming |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`; default current timestamp |

Relationship:

```text
leads.id 1 -------- many lead_notes.lead_id
```

Deleting a lead should cascade-delete its notes at the database relationship level. There is no delete endpoint in this assessment; cascade behavior simply keeps the schema relationally consistent.

### Required indexes and constraints

Create at least:

- Primary key on `leads.id`.
- Unique constraint on normalized `leads.phone`.
- CHECK constraint for the allowed `source` values.
- CHECK constraint for the allowed `status` values.
- CHECK constraint that `budget` is non-negative when not null.
- Foreign key from `lead_notes.lead_id` to `leads.id`, with `ON DELETE CASCADE`.
- Index supporting status-filtered lists and newest-first ordering, for example `(status, created_at DESC)`.
- Index supporting source-filtered lists and newest-first ordering, for example `(source, created_at DESC)`.
- Index on `created_at DESC` for the unfiltered default list, if the query planner benefits from it.

Avoid adding indexes that are not used by the API.

### Prisma and SQL migration requirements

- Define the models and relation in `prisma/schema.prisma`.
- Use Prisma migrations; do not rely only on `prisma db push` for the submitted project.
- Prisma schema types do not express every PostgreSQL CHECK constraint. Add the required CHECK constraints through the generated SQL migration and verify that the migration contains them.
- Commit the migration SQL to GitHub.
- Ensure the database schema created by the migration matches the Prisma schema.
- Use a numeric/decimal database type for `budget`, then serialize it as a JSON number in API responses.

### RLS / data access decision

The assessment requires Supabase as the database and requires API-key authentication. It does not mandate a particular Supabase Row Level Security policy.

For this implementation, access PostgreSQL only from the server-side Next.js API using server-only database credentials. Do not use the Supabase browser/anon client to read or write these tables. Do not expose database credentials to the browser. If RLS is enabled, verify that the server's database role can perform the intended queries and document the policy; do not add policies that accidentally block the API.

---

## 8. API authentication

Every request to the API endpoints in this assessment must include a valid API key.

### Header

```http
x-api-key: <API_KEY>
```

### Middleware/helper behavior

- Read the `x-api-key` request header.
- Compare it to the server-side `API_KEY` environment variable.
- Reject missing, empty, or incorrect values with `401 Unauthorized`.
- Do not reveal the expected key or whether a partial key matched.
- Do not log the received key.
- Fail closed if `API_KEY` is not configured; never allow requests through without authentication.
- Keep the comparison in a reusable helper and call it for all four endpoint operations.
- Use a constant-time comparison where practical, handling unequal lengths safely.

A single shared API key is sufficient for this assessment. Do not implement user registration, password authentication, JWTs, refresh tokens, or role-based access control.

### Security note for real integrations

Do not embed the shared API key in browser JavaScript or a public website bundle. A public website form should submit to a server-side handler/proxy that stores the key securely and calls this API. This assessment only requires the protected API itself.

---

## 9. API contract

All endpoints are under `/api` and all requests require the `x-api-key` header, including GET requests.

Use JSON request and response bodies. Set the response `Content-Type` to `application/json`.

### 9.1 `POST /api/leads` — Create a lead

**Purpose:** Create one new lead from an external source.

**Request body:**

```json
{
  "name": "Rahul Sharma",
  "phone": "+1 (416) 234-5678",
  "email": "rahul@example.com",
  "source": "website",
  "budget": 750000,
  "looking_for": "3-bedroom detached house in Brampton"
}
```

Required: `name`, `phone`, `source`.

Optional: `email`, `budget`, `looking_for`.

The client must not supply `id`, `status`, `notes`, `created_at`, or `updated_at` in this request. Reject unsupported keys rather than silently using them.

**Processing steps:**

1. Authenticate the request.
2. Parse JSON; return `400` for malformed JSON.
3. Validate the body.
4. Normalize and validate the Canadian phone number.
5. Normalize optional text/email fields.
6. Create the lead with `status = new` and generated timestamps.
7. Enforce the unique phone constraint. Convert a unique-phone database conflict into the documented duplicate response.
8. Return the created lead.

**Success:** `201 Created`.

Example response:

```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "name": "Rahul Sharma",
    "phone": "+14162345678",
    "email": "rahul@example.com",
    "source": "website",
    "budget": 750000,
    "looking_for": "3-bedroom detached house in Brampton",
    "status": "new",
    "created_at": "2026-11-30T15:00:00.000Z",
    "updated_at": "2026-11-30T15:00:00.000Z"
  }
}
```

If optional values are omitted, return them consistently as `null` or omit them consistently; choose one response convention and document it. Do not return Prisma Decimal objects or internal database errors directly.

**Duplicate response:** `409 Conflict`.

```json
{
  "success": false,
  "error": {
    "code": "DUPLICATE_LEAD",
    "message": "A lead with this phone number already exists."
  }
}
```

### 9.2 `GET /api/leads` — List leads

**Purpose:** Return a page of leads, optionally filtered by status and/or source.

Supported query parameters:

| Parameter | Required | Default | Validation |
|---|---:|---:|---|
| `status` | No | No filter | Must be an allowed status |
| `source` | No | No filter | Must be an allowed source |
| `page` | No | `1` | Positive integer, minimum 1 |
| `limit` | No | `20` | Positive integer, minimum 1, maximum 100 |

Example requests:

```http
GET /api/leads
GET /api/leads?status=new
GET /api/leads?source=instagram
GET /api/leads?status=qualified&source=website
GET /api/leads?page=2&limit=10
GET /api/leads?status=contacted&source=referral&page=1&limit=20
```

**Processing rules:**

1. Authenticate the request.
2. Validate query parameters. Reject invalid statuses, sources, negative pages, non-integers, zero limits, and limits above 100 with `400`.
3. Apply status and source filters in the database query, not in application memory.
4. Apply pagination in the database query using offset/limit or the equivalent Prisma `skip`/`take` behavior.
5. Run a matching count query for the total number of filtered records.
6. Sort deterministically by newest first (`created_at DESC`) and use `id` as a stable tie-breaker.
7. Do not fetch every lead and then filter or paginate in JavaScript.
8. Do not include the full note history in every list row. Notes are returned by the detail endpoint to keep list responses bounded.

**Success:** `200 OK`.

Example response:

```json
{
  "success": true,
  "data": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "name": "Rahul Sharma",
      "phone": "+14162345678",
      "email": "rahul@example.com",
      "source": "website",
      "budget": 750000,
      "looking_for": "3-bedroom detached house in Brampton",
      "status": "new",
      "created_at": "2026-11-30T15:00:00.000Z",
      "updated_at": "2026-11-30T15:00:00.000Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 45,
    "total_pages": 3
  }
}
```

For a page beyond the available records, return `200` with `data: []` and correct pagination metadata. When total is zero, `total_pages` should be zero. Keep the requested page and limit in the metadata.

### 9.3 `GET /api/leads/:id` — Get one lead

**Purpose:** Retrieve one lead by UUID, including its note history.

Example:

```http
GET /api/leads/550e8400-e29b-41d4-a716-446655440000
```

Rules:

- Authenticate the request.
- Validate that `id` is a valid UUID. A malformed ID returns `400`.
- If the UUID is valid but no lead exists, return `404`.
- Include all lead fields and the associated `notes` array.
- Return notes in chronological order (`created_at ASC`) so the history reads from oldest to newest.

**Success:** `200 OK`.

Example response:

```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "name": "Rahul Sharma",
    "phone": "+14162345678",
    "email": "rahul@example.com",
    "source": "website",
    "budget": 750000,
    "looking_for": "3-bedroom detached house in Brampton",
    "status": "contacted",
    "created_at": "2026-11-30T15:00:00.000Z",
    "updated_at": "2026-11-30T16:00:00.000Z",
    "notes": [
      {
        "id": "650e8400-e29b-41d4-a716-446655440000",
        "note": "Called customer. Interested in properties in Brampton.",
        "created_at": "2026-11-30T16:00:00.000Z"
      }
    ]
  }
}
```

**Not found:** `404 Not Found`.

```json
{
  "success": false,
  "error": {
    "code": "LEAD_NOT_FOUND",
    "message": "Lead not found."
  }
}
```

### 9.4 `PATCH /api/leads/:id` — Update status and/or append a note

**Purpose:** Allow an agent to update the lead's status, append a note, or do both in one request.

Only these two properties are accepted:

- `status` — optional; must be a valid next status under the transition policy.
- `note` — optional; a non-empty note to append to the note history.

At least one of these properties must be provided. Reject an empty object and unsupported fields.

**Example: status and note together**

```http
PATCH /api/leads/550e8400-e29b-41d4-a716-446655440000
Content-Type: application/json
x-api-key: <API_KEY>
```

```json
{
  "status": "contacted",
  "note": "Called customer. Interested in properties in Brampton."
}
```

**Example: status only**

```json
{
  "status": "qualified"
}
```

**Example: note only**

```json
{
  "note": "Customer asked us to call after 5 PM."
}
```

Rules:

1. Authenticate the request.
2. Validate the UUID and request body.
3. Return `404` if the lead does not exist.
4. Validate the requested status transition, if `status` is present.
5. Append a new row to `lead_notes` when `note` is present. Never overwrite or concatenate into a single existing note field.
6. Update the parent lead's `updated_at` timestamp when its status or notes change.
7. Execute status update, note insertion, and parent timestamp update in a database transaction so a failed status transition cannot leave a note partially inserted.
8. Where practical, guard status updates against concurrent changes (for example, conditional update using the status previously read) so simultaneous requests cannot silently bypass the transition rules.
9. A note may be added even if the lead is in a terminal status.
10. A repeated current status can be treated as a no-op; if a note is included in the same request, append that note.

**Success:** `200 OK`. Return the updated lead and its notes, using the same representation as the detail endpoint.

**Invalid transition:** `409 Conflict`.

Example:

```json
{
  "success": false,
  "error": {
    "code": "INVALID_STATUS_TRANSITION",
    "message": "The lead cannot move from closed_won to contacted."
  }
}
```

---

## 10. Standard error response and HTTP status codes

Use one consistent error format across all endpoints:

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable explanation.",
    "details": []
  }
}
```

`details` may be omitted when there are no field-level details. Never return stack traces, SQL text, database URLs, API keys, or raw Prisma errors to callers.

Use these status codes consistently:

| HTTP status | When to use it |
|---:|---|
| `200 OK` | Successful GET or PATCH |
| `201 Created` | Successful lead creation |
| `400 Bad Request` | Malformed JSON, invalid UUID format, invalid fields, invalid enum value, invalid pagination, or empty PATCH |
| `401 Unauthorized` | Missing or invalid API key |
| `404 Not Found` | Valid lead UUID does not exist |
| `409 Conflict` | Duplicate phone number or disallowed status transition |
| `500 Internal Server Error` | Unexpected server/database failure |

For validation failures, include useful field-level details without echoing secrets. For example:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed.",
    "details": [
      {
        "field": "email",
        "message": "A valid email address is required."
      }
    ]
  }
}
```

Do not leak whether an API key is close to being correct. Missing and incorrect keys should receive the same generic authentication response.

---

## 11. Environment configuration and secrets

Create `.env.example` with placeholder values only. Never commit a real `.env`, `.env.local`, API key, Supabase password, or connection string.

Recommended variables:

```env
# Runtime connection string. Use the appropriate Supabase connection mode for the Vercel runtime.
DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE"

# Direct Supabase connection for Prisma migration commands, when required by the chosen Supabase setup.
DIRECT_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE"

# Shared API key required in x-api-key on every API request.
API_KEY="replace-with-a-long-random-secret"
```

Implementation requirements:

- Keep credentials server-side only.
- Ensure `.env`, `.env.local`, `.env.*.local`, and other secret-bearing files are ignored by Git.
- Provide a safe `.env.example`.
- Validate required environment variables during server startup or when the relevant server module initializes. Fail closed if the API key or database connection is missing.
- Use the Supabase connection type appropriate for application runtime and Prisma migrations. Supabase provides different connection options; do not assume the pooled and direct URLs are interchangeable. Follow the current Prisma/Supabase connection guidance for the versions selected.
- Never print the values of environment variables in logs or final output.
- Generate a long random API key for production and configure it as a Vercel environment variable. Give the evaluator one working key at submission time through the requested submission channel; do not put it in the public repository.

If Prisma requires separate runtime and direct migration URLs for the selected version/configuration, configure them correctly in the Prisma schema/configuration. Do not invent unsupported Prisma configuration properties; verify against the installed version.

---

## 12. Tests

Automated tests are mandatory. Tests must cover meaningful success and failure cases, not just the happy path.

Use Vitest. Organize tests into unit tests for pure business logic and API/service tests for request behavior. If database integration tests are used, they must use a dedicated test database and must never fall back to the production `DATABASE_URL` silently.

### Required phone-normalization tests

- Accept a valid Canadian number with `+1`, spaces, brackets, or hyphens.
- Accept a valid ten-digit Canadian number when parsed with default country `CA`.
- Normalize multiple formats of the same number to the same E.164 value.
- Reject invalid/incomplete numbers.
- Reject a number identified as non-Canadian.

### Required authentication tests

- Missing `x-api-key` returns `401`.
- Empty `x-api-key` returns `401`.
- Incorrect `x-api-key` returns `401`.
- Correct key allows the request to proceed.
- Missing server-side `API_KEY` fails closed.

### Required create-lead tests

- Valid request creates a lead with `status = new` and generated timestamps.
- Missing `name`, `phone`, or `source` returns `400`.
- Invalid email returns `400`.
- Invalid source returns `400`.
- Negative or non-finite budget is rejected.
- Invalid/non-Canadian phone is rejected.
- Client-supplied status or timestamps are rejected.
- Same normalized phone submitted in another format returns `409`.
- Database unique-constraint errors for phone are mapped to `409`, including a concurrent duplicate attempt.

### Required list-lead tests

- List without filters returns paginated results.
- Status filter works.
- Source filter works.
- Status and source can be combined.
- Default page and limit are applied.
- Custom page and limit work.
- Invalid status/source/page/limit returns `400`.
- Limit above 100 returns `400`.
- A page beyond the last page returns an empty array and correct metadata.
- Total count reflects the filters, not the unfiltered table.

### Required get-by-ID tests

- Existing valid UUID returns the lead and its notes.
- Notes are ordered chronologically.
- Malformed UUID returns `400`.
- Valid but nonexistent UUID returns `404`.

### Required PATCH tests

- Valid `new -> contacted` transition succeeds.
- Valid `contacted -> qualified` transition succeeds.
- Valid `contacted -> closed_lost` transition succeeds.
- Valid `qualified -> closed_won` transition succeeds.
- Valid `qualified -> closed_lost` transition succeeds.
- Disallowed transition returns `409`.
- Unknown status returns `400`.
- Empty PATCH returns `400`.
- Status-only PATCH works.
- Note-only PATCH appends a note.
- Multiple PATCH note requests preserve all existing notes.
- Status plus note succeeds atomically.
- Invalid status plus note does not append the note.
- Notes can be added to a closed lead.
- A closed lead cannot be reopened under the defined transition policy.
- Missing lead returns `404`.

### Test execution and safety

- Provide `npm test` (and optionally `npm run test:watch`) scripts.
- Document any required test database setup.
- Never point tests at the production database.
- Do not mark tests as passing unless they were actually run.
- Include tests in the public repository.

---

## 13. README requirements

Create a concise README of approximately one page, as requested by the assessment. It must include:

1. Project overview and technology stack.
2. How to install dependencies and run locally.
3. Required environment variables, with links or brief directions for obtaining Supabase connection strings.
4. How to apply database migrations.
5. How to run automated tests.
6. The four endpoint definitions and example requests/responses.
7. The duplicate-lead policy and its assumption.
8. The status-transition policy.
9. Error handling and pagination behavior.
10. Deployment URL or a clear placeholder until deployed.
11. What was intentionally skipped or what would be improved with more time.
12. A short, honest note describing AI tools used and one real example of an AI suggestion/output that was wrong or had to be changed after verification.

Keep the README concise. Put lengthy explanations in this implementation brief or inline code comments only when needed.

---

## 14. Vercel and Supabase deployment

The assessment explicitly requires:

- A public GitHub repository.
- A live API deployed on Vercel.
- Supabase PostgreSQL as the database.
- SQL schema/migrations included in the repository.
- A working API key supplied to the evaluator.
- The deployed API to remain live for at least one week after submission.

### Deployment steps

1. Create a Supabase project on the free tier.
2. Configure the PostgreSQL connection strings suitable for the Vercel runtime and Prisma migrations.
3. Configure the project locally and verify migrations against the intended database.
4. Commit schema and migration files; do not commit credentials.
5. Push the project to a **public** GitHub repository.
6. Import the repository into Vercel.
7. Add the required environment variables to Vercel for the production environment.
8. Ensure the Vercel deployment runs the appropriate Prisma production migration command as part of a controlled deployment step. Do not run destructive schema resets in production.
9. Deploy and obtain the public base URL.
10. Test all four endpoints against the live deployment using the production API key.
11. Confirm that unauthenticated requests fail and that database writes/reads work in production.
12. Keep the deployment and public repository available for at least one week after submission.

Do not expose the production API key in the README, GitHub, Postman screenshots, video, or public logs. The evaluator receives the key separately in the submission email.

### Production verification checklist

- [ ] Base URL responds through Vercel.
- [ ] `POST /api/leads` creates a lead.
- [ ] Duplicate `POST` returns `409`.
- [ ] `GET /api/leads` returns a paginated list.
- [ ] Status and source filters work together.
- [ ] `GET /api/leads/:id` returns the correct lead and note history.
- [ ] `PATCH /api/leads/:id` changes an allowed status.
- [ ] `PATCH /api/leads/:id` appends a note without deleting older notes.
- [ ] Missing/invalid API key returns `401` for all endpoint operations.
- [ ] Invalid input returns documented errors.
- [ ] No secrets are present in the public repository or its committed history.

---

## 15. Video walkthrough requirements

Record a **5–10 minute** walkthrough with the camera on for the entire video. Use Loom, an unlisted YouTube video, Google Drive, or another link that reviewers can open without signing up.

Cover these six topics:

1. **Introduction:** Your name and one line about your software-development background.
2. **Live API demonstration:** Use Postman, curl, or Thunder Client. Show at least one successful request and at least two deliberate failures, such as invalid input and missing API key.
3. **Code walkthrough:** Explain the project structure, database tables, and request flow from route handler through service/Prisma to Supabase and back.
4. **Design decisions:** Explain duplicate detection and status transitions, including why you chose them.
5. **AI usage:** State which AI tools you used and show at least one genuine mistake or suggestion that you checked and corrected. Do not invent an example.
6. **Future improvements:** Explain what you would improve with additional time.

Speak in your own words. Clear understanding matters more than editing or production quality.

Suggested 8-minute outline:

| Approx. time | Content |
|---|---|
| 0:00–0:45 | Introduction |
| 0:45–2:30 | Live API demonstration |
| 2:30–4:30 | Project structure and database |
| 4:30–6:00 | Duplicate policy and status transitions |
| 6:00–7:00 | AI tools and a real correction |
| 7:00–8:00 | Future improvements |

---

## 16. Submission requirements and deadline

Send an email containing all of the following:

- Full name.
- Email address.
- Live API base URL on Vercel.
- One working API key for the evaluator.
- Public GitHub repository link.
- Video walkthrough link (5–10 minutes, camera on).

Submission details from the assessment:

- **Recipient:** `yash@wngsolutions.tech`
- **Subject:** `Task 1 – [Your Full Name]`
- **Deadline:** December 3, 2026, 11:59 PM Toronto time.
- Early submissions receive priority and are reviewed in the order received.
- Keep the GitHub repository public and do not delete it until the review is complete.
- Keep the Vercel deployment live for at least one week after submission.

If a detail is not explicitly specified by the assessment, make a reasonable engineering assumption, document it in the README, and continue.

---

## 17. Explicitly out of scope

Do not implement these features for this task unless they are essential to make a required endpoint work:

- Frontend dashboard or CRM UI.
- User registration, login, password reset, JWT, or OAuth.
- Role-based access control or multi-tenant organizations.
- AI lead scoring or AI agents.
- Email, SMS, WhatsApp, or notification systems.
- Property listings or property management.
- Redis, Kafka, queues, background workers, or microservices.
- File uploads.
- Lead deletion endpoint.
- Advanced analytics or reporting.

Do not add dependencies or infrastructure without a clear requirement.

---

## 18. Definition of done

The implementation is complete only when all applicable items below are true.

### Functionality

- [ ] All four required endpoints are implemented at the exact paths and methods.
- [ ] All four endpoint operations require `x-api-key`.
- [ ] Lead creation validates all required and optional fields.
- [ ] Canadian phones are parsed, validated, and stored in normalized E.164 format.
- [ ] Duplicate normalized phone numbers are rejected consistently.
- [ ] New leads always start with `new`.
- [ ] Status transitions follow the documented transition table.
- [ ] Notes are stored as separate append-only records.
- [ ] List filtering and pagination are performed in PostgreSQL.
- [ ] Detail responses include note history.
- [ ] Error responses use a consistent format and correct HTTP status codes.

### Data and security

- [ ] Supabase PostgreSQL is used.
- [ ] Prisma schema and SQL migrations are committed.
- [ ] Database constraints and indexes are present.
- [ ] Runtime secrets are environment variables only.
- [ ] The API fails closed if the API key is not configured.
- [ ] No secrets appear in the public Git repository or its history.

### Quality and delivery

- [ ] Automated tests cover meaningful happy paths and failure paths.
- [ ] README documents local setup, tests, endpoints, assumptions, and AI usage.
- [ ] GitHub repository is public.
- [ ] Vercel deployment is live and manually verified.
- [ ] One working API key is ready to share privately with the evaluator.
- [ ] 5–10 minute camera-on walkthrough is recorded and accessible.
- [ ] Submission email includes every required item.

---

## 19. Final implementation priorities

Work in this order:

1. Inspect workspace and set up the Next.js TypeScript project.
2. Create Prisma schema and PostgreSQL migration, including CHECK constraints and indexes.
3. Configure Prisma and verify database connectivity.
4. Implement validation and Canadian phone normalization.
5. Implement API-key authentication and consistent response/error helpers.
6. Implement lead creation and duplicate handling.
7. Implement list filtering and pagination.
8. Implement lead detail retrieval with notes.
9. Implement PATCH status transitions and append-only notes in a transaction.
10. Write and run automated tests.
11. Write README and `.env.example`.
12. Deploy to Vercel and verify the live API.
13. Prepare the video and submission details.

**Do not spend assessment time building features that are not in the definition of done. A small, correct, secure, well-tested API is the target.**
