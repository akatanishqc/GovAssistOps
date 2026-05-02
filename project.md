# GovAssistOps — AI-Powered Government Complaint Platform

## Overview

pnpm workspace monorepo using TypeScript. AI-powered government citizen complaint triage platform for India. Citizens submit complaints via a multilingual chat interface, AI routes them to the correct government department, creates tickets, and operators manage a live dashboard with real-time chat support.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Frontend**: React + Vite + TailwindCSS + shadcn/ui
- **Auth**: Session tokens (scrypt hashing, no external lib)
- **AI**: OpenAI GPT (via @workspace/integrations-openai-ai-server)

## Architecture

```
artifacts/
  api-server/       — Express API (port 8080, serves /api/*)
  sahayak/          — React + Vite frontend (port from $PORT, serves /)
lib/
  db/               — Drizzle ORM schema + migrations
  api-spec/         — OpenAPI spec
  api-client-react/ — Generated React Query hooks (from OpenAPI)
scripts/
  seed-departments  — Seeds 10 government departments
  seed-operators    — Seeds 3 operator accounts
```

## Database Schema

- `citizens` — Citizen accounts (name + scrypt Aadhaar hash + last 4 digits + preferred language)
- `operators` — Operator accounts (username + scrypt password hash + role + displayName)
- `sessions` — Auth tokens (7-day expiry, userType: citizen|operator)
- `departments` — 9 govt departments (CEA, NREGA, PDS, UIDAI, PMKISAN, MoHFW, MoRD, IRCTC, MCA)
- `tickets` — Citizen complaints with AI summary, urgency score, department routing, tags
- `chat_sessions` — AI chat sessions per citizen with full message history
- `chat_messages` — Individual messages within a chat session
- `live_chats` — Live chat sessions between an operator and a citizen (status: pending|active|citizen_afk|ended)
- `live_chat_messages` — Messages within a live chat session

## Auth Flow

- **Citizen**: name + 12-digit Aadhaar → scrypt hash checked → session token → `/dashboard`
- **Operator**: username + password → scrypt hash checked → session token → `/` (dashboard)
- Token stored in localStorage, sent as `Authorization: Bearer <token>`
- `/api/auth/me` validates token on app mount

## Default Operator Credentials

| Username  | Password       | Role     |
|-----------|----------------|----------|
| admin     | Admin@123      | admin    |
| operator1 | Operator@123   | operator |
| operator2 | Operator@123   | operator |

## Features

- **Splash screen** (`/login`): Animated deep-blue splash with shield, pulsing rings, floating particles, India tricolor progress bar — shown once per browser session
- **Citizen chat** (`/chat`): AI multi-turn Hinglish/multilingual conversation, auto-creates ticket, language selector (9 Indian languages)
- **Citizen dashboard** (`/dashboard`): Ticket list with live chat banner; auto-redirects to live chat when operator opens a session
- **Live chat — citizen** (`/live-chat/:id`): Real-time session with operator; heartbeat every 14s; AFK detection
- **Operator dashboard** (`/`): KPI stats cards, department breakdown chart, recent activity
- **Ticket queue** (`/tickets`): Search + status + urgency + department filters, count badge
- **Ticket detail** (`/tickets/:id`): Enable Live Chat card (4 states), Raise to Supervisor, Mark Resolved, operator notes, tag management
- **Live chat — operator** (`/operator-live-chat/:id`): Presence dot, Resume Chat after AFK, citizen-returned notification
- **Triage intake** (`/triage`): Direct complaint entry for operators
- **Departments** (`/departments`): Color-coded department cards; clicking shows "Live & New" and "Past" ticket sections with tag pills
- **Theme**: Light (default) / Dark toggle, stored in localStorage
- **Language**: 9 Indian languages (Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, English); AI mirrors citizen's language

## Live Chat AFK Flow

- Citizen heartbeat interval: 14s
- AFK threshold: 30s of no heartbeat → status set to `citizen_afk`
- When citizen returns (heartbeat resumes, last seen < 2 min): operator sees notification; must click "Resume Chat" to re-activate
- No auto-restore — operator is always in control of resuming

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/scripts run seed-departments` — seed departments
- `pnpm --filter @workspace/scripts run seed-operators` — seed operator accounts

## Important Notes

- Aadhaar is never stored in plaintext — only scrypt hash + last 4 digits
- Language preference is stored both in localStorage AND in the `citizens.preferredLanguage` DB column
- AI system prompt is dynamically built per language using `LANGUAGE_INSTRUCTIONS` map in `chat.ts`
- The app defaults to **light theme** (good for elderly); `.dark` class on `<html>` activates dark mode
- `citizenId` is included in the OpenAPI `Ticket` schema for live-chat enable/status lookups
- Live chat status enum: `pending | active | citizen_afk | ended` (no `citizen_returned` state — freshness of `citizenLastSeenAt` distinguishes return)
