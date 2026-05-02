# API Server — GovAssistOps

Express + TypeScript REST API. Handles auth, AI complaint triage, ticket management, and live chat.

## Structure

```
artifacts/api-server/
├── src/
│   ├── app.ts               # Express app setup (CORS, middleware, routes)
│   ├── index.ts             # Entry point — binds to PORT
│   ├── lib/
│   │   ├── auth-utils.ts    # Token generation, scrypt hashing, session expiry
│   │   └── logger.ts        # Pino logger singleton
│   ├── middleware/
│   │   └── auth.ts          # requireCitizenAuth, requireOperatorAuth, getSessionUser
│   └── routes/
│       ├── index.ts         # Router composition
│       ├── auth.ts          # POST /api/auth/citizen-login, /operator-login, /logout, GET /api/auth/me
│       ├── chat.ts          # POST /api/chat/start, /api/chat/:id/message (AI triage + reply)
│       ├── tickets.ts       # CRUD tickets, tag management
│       ├── departments.ts   # GET /api/departments
│       ├── dashboard.ts     # GET /api/dashboard/stats, /department-breakdown
│       ├── triage.ts        # GET /api/triage/queue
│       ├── live-chat.ts     # Full live chat lifecycle (enable, heartbeat, presence, resume, end)
│       └── health.ts        # GET /api/healthz
├── build.mjs                # esbuild bundler config
└── package.json
```

## Routes Reference

### Auth
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/citizen-login` | — | Name + Aadhaar login (auto-register) |
| POST | `/api/auth/operator-login` | — | Username + password |
| POST | `/api/auth/logout` | Any | Invalidate session token |
| GET | `/api/auth/me` | Any | Returns current user |

### Chat (AI Triage)
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/chat/start` | Citizen | Start a new chat session |
| POST | `/api/chat/:sessionId/message` | Citizen | Send message, receive AI reply + triage |
| GET | `/api/chat/:sessionId` | Citizen | Get session history |

### Tickets
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/tickets` | Operator | List with `?status=`, `?departmentCode=`, `?urgency=`, `?search=` |
| GET | `/api/tickets/:id` | Operator | Ticket detail |
| PATCH | `/api/tickets/:id` | Operator | Update status / operator notes |
| POST | `/api/tickets/:id/tags` | Operator | Add a tag |
| GET | `/api/my-tickets` | Citizen | Citizen's own tickets |

### Live Chat
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/live-chat/enable/:ticketId` | Operator | Start a live chat session |
| GET | `/api/live-chat/my-active` | Citizen | Active live chat (for polling) |
| GET | `/api/live-chat/ticket/:ticketId` | Operator | Active chat for a ticket |
| GET | `/api/live-chat/citizen-status/:citizenId` | Operator | Whether citizen has any active chat |
| GET | `/api/live-chat/:id` | Both | Full chat detail + messages |
| POST | `/api/live-chat/:id/messages` | Both | Send a message |
| POST | `/api/live-chat/:id/heartbeat` | Citizen | Keep-alive (14s interval) |
| POST | `/api/live-chat/:id/check-presence` | Operator | Poll AFK status, triggers afk transition |
| POST | `/api/live-chat/:id/resume` | Operator | Resume after citizen AFK return |
| POST | `/api/live-chat/:id/end` | Both | End the session |

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `PORT` | Yes | Port to listen on |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `SESSION_SECRET` | Yes | Token signing secret |
| `AI_INTEGRATIONS_OPENAI_API_KEY` | Yes | OpenAI API key |
| `AI_INTEGRATIONS_OPENAI_BASE_URL` | Yes | OpenAI API base URL |
| `NODE_ENV` | No | `development` \| `production` |
| `LOG_LEVEL` | No | Pino level (default: `info`) |

## Dev

```bash
pnpm --filter @workspace/api-server run dev
```

Builds with esbuild then starts the server. Restart manually after code changes (or use `nodemon` wrapping the dev command).
