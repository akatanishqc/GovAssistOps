# Required Environment Variables — GovAssistOps

Copy `.env.example` to `.env` and fill in these values before starting the server.

---

## DATABASE_URL

**What:** PostgreSQL connection string.

```env
DATABASE_URL=postgresql://USERNAME:PASSWORD@HOST:5432/DATABASE_NAME
```

**How to get:**
- On this hosting platform — auto-injected, nothing to do.
- Local dev — install PostgreSQL, create a database, use `postgresql://postgres:yourpassword@localhost:5432/govassistops`.
- Cloud (free options): [Supabase](https://supabase.com), [Neon](https://neon.tech), [Railway](https://railway.app) — each gives you a ready-made connection string.

---

## AI_INTEGRATIONS_OPENAI_API_KEY

**What:** OpenAI API key used for citizen chat and complaint triage.

```env
AI_INTEGRATIONS_OPENAI_API_KEY=sk-proj-xxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

**How to get:**
- On this hosting platform — enable the OpenAI integration in the Integrations panel; key is injected automatically.
- Direct: [platform.openai.com](https://platform.openai.com) → API Keys → Create new secret key. Requires a billing card for production use.

---

## AI_INTEGRATIONS_OPENAI_BASE_URL

**What:** Base URL for the OpenAI API client.

```env
AI_INTEGRATIONS_OPENAI_BASE_URL=https://api.openai.com/v1
```

**How to get:**
- On this hosting platform — auto-injected alongside the key when the OpenAI integration is enabled.
- Direct: always `https://api.openai.com/v1`.

---

## SESSION_SECRET

**What:** Secret used to sign auth session tokens. Must be long and random.

```env
SESSION_SECRET=your_long_random_string_here
```

**How to get:** Generate one locally:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

---

## PORT

**What:** Port each service listens on. Set automatically by the host; only needed for local dev.

```env
PORT=8080   # API server
PORT=5173   # Frontend (separate terminal)
```

---

## Seed script (optional)

Only needed if you want custom passwords when running the operator seed script.

```env
SEED_ADMIN_PASSWORD=Admin@123
SEED_OPERATOR_PASSWORD=Operator@123
```

If not set, the defaults above are used.
