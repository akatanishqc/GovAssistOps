# GovAssistOps

> AI-powered Indian government citizen complaint triage platform.

Citizens file complaints in any Indian language via a chat interface. The AI classifies, summarises, and routes each complaint to the correct government department. Operators manage tickets, chat live with citizens, and escalate to supervisors.

---

## Features

| Feature | Description |
|---|---|
| **Multilingual AI Chat** | Citizens write in Hinglish, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, or English — the AI mirrors their language |
| **Complaint Triage** | GPT-5 classifies intent, assigns urgency (1–5), summarises in English, and routes to the correct department |
| **Citizen Dashboard** | Login with name + Aadhaar; view all past complaints and their status |
| **Operator Dashboard** | Ticket queue, urgency sorting, department drill-down, operator notes |
| **Live Chat** | Operator enables a real-time session on any ticket; citizen gets force-redirected instantly |
| **AFK Detection** | 30s heartbeat timeout marks citizen as AFK; operator resumes when citizen returns |
| **9 Departments** | CEA, NREGA, PDS, UIDAI, PMKISAN, MoHFW, MoRD, IRCTC, MCA |
| **Light / Dark theme** | Per-user preference persisted in localStorage |

---

## Architecture

```
govassistops/
├── artifacts/
│   ├── api-server/        # Express + TypeScript REST API
│   └── sahayak/           # React + Vite frontend
├── lib/
│   ├── api-spec/          # OpenAPI 3.0 contract (single source of truth)
│   ├── api-client-react/  # Auto-generated React Query hooks (from spec)
│   ├── api-zod/           # Auto-generated Zod schemas (from spec)
│   ├── db/                # Drizzle ORM schema + migrations (PostgreSQL)
│   └── integrations-openai-ai-server/  # OpenAI client wrapper
├── scripts/               # One-off utilities (seed, migrations)
├── .env.example           # All required environment variables
└── pnpm-workspace.yaml    # pnpm monorepo workspace config
```

This is a **pnpm monorepo**. All packages share one `node_modules` via workspace hoisting.

The API contract lives in `lib/api-spec/openapi.yaml`. Any schema change should be followed by:

```bash
pnpm --filter @workspace/api-spec run codegen
```

This regenerates both the React Query client and Zod validators.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, Tailwind CSS, shadcn/ui, TanStack Query, Wouter |
| Backend | Node.js, Express, TypeScript, Pino (logging) |
| Database | PostgreSQL, Drizzle ORM |
| AI | OpenAI GPT-5 (via AI Integrations proxy or direct API) |
| Auth | Custom token-based sessions (scrypt password hashing) |
| Monorepo | pnpm workspaces |

---

## Quick Start (Local)

### Prerequisites

- Node.js 20+
- pnpm 9+
- PostgreSQL 15+

### 1. Clone and install

```bash
git clone https://github.com/your-org/govassistops.git
cd govassistops
pnpm install
```

### 2. Configure environment

```bash
cp .env.example .env
# Edit .env and fill in DATABASE_URL, SESSION_SECRET, and AI keys
```

### 3. Set up the database

```bash
# Push schema to your database
pnpm --filter @workspace/db run push

# Seed operator accounts
pnpm --filter @workspace/scripts run seed-operators
```

### 4. Start the services

Open two terminals:

```bash
# Terminal 1 — API server (port 8080)
pnpm --filter @workspace/api-server run dev

# Terminal 2 — Frontend (port 5173)
pnpm --filter @workspace/sahayak run dev
```

Visit [http://localhost:5173](http://localhost:5173).

---

## Default Accounts

After seeding:

| Role | Username | Password |
|---|---|---|
| Admin | `admin` | `Admin@123` (or `SEED_ADMIN_PASSWORD` from `.env`) |
| Operator | `operator1` | `Operator@123` |
| Operator | `operator2` | `Operator@123` |

Citizens log in with any name + a 12-digit Aadhaar number (no pre-registration needed).

---

## Environment Variables

See [`.env.example`](.env.example) for the full list with descriptions.

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `PORT` | Yes | Port each service listens on |
| `SESSION_SECRET` | Yes | Secret for signing auth tokens |
| `AI_INTEGRATIONS_OPENAI_API_KEY` | Yes | OpenAI API key |
| `AI_INTEGRATIONS_OPENAI_BASE_URL` | Yes | OpenAI base URL |
| `NODE_ENV` | No | `development` or `production` |
| `LOG_LEVEL` | No | Pino log level (default: `info`) |
| `SEED_ADMIN_PASSWORD` | No | Admin password for seed script |
| `SEED_OPERATOR_PASSWORD` | No | Operator password for seed script |

---

## Scripts

| Command | Description |
|---|---|
| `pnpm --filter @workspace/api-server run dev` | Start API in dev mode (watch) |
| `pnpm --filter @workspace/sahayak run dev` | Start frontend dev server |
| `pnpm --filter @workspace/db run push` | Push schema to DB (dev) |
| `pnpm --filter @workspace/db run generate` | Generate migration files |
| `pnpm --filter @workspace/api-spec run codegen` | Regenerate API client from OpenAPI spec |
| `pnpm --filter @workspace/scripts run seed-operators` | Seed operator accounts |
| `pnpm run typecheck` | Full TypeScript check across all packages |

---

## Live Chat Flow

```
Operator opens ticket → clicks "Enable Live Chat"
         ↓
Citizen dashboard polls every 3s → detects active chat
         ↓
Auto-redirect countdown (5s) → citizen joins /live-chat/:id
         ↓
Both parties chat in real-time (2.5s message polling)
         ↓
Citizen goes AFK (no heartbeat for 30s) → status = citizen_afk
         ↓
Operator sees "Citizen is back!" popup when heartbeat resumes
         ↓
Operator clicks "Resume Chat" → citizen can send messages again
         ↓
Either party ends the session
```

---

## Deployment

This project is designed to deploy on any Node.js-compatible host. When using the built-in AI Integrations proxy, the OpenAI keys are injected automatically.

For self-hosted deployments, set all variables from `.env.example` in your hosting provider's secrets/env panel.

---

## License

MIT
