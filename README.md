# SAPOK COMMERCE

Multi-tenant e-commerce platform by **SAPOK TECH**. Each vendor gets their own storefront at
`<store>.sapoktech.xyz` (or a custom domain), a dashboard to run it, and their own Paystack account for
sales. SAPOK TECH bills vendors for subscriptions and manages the platform from a private admin console.

| Area | Where | Who |
| --- | --- | --- |
| Marketing site, pricing, "Book a demo" | `/` on the app host | Public |
| Live demo (paid access, isolated sandbox) | `/demo` or `DEMO_HOST` | Prospects |
| Vendor dashboard | `/vendor` | Store owners and staff |
| Storefronts | `<store>.ROOT_DOMAIN` or custom domain | Shoppers |
| Admin console | `/admin` (not linked from any public page) | SAPOK TECH staff |

## Stack

Next.js 16 (App Router, Server Actions, Turbopack) · React 19 · TypeScript · PostgreSQL + Prisma 5 ·
Tailwind CSS 4 with Radix primitives · Paystack · Cloudinary · SMTP (nodemailer) · Vitest.

> This Next.js version differs from older releases. Check `node_modules/next/dist/docs/` before changing framework-level code.

## Getting started

Requirements: Node 20+, pnpm 11 (`corepack enable`), Docker.

```bash
pnpm install
cp .env.example .env          # then fill in ENCRYPTION_KEY at least (command is in the file)
pnpm db:up                    # Postgres on :5435 and Redis on :6381 (first start also creates sapok_commerce_test)
pnpm db:deploy                # apply migrations
pnpm db:seed                  # plans, platform settings, and the first Super Admin (password printed once)
pnpm dev
```

Then open:

- http://localhost:3000: marketing site
- http://localhost:3000/admin/login: admin console (seeded Super Admin)
- http://localhost:3000/vendor/login: vendor dashboard (create a vendor in the admin console first)
- http://&lt;store&gt;.localhost:3000: a storefront (browsers resolve `*.localhost` to your machine)

`pnpm sample:store` creates a ready-made store with products, delivery zones and a published theme,
and prints the owner's sign-in details. Use it for local testing only.

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` / `pnpm build` / `pnpm start` | Next.js |
| `pnpm typecheck` | TypeScript, no emit |
| `pnpm test` | Unit tests (no database or network needed) |
| `pnpm test:integration` | Integration tests against `TEST_DATABASE_URL` (migrated and wiped on each run) |
| `pnpm db:up` / `db:deploy` / `db:migrate` / `db:seed` / `db:studio` | Database |
| `pnpm jobs:run` | Run background jobs once from the CLI (same as `POST /api/jobs/run`) |
| `pnpm sample:store` | Create the local sample store |

## How it fits together

```
src/
  proxy.ts            Host routing: app host, demo host, store subdomains and custom domains
  app/
    (marketing)/      Public site and demo booking
    admin/            SAPOK admin console
    vendor/           Vendor dashboard
    store/[site]/     Storefront (rendered for store hosts via the proxy rewrite)
    demo/             Paywalled live demo, backed by in-memory state only
    api/              Paystack webhooks, jobs, Google sign-in
  server/             All business logic and data access (server-only)
    demo/             Demo sandbox; must never import server/db.ts (enforced by a test)
  lib/                Pure, shared rules: pricing, order states, licensing, entitlements, themes
  components/         UI kit (components/ui), dashboard (components/app), storefront (components/storefront)
prisma/               Schema, migrations, seed
tests/unit            Pure logic, security rules, demo isolation
tests/integration     Database behaviour: tenant isolation, stock concurrency, payment idempotency
docs/                 DEPLOYMENT.md (with checklist), openapi.yaml
```

### Rules the code enforces

- **Tenant isolation.** Every query in `src/server` is scoped by `tenantId` taken from the session or host, never from the browser.
- **Money.** Amounts are integer kobo. Checkout totals are recomputed on the server from database prices (`lib/pricing.ts`).
- **Payments.** A payment counts only after server-side verification with Paystack. Redirects and webhook bodies are never trusted. Confirmation is idempotent: concurrent callbacks, webhooks and retries confirm once.
- **Two kinds of money.** Vendors' customer sales go to each vendor's own Paystack account (their keys are encrypted with AES-256-GCM). SAPOK's key collects subscriptions and demo-access fees only, and dashboards never count vendor sales as SAPOK revenue.
- **Stock.** Reservation is a conditional `UPDATE` inside the checkout transaction, so stock can't be oversold under concurrency. Unpaid orders release their stock when the reservation window ends.
- **Licensing.** Expiry or suspension restricts access but never deletes data. Plan limits come from entitlements, never from plan names.
- **Themes.** Vendors edit structured, schema-validated settings only: internal links, https images and hex colours. No custom HTML or JavaScript.
- **Demo.** The sandbox has no database connection. Demo payments are simulated and never sent to Paystack. Only the demo access fee is a real payment.
- **Secrets.** All secrets are server-only (`server/env.ts`), with no `NEXT_PUBLIC_` secrets. Card numbers are never stored. Renewals keep Paystack's reusable authorization code plus the card brand and last four digits for display.

## Tests

```bash
pnpm test               # 121 unit tests
pnpm test:integration   # 16 integration tests (needs Docker Postgres and TEST_DATABASE_URL)
```

The integration suite refuses to run unless `TEST_DATABASE_URL` points to a separate database whose
name contains `test`, because it wipes that database first. It blanks SMTP and Paystack settings, so no
email or payment traffic leaves the machine.

## Deploying

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for DNS and wildcard SSL, environment variables,
Paystack and Google setup, the job scheduler and the go-live checklist. The HTTP endpoints that other
systems call (webhooks, jobs, OAuth) are described in [docs/openapi.yaml](docs/openapi.yaml).
