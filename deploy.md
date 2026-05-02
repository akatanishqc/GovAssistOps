# Deployment Guide — GovAssistOps

Frontend → **Firebase Hosting**
Backend  → **Render**

---

## Overview

```
Citizens / Operators
       │
       ▼
Firebase Hosting          (static React build — free)
https://your-project.web.app
       │  VITE_API_BASE_URL
       ▼
Render Web Service        (Express API — free tier)
https://govassistops-api.onrender.com
       │
       ├─── PostgreSQL   (Render Postgres or Neon/Supabase)
       └─── OpenAI API
```

---

## Part 1 — Deploy the Backend on Render

### 1. Create a Render account
Go to [https://render.com](https://render.com) and sign up.

### 2. Create a Web Service
- New → **Web Service**
- Connect your GitHub repo
- Render auto-detects `render.yaml` at the repo root and fills in the settings

### 3. Set environment variables in the Render dashboard
Go to your service → **Environment** → add each of these:

| Variable | Value |
|---|---|
| `DATABASE_URL` | Your PostgreSQL connection string |
| `SESSION_SECRET` | A long random string (generate with command below) |
| `AI_INTEGRATIONS_OPENAI_API_KEY` | Your OpenAI API key |
| `AI_INTEGRATIONS_OPENAI_BASE_URL` | `https://api.openai.com/v1` |
| `ALLOWED_ORIGINS` | Your Firebase URLs (fill in after step 2 of Part 2) |

Generate a session secret:
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

### 4. Set up the database
- In Render: New → **PostgreSQL** → create a free database
- Copy the **Internal Database URL** and set it as `DATABASE_URL`
- After first deploy, run the seed scripts once via Render Shell:
  ```bash
  pnpm --filter @workspace/db run push
  pnpm --filter @workspace/scripts run seed-departments
  pnpm --filter @workspace/scripts run seed-operators
  ```

### 5. Deploy
Push to your main branch — Render builds and deploys automatically.

Your API will be live at `https://govassistops-api.onrender.com` (or your custom name).

> **Free tier note:** Render free services spin down after 15 minutes of inactivity. First request after spin-down takes ~30s.

---

## Part 2 — Deploy the Frontend on Firebase

### 1. Create a Firebase project
- Go to [https://console.firebase.google.com](https://console.firebase.google.com)
- New project → give it a name → **Hosting** → Get Started

### 2. Install Firebase CLI
```bash
npm install -g firebase-tools
firebase login
```

### 3. Initialise Firebase in the repo (first time only)
```bash
firebase init hosting
```
When prompted:
- **What do you want to use as your public directory?** → `artifacts/sahayak/dist/public`
- **Configure as single-page app?** → `Yes`
- **Set up automatic builds with GitHub?** → `No` (optional)

This creates `.firebaserc` with your project ID. The `firebase.json` file is already committed.

### 4. Build the frontend
Set `VITE_API_BASE_URL` to your Render service URL, then build:

```bash
# macOS / Linux
VITE_API_BASE_URL=https://govassistops-api.onrender.com \
  pnpm --filter @workspace/sahayak run build

# Windows (PowerShell)
$env:VITE_API_BASE_URL="https://govassistops-api.onrender.com"
pnpm --filter @workspace/sahayak run build
```

### 5. Deploy to Firebase
```bash
firebase deploy --only hosting
```

Your frontend will be live at `https://your-project.web.app`.

### 6. Update ALLOWED_ORIGINS on Render
Go back to your Render service → Environment → update `ALLOWED_ORIGINS`:
```
https://your-project.web.app,https://your-project.firebaseapp.com
```

Render will redeploy automatically.

---

## Local Development

No Firebase or Render needed locally. API calls use relative URLs through the dev proxy.

```bash
# Terminal 1 — API server
PORT=8080 pnpm --filter @workspace/api-server run dev

# Terminal 2 — Frontend (leave VITE_API_BASE_URL unset)
PORT=5173 pnpm --filter @workspace/sahayak run dev
```

---

## Re-deploying After Code Changes

| What changed | What to do |
|---|---|
| Backend code | Push to GitHub — Render redeploys automatically |
| Frontend code | Re-run the build command in step 4, then `firebase deploy --only hosting` |
| Both | Push to GitHub (Render redeploys) + rebuild and redeploy Firebase |
| DB schema | Run `pnpm --filter @workspace/db run push` via Render Shell |

---

## Environment Variable Summary

| Variable | Where set | Required for |
|---|---|---|
| `DATABASE_URL` | Render dashboard | Backend |
| `SESSION_SECRET` | Render dashboard | Backend |
| `AI_INTEGRATIONS_OPENAI_API_KEY` | Render dashboard | Backend |
| `AI_INTEGRATIONS_OPENAI_BASE_URL` | Render dashboard | Backend |
| `ALLOWED_ORIGINS` | Render dashboard | Backend CORS |
| `VITE_API_BASE_URL` | Build-time shell variable | Frontend build |
