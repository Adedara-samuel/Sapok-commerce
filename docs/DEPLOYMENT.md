# Deploying SAPOK COMMERCE

This guide covers a production deployment on `sapoktech.xyz`. Adjust the hostnames to suit your setup.
**Deploying to Vercel? Start with the next section.** The go-live checklist is at the end.

## 0. Vercel quick start

The repository is ready for Vercel (`vercel.json`, serverless-safe rate limits and demo sandboxes, cron
endpoint, error logging). Do these in order:

1. **Database: Neon** (Vercel → Storage → Neon). Region **London (West)**, matching `vercel.json`'s `lhr1`.
   Turn **Managed Better Auth off** (Oja has its own sign-in) and leave Realtime off. Vercel then sets:
   - `DATABASE_URL`: the **pooled** URL used by the app. The app adds `pgbouncer=true` and
     `connection_limit=1` to Neon pooled URLs automatically (`src/server/db-url.ts`), so it needs no editing.
   - `DATABASE_URL_UNPOOLED`: the **direct** URL, used only for migrations and seeding (step 4).
2. **Redis: Upstash** (Vercel → Storage → Upstash Redis). It adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`
   to the project. **Required**: without it, login rate limits don't hold across instances and demo
   visitors randomly lose their sandbox.
3. **Import the repo** in Vercel (framework: Next.js; install and build commands come from `vercel.json`).
   Set the environment variables from section 3 for **Production** (and Preview if you use previews), including:
   `ROOT_DOMAIN`, `APP_HOSTS`, `APP_URL`, `STORE_PROTOCOL=https`, `ENCRYPTION_KEY`, `CRON_SECRET`,
   Paystack, Cloudinary and email settings. Preview URLs (`*.vercel.app`) are recognised as the app automatically.
4. **Migrate and seed once**, from your machine, against the **direct** URL (`DATABASE_URL_UNPOOLED` in
   Vercel → Settings → Environment Variables, or Neon → Connect with pooling off):
   ```bash
   DATABASE_URL="<neon direct url>" pnpm db:deploy
   DATABASE_URL="<neon direct url>" SEED_SUPER_ADMIN_EMAIL=you@yourdomain pnpm db:seed
   ```
   After that, the **Database migrations** GitHub workflow applies new migrations on every push to `main`
   (add the `DIRECT_DATABASE_URL` repository secret).
5. **Domains** (Vercel → Project → Domains): add `commerce.sapoktech.xyz`, `sapoktech.xyz` and
   **`*.sapoktech.xyz`**. Vercel issues wildcard certificates only when the domain uses **Vercel's
   nameservers**, so move the domain's nameservers to Vercel (or keep your DNS and proxy the wildcard
   through Cloudflare, section 2).
6. **Background jobs.** `vercel.json` schedules `/api/jobs/run` daily (the most Vercel Hobby allows) and Vercel
   sends `CRON_SECRET` automatically. For the recommended 5–10 minute cadence on any plan, enable the
   **Background jobs** GitHub workflow (repository secrets `APP_URL` and `CRON_SECRET`), or on Vercel Pro change
   the schedule in `vercel.json` to `*/5 * * * *`. Checkout also releases a store's expired stock holds on its own.
7. **Alerts.** Server errors are logged as JSON lines (Vercel → Logs; filter `server.unhandled_error`). Set
   `ERROR_WEBHOOK_URL` to a Slack/Discord/Better Stack incoming webhook to be alerted on each error.
8. **CI.** The **CI** workflow runs the type check, unit tests, integration tests (disposable Postgres) and a
   production build on every push and pull request. Protect `main` so it must pass.
9. **Check it:** Admin → Settings shows which integrations are configured; then work through section 8.

Vercel-specific notes:
- Uploads go straight to Cloudinary (the serverless filesystem is never written).
- Email uses SMTP; port 587 works on Vercel. Prefer a transactional provider (Resend, Postmark, SES,
  Brevo) over Gmail, which caps daily sends and often lands in spam.
- Payment webhooks have a 30 s limit and jobs 60 s (`maxDuration` in the route files).

## 1. Hosts and DNS

| Host | Purpose | DNS |
| --- | --- | --- |
| `commerce.sapoktech.xyz` | App host: marketing site, `/admin`, `/vendor`, `/api/*` | A/AAAA or CNAME to the app |
| `demo.sapoktech.xyz` (optional) | Live demo; `/demo` on the app host also works | Same target |
| `*.sapoktech.xyz` | Every vendor storefront (`<store>.sapoktech.xyz`) | **Wildcard** record to the same target |
| Vendor custom domains | Not yet available (shown as "coming soon" on plans) | The proxy already resolves hosts listed in `TenantDomain`, but there is no screen to add or verify domains, and on Vercel each domain must also be added to the project |

One app instance serves every host. `src/proxy.ts` reads the `Host` header and routes the request.
That means your load balancer or reverse proxy must **pass the original Host header through**, and it must not
answer for unknown hosts with a default site.

## 2. TLS for wildcard subdomains

Store subdomains need a **wildcard certificate** for `*.sapoktech.xyz`. Wildcards require a DNS-01 challenge.

- **Caddy**: use a DNS provider plugin (Cloudflare, Route 53, …) with `tls { dns <provider> … }` for `*.sapoktech.xyz`.
- **Cloudflare proxy**: proxy `*.sapoktech.xyz` and the app host with SSL mode **Full (strict)** and an origin certificate that covers the wildcard.
- **Vercel or similar platforms**: add `sapoktech.xyz` and `*.sapoktech.xyz` to the project; the platform issues the wildcard once DNS is delegated as instructed.

Bare `sapoktech.xyz` and `www.sapoktech.xyz` are treated as the app host.

## 3. Environment

Copy `.env.example` and set every value from your secret manager or hosting settings, never from a committed
file. The Docker image excludes `.env*` from its build context, so secrets are supplied only at runtime.

| Variable | Production value |
| --- | --- |
| `NODE_ENV` | `production` |
| `DATABASE_URL` | Managed PostgreSQL 15+ with TLS (`?sslmode=require`) and a user that owns only this database |
| `ROOT_DOMAIN` | `sapoktech.xyz` |
| `APP_HOSTS` | `commerce.sapoktech.xyz` (comma-separated if several) |
| `APP_URL` | `https://commerce.sapoktech.xyz` |
| `DEMO_HOST` | `demo.sapoktech.xyz`, or empty |
| `STORE_PROTOCOL` | `https` |
| `ENCRYPTION_KEY` | 32 random bytes, base64. **Back it up.** Losing or rotating it means every vendor must re-enter their Paystack keys |
| `PAYSTACK_SECRET_KEY` / `PAYSTACK_PUBLIC_KEY` | SAPOK TECH's **live** keys (subscriptions and demo access only) |
| `CLOUDINARY_*` | For uploads. Without them, vendors can still paste https image URLs |
| `SMTP_*`, `EMAIL_FROM`, `NOTIFY_EMAIL` | Transactional email. Without them, emails are recorded as `SKIPPED` and not sent |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Optional shopper Google sign-in (section 5) |
| `CRON_SECRET` / `JOBS_SECRET` | Long random strings for the scheduler (section 6). Vercel Cron sends `CRON_SECRET` |
| `DEMO_ENABLED` | `true` or `false` |
| `KV_REST_API_URL` / `KV_REST_API_TOKEN` | Upstash Redis REST credentials. Shared rate limits and demo sandboxes. **Required with more than one instance (always on Vercel)** |
| `DEMO_KV_REST_API_URL` / `DEMO_KV_REST_API_TOKEN` | Optional separate Redis just for demo sandboxes |
| `ERROR_WEBHOOK_URL` | Optional incoming webhook for instant error alerts |

Never set `TEST_DATABASE_URL` in production.

## 4. Database

```bash
pnpm db:deploy     # applies prisma/migrations (the Docker image runs this on start)
pnpm db:seed       # first deploy only: plans, settings, and the Super Admin
```

Set `SEED_SUPER_ADMIN_EMAIL` before seeding. If `SEED_SUPER_ADMIN_PASSWORD` is empty, the seed prints a
generated password **once**. Store it in your password manager, sign in at `/admin/login`, and change it.
The seed never overwrites an existing admin.

Enable automated daily backups with point-in-time recovery, and test a restore before launch.

## 5. Payments and sign-in providers

**Paystack (SAPOK TECH account).** Dashboard → Settings → API Keys & Webhooks:

- Webhook URL: `https://commerce.sapoktech.xyz/api/webhooks/paystack/platform`
- Callback URLs are sent per transaction, so you don't need to set them here.

**Paystack (each vendor).** Vendors connect their own account under **Vendor → Payments**. That page shows
their personal webhook URL (`/api/webhooks/paystack/store/<id>`), which they paste into their own Paystack
dashboard. Customer money never passes through SAPOK's account.

Webhooks are an optimisation: callbacks and the reconciliation job also confirm payments. Every path
re-verifies with Paystack, and each payment is confirmed at most once.

**Google sign-in (shoppers only).** Google Cloud Console → APIs & Services → Credentials → OAuth client (Web):

- Authorised redirect URI: `https://commerce.sapoktech.xyz/api/auth/google/callback`. This one URI serves every store.
- Configure the OAuth consent screen (app name, support email, logo) and publish it.

## 6. Background jobs

Call the jobs endpoint every 5 minutes from any scheduler (cron, GitHub Actions, a hosted cron service):

```bash
curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" https://commerce.sapoktech.xyz/api/jobs/run
```

On Vercel: see section 0, step 6 (Vercel Cron plus the included GitHub Actions workflow).

It cancels expired unpaid orders and releases their stock, moves licenses into grace or expiry, sends renewal
reminders, reconciles pending subscription payments and charges renewals. The jobs are idempotent, so a
missed or doubled run is harmless. Without a scheduler, unpaid orders keep their stock reserved and
licenses don't expire on time.

## 7. Running the app

**Docker**

```bash
docker build -t sapok-commerce .
docker run -d --env-file /secure/path/sapok.env -p 3000:3000 sapok-commerce
```

On start, the container runs `prisma migrate deploy` and then `next start`. To run several replicas,
run migrations as a separate release step instead, and set the `KV_*` variables so rate limits and demo
sandboxes are shared between replicas.

**Without Docker:** `pnpm install --frozen-lockfile && pnpm build && pnpm db:deploy && pnpm start`.

Put a reverse proxy or CDN in front to terminate TLS. Security headers (HSTS, nosniff, frame options)
are set by the app.

## 8. Go-live checklist

**Infrastructure**
- [ ] Wildcard DNS `*.sapoktech.xyz` and the app host point to the app
- [ ] Wildcard TLS certificate issued and auto-renewing; `https://anything.sapoktech.xyz` shows the "store not found" page, not a certificate error
- [ ] Proxy forwards the original `Host` header
- [ ] Production database has TLS, automated backups and a tested restore
- [ ] `pnpm db:deploy` applied; `pnpm db:seed` run once; Super Admin password stored and changed

**Secrets and configuration**
- [ ] All variables in section 3 set in the hosting secret store; no `.env` file in the image or repository
- [ ] `ENCRYPTION_KEY` generated fresh for production and backed up offline
- [ ] `STORE_PROTOCOL=https`, `APP_URL` uses https
- [ ] `TEST_DATABASE_URL` not set in production

**Payments**
- [ ] Platform Paystack **live** keys set; webhook URL configured in Paystack
- [ ] One real low-value subscription payment completed end to end: license activated, receipt emailed, shown in Admin → Subscription payments
- [ ] Demo access fee and duration reviewed in Admin → Settings
- [ ] A test vendor connected their own Paystack test keys, placed an order, and saw it confirmed through the webhook

**Email and sign-in**
- [ ] SMTP sends from a domain with SPF, DKIM and DMARC records
- [ ] Password-reset and invitation emails arrive and their links open on the right host
- [ ] Google OAuth redirect URI registered and consent screen published (if enabled)

**Operations**
- [ ] Scheduler calls `/api/jobs/run` every 5–10 minutes and returns 200 (Vercel: GitHub "Background jobs" workflow green)
- [ ] Redis (KV) configured: Admin → Settings shows "Redis (KV)" as connected
- [ ] CI workflow passing on `main`; branch protection requires it
- [ ] Uptime monitoring on the app host and one store host
- [ ] Error logging and alerting connected to your log platform
- [ ] `pnpm test` and `pnpm test:integration` pass on the release commit
- [ ] `/admin` reachable only by staff (consider IP allow-listing at the proxy)
