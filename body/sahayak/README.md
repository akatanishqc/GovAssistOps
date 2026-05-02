# Sahayak — Frontend (GovAssistOps)

React + Vite single-page application. Serves both the citizen interface and the operator dashboard.

## Structure

```
artifacts/sahayak/
├── src/
│   ├── App.tsx                  # Router, auth guards, citizen live-chat guard
│   ├── main.tsx                 # React entry point
│   ├── context/
│   │   └── auth-context.tsx     # Auth state, authFetch, language/theme prefs
│   ├── components/
│   │   ├── layout.tsx           # Operator shell (sidebar, nav)
│   │   └── ui/                  # shadcn/ui component library
│   ├── pages/
│   │   ├── login.tsx            # Citizen + Operator login
│   │   ├── citizen-dashboard.tsx    # Citizen: ticket list + live chat banner
│   │   ├── citizen-chat.tsx         # Citizen: AI chat interface
│   │   ├── citizen-live-chat.tsx    # Citizen: live chat with operator
│   │   ├── dashboard.tsx            # Operator: stats overview
│   │   ├── tickets.tsx              # Operator: ticket queue
│   │   ├── ticket-detail.tsx        # Operator: ticket detail + live chat enable
│   │   ├── operator-live-chat.tsx   # Operator: live chat with citizen
│   │   ├── triage.tsx               # Operator: AI triage queue
│   │   ├── departments.tsx          # Operator: department directory + ticket drill-down
│   │   └── not-found.tsx
│   └── hooks/
│       └── use-toast.ts
├── vite.config.ts
└── package.json
```

## Routing

### Citizen routes (require citizen session)
| Path | Component | Description |
|---|---|---|
| `/dashboard` | CitizenDashboard | Default landing; ticket list + live chat banner |
| `/chat` | CitizenChat | AI complaint chat |
| `/live-chat/:id` | CitizenLiveChat | Live session with operator |

### Operator routes (require operator session)
| Path | Component | Description |
|---|---|---|
| `/` | Dashboard | KPI overview |
| `/tickets` | Tickets | Full ticket queue with filters |
| `/tickets/:id` | TicketDetail | Ticket detail + enable live chat |
| `/operator-live-chat/:id` | OperatorLiveChat | Live session with citizen |
| `/triage` | Triage | AI-classified complaint queue |
| `/departments` | Departments | Department directory + per-dept ticket view |

## Key Behaviours

- **CitizenLiveChatGuard** — wraps all citizen routes, polls `/api/live-chat/my-active` every 3s, force-navigates to `/live-chat/:id` when a session is opened by an operator.
- **authFetch** — all API calls go through `authFetch` from `useAuth()`, which automatically attaches the `Authorization: Bearer <token>` header.
- **Language mirroring** — the AI detects and mirrors the citizen's language. The UI language selector stores preference in localStorage and sends it to the API for greeting generation.
- **Theme** — light/dark toggle; stored in localStorage.

## Environment Variables

Set by the workflow runner or your deployment environment:

| Variable | Description |
|---|---|
| `PORT` | Vite dev server port |
| `BASE_PATH` | URL base path prefix (e.g. `/sahayak`) |
| `NODE_ENV` | `development` \| `production` |

## Dev

```bash
pnpm --filter @workspace/sahayak run dev
```

Vite HMR is enabled. The frontend calls the API at `/api/*` — ensure the API server is running on port 8080 and a reverse proxy routes `/api` there (handled automatically by the platform's shared proxy).
