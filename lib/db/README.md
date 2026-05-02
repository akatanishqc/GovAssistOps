# Database — GovAssistOps

PostgreSQL database layer using [Drizzle ORM](https://orm.drizzle.team/).

## Schema

```
lib/db/src/schema/
└── govassist.ts     # All tables and enums
```

### Tables

| Table | Description |
|---|---|
| `citizens` | Registered citizens (name, hashed Aadhaar, language preference) |
| `operators` | Operator accounts (username, hashed password, role, displayName) |
| `sessions` | Auth session tokens (citizen or operator, expiry) |
| `departments` | Government department registry (code, name, category, keywords JSON) |
| `tickets` | Complaint tickets (query, AI summary, department, status, urgency, tags, citizenId) |
| `chat_sessions` | AI chat sessions linked to a citizen |
| `chat_messages` | Individual messages within a chat session |
| `live_chats` | Live chat sessions between an operator and a citizen |
| `live_chat_messages` | Messages within a live chat session |

### Enums

| Enum | Values |
|---|---|
| `ticket_status` | `open`, `in_progress`, `escalated`, `resolved`, `closed` |
| `ticket_intent` | `status_check`, `eligibility_check`, `grievance`, `complaint`, `information_request`, `unclear` |
| `session_user_type` | `citizen`, `operator` |
| `operator_role` | `admin`, `operator`, `supervisor` |
| `live_chat_status` | `pending`, `active`, `citizen_afk`, `ended` |

## Commands

```bash
# Push current schema to database (dev — no migration files)
pnpm --filter @workspace/db run push

# Generate SQL migration files
pnpm --filter @workspace/db run generate

# Open Drizzle Studio (visual DB browser)
pnpm --filter @workspace/db run studio
```

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string |

## Adding a New Table

1. Edit `lib/db/src/schema/govassist.ts`
2. Export from `lib/db/src/schema/index.ts`
3. Run `pnpm --filter @workspace/db run push` (dev) or `generate` + `migrate` (prod)
4. If the API spec needs new fields, update `lib/api-spec/openapi.yaml` and run:
   ```bash
   pnpm --filter @workspace/api-spec run codegen
   ```
