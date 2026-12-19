# BrokerCRM — Setup, Migrations, n8n Automation & Deployment Guide

## 1. Environment Variables
Copy `.env.example` to `.env` and populate the required values:

- `DATABASE_URL`: PostgreSQL connection string (Neon, Supabase, or local PostgreSQL).
- `AUTH_SECRET`: Strong random 32+ byte secret (`npx auth secret` or `openssl rand -base64 32`).
- `AUTH_URL`: Application base URL (`http://localhost:3000` locally, or your Vercel domain in production).
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`: Cloudinary credentials for property image uploads.
- `N8N_WEBHOOK_BASE_URL` (or event-specific `N8N_*_WEBHOOK`), `N8N_WEBHOOK_SECRET`: Server-side n8n webhook endpoints and HMAC signing secret.
- `AUTOMATION_CRON_SECRET`: Shared secret header (`x-automation-secret`) for triggering scheduled automation endpoints from n8n.

---

## 2. Database Setup & Migrations (Prisma + PostgreSQL)

1. Generate the Prisma Client:
   ```bash
   npx prisma generate
   ```
2. Create and apply the initial migration:
   ```bash
   npx prisma migrate dev --name init
   ```
   For production deployments (CI / Vercel):
   ```bash
   npx prisma migrate deploy
   ```
3. Seed initial roles, sample properties, leads, and firm settings:
   ```bash
   npx prisma db seed
   ```
   *(Optional: set `SEED_DEFAULT_PASSWORD` before running `db seed`; defaults to `BrokerCRM@2026`.)*

---

## 3. n8n Automation Workflows

All webhooks are dispatched server-side from `src/lib/notifications/n8n.ts` with HMAC-SHA256 signature headers (`X-BrokerCRM-Signature` and `X-Webhook-Secret`) and `X-BrokerCRM-Event`.

### Workflow 1: New Lead Assignment (`LEAD_ASSIGNED`)
- **Trigger:** n8n Webhook node (`POST /webhook/lead-assigned`).
- **Source:** Fired automatically when a lead is created with an assigned broker or reassigned via `PATCH /api/leads/[id]/assign`.
- **Actions in n8n:** Send email / WhatsApp / Slack notification to `data.brokerEmail` with `data.leadName`, `data.leadPhone`, `data.city`, and `data.budget`.

### Workflow 2: Follow-Up Reminders (`FOLLOWUP_REMINDER`)
- **Trigger:** n8n Schedule Trigger (e.g., every 1 hour) -> HTTP Request `POST https://<your-domain>/api/automation/reminders` with header `x-automation-secret: <AUTOMATION_CRON_SECRET>`.
- **Behavior:** Queries overdue and next-24h pending follow-ups and dispatches them to `N8N_FOLLOWUP_REMINDER_WEBHOOK` (or `<N8N_WEBHOOK_BASE_URL>/followup-reminder`).
- **Actions in n8n:** Email/SMS reminder to each broker for upcoming and overdue follow-ups.

### Workflow 3: Lead Status Converted (`LEAD_CONVERTED`)
- **Trigger:** n8n Webhook node (`POST /webhook/lead-converted`).
- **Source:** Fired when a lead transitions to `CONVERTED` via `PUT /api/leads/[id]`, `PATCH /api/leads/[id]/status`, or `POST /api/transactions`.
- **Actions in n8n:** Congratulate broker, notify Operations Manager / Finance team, sync to accounting/ERP.

### Workflow 4: Daily Operations Summary (`DAILY_OPERATIONS_SUMMARY`)
- **Trigger:** n8n Schedule Trigger (e.g., daily at 8:00 PM IST) -> HTTP Request `POST https://<your-domain>/api/automation/daily-summary` with header `x-automation-secret: <AUTOMATION_CRON_SECRET>`.
- **Payload:** `newLeadsToday`, `convertedToday`, `pendingFollowUps`, `upcomingVisits`, and `brokerPerformance`.
- **Actions in n8n:** Format HTML digest email and send to Super Admin and Operations Managers.

---

## 4. Vercel + Neon / Supabase Deployment

1. **Provision PostgreSQL** on **Neon** or **Supabase** and copy the pooled/direct connection string into `DATABASE_URL`.
2. **Push repository to GitHub**.
3. **Import project into Vercel**:
   - `vercel.json` runs `npx prisma generate && npm run build` automatically (avoiding PgBouncer `-pooler` advisory lock timeouts during builds).
   - Whenever you add new Prisma migrations, run `npx prisma migrate deploy` using Neon's direct (non-pooler) connection string.
   - Configure all environment variables from `.env.example` in Vercel Project Settings (Production & Preview). Delete `AUTH_URL` or set it to your `https://<your-project>.vercel.app` URL.
4. **Post-deploy**: Run `npx prisma db seed` once against the production `DATABASE_URL` (with a strong `SEED_DEFAULT_PASSWORD`) to bootstrap the initial Super Admin user, then rotate the password in Settings.
