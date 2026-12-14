# KwaMadhe

Delicious food, delivered your way. A full-stack Kenyan food-ordering and delivery platform.

**Status:** All 10 build phases complete — auth, restaurants/food browsing, cart, checkout, orders, payments (architecture + webhook, gateway credentials not included), reviews, favorites, and the admin dashboard are all implemented and tested.

## Tech stack

- **Client:** React + Vite + TypeScript + Tailwind CSS v4, React Router, Axios, TanStack Query, React Hook Form + Zod, lucide-react, Recharts (admin dashboard, lazy-loaded), Vitest + React Testing Library
- **Server:** NestJS + TypeScript, Prisma ORM, PostgreSQL, JWT auth, Redis (caching, idempotency keys, token blacklist), Cloudinary (images), Helmet + compression, Jest

## Project structure

```
kwamadhe/
├── client/                 React frontend
├── server/                 NestJS backend + Prisma schema
├── .github/workflows/      CI (lint, test, build for both apps)
└── README.md
```

## Getting started

### Prerequisites

- Node.js 24+ (the CI workflow and lockfile dependencies are tested on Node 24)
- A PostgreSQL database (e.g. [Neon](https://neon.tech))
- A Redis instance
- A Cloudinary account
- An [Anthropic API key](https://console.anthropic.com) (powers the chat widget)

### 1. Backend

```bash
cd server
npm install
cp .env.example .env   # fill in DATABASE_URL, CLOUDINARY_*, REDIS_URL, JWT_SECRET, PAYMENT_WEBHOOK_SECRET, ANTHROPIC_API_KEY
npx prisma generate
npx prisma migrate dev --name init
npx prisma db seed  # idempotent demo data; production is blocked unless explicitly opted in
npm run start:dev
```

The API runs at `http://localhost:3000/api` (health check at `http://localhost:3000/health`, outside the `/api` prefix for hosting-platform probes).

> **Note:** `prisma generate` and `prisma migrate` download Prisma's query engine binaries from `binaries.prisma.sh` on first run — make sure that's reachable from wherever you run this (it's not needed again after the engine is cached locally).

### 2. Frontend

```bash
cd client
npm install
cp .env.example .env   # VITE_API_URL=http://localhost:3000/api
npm run dev
```

The app runs at `http://localhost:5173`.

## Testing

```bash
# Backend — unit tests for auth, coupon discount math, and payment webhook
# signature verification (Prisma-dependent files need `prisma generate` first)
cd server && npm run test

# Frontend — validation schemas, LoginPage, SearchBar debounce
cd client && npm run test
```

CI (`.github/workflows/ci.yml`) runs lint + test + build for both apps on every push, spinning up a real Postgres service for the backend job.

## Demo accounts (after seeding)

| Role     | Email                  | Password        |
|----------|-------------------------|------------------|
| Admin    | admin@kwamadhe.co.ke    | Admin@12345 (local demo only) |
| Customer | asha@example.com        | Customer@12345 (local demo only) |

Demo coupons: `WELCOME10` (10% off, KES 500 min), `FREESHIP` (KES 150 off, KES 1000 min).

## Environment variables

See `server/.env.example` and `client/.env.example`. Never commit real `.env` files — secrets (DB, Cloudinary, Redis, JWT, payment webhook) stay server-side only. The demo seed is idempotent and refuses to run in production unless `ALLOW_DEMO_SEED=true`, `SEED_ADMIN_PASSWORD`, and `SEED_CUSTOMER_PASSWORD` are explicitly configured.

## Chat widget

A floating assistant (bottom-right on every page) that can recommend food/restaurants and — for logged-in users — look up their own orders. It's a real NestJS endpoint (`POST /api/chat`) calling the Anthropic API server-side with tool use; the API key never reaches the browser.

- Guests can ask for food/restaurant recommendations; asking about orders while logged out gets a "please log in" reply — the assistant is told not to guess and has no tool access to any other user's data.
- Rate-limited to 15 requests/min per client.
- Conversation history lives in the browser tab only (no chat storage in the DB) — refreshing the page starts fresh.

## Security notes

- JWT auth is global by default (`@Public()` opts a route out); `@Roles('ADMIN')` gates admin routes
- Passwords hashed with bcrypt (12 rounds); logout blacklists the token in Redis until natural expiry
- All prices/totals/discounts are recalculated server-side — the frontend's numbers are previews only
- Payment status can only change via a signature-verified webhook (`x-webhook-signature`, HMAC-SHA256 over the raw body against `PAYMENT_WEBHOOK_SECRET`) or an authenticated admin override — never from an unauthenticated client claim
- Duplicate order submissions are blocked via a unique `Idempotency-Key`-backed constraint
- Helmet + scoped CORS + rate limiting (global 100/min, 5/min on login & register) + strict DTO validation (`whitelist`, `forbidNonWhitelisted`) on every endpoint

## Payment provider status

The current payment module creates pending payment records and accepts a generic HMAC-SHA256 webhook. It is not yet a provider-specific live payment integration: no M-Pesa Daraja, Pesapal, Stripe, or other provider checkout initiation and callback verification has been completed. Do not accept real customer payments until a provider is selected, its official signature/callback flow is implemented, and sandbox end-to-end tests pass. `PAYMENT_SECRET_KEY` is currently not consumed by the backend.

## Deployment

**Database:** Provision Postgres on Neon, Supabase, or Render, and set both `DATABASE_URL` (runtime connection) and `DIRECT_URL` (direct/unpooled connection used by Prisma migrations). Keep both values in the hosting environment; never commit real connection strings.

**Backend (Render/Railway):**
1. Set all vars from `server/.env.example` in the platform's environment settings (real values, not the placeholders), including `DATABASE_URL` and `DIRECT_URL`
2. Build command: `npm install && npx prisma generate && npx prisma migrate deploy`
3. Start command: `npm run start:prod`
4. Point the platform's health check at `/health`
5. Point your payment gateway's webhook URL at `https://your-backend/api/payments/webhook`, signed with `PAYMENT_WEBHOOK_SECRET`

**Frontend (Vercel):**
1. Root directory: `client`
2. Set `VITE_API_URL` to your deployed backend's `/api` URL
3. Build command: `npm run build`, output directory: `dist`

**Post-deploy checklist:**
- [ ] `prisma migrate deploy` ran against the production database
- [ ] `prisma db seed` run once if you want demo data (or seed your own)
- [ ] `FRONTEND_URL` on the backend matches the deployed frontend's origin (CORS)
- [ ] `JWT_SECRET` and `PAYMENT_WEBHOOK_SECRET` are long random values, not the placeholders
- [ ] Real payment gateway credentials wired in place of the generic HMAC webhook (see `PaymentsService.verifyWebhookSignature`)

## Scripts (server)

```bash
npm run prisma:generate
npm run prisma:migrate
npm run prisma:deploy   # production
npm run prisma:seed
npm run test            # unit tests
npm run start:prod      # production server
```

## Build phase status

1. ✅ Project scaffolding (client + server)
2. ✅ Prisma database schema
3. ✅ Authentication & authorization
4. ✅ Restaurants, categories, foods
5. ✅ Cart
6. ✅ Checkout & orders
7. ⚠️ Payment records and generic webhook scaffold complete; provider-specific live payments remain
8. ✅ Order tracking & reviews & favorites
9. ✅ Admin dashboard
10. ✅ Testing, security hardening, performance, deployment prep
