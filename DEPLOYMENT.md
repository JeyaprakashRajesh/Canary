# Canary Deployment and Provisioning

This document completes the Phase 10 infrastructure checklist with repeatable deployment and provisioning steps.

## 1) Deploy apps/web to Vercel

1. Create a new Vercel project from this repository.
2. Set Root Directory to `apps/web`.
3. Build command: `npm run build --workspace @canary/web`
4. Install command: `npm ci`
5. Output is managed by Next.js.

The repository includes `vercel.json` at the root with equivalent defaults.

## 2) Deploy apps/worker to Railway

1. Create a Railway project from this repository.
2. Service root can remain repository root.
3. Build command: `npm run build --workspace @canary/worker`
4. Start command: `npm run start --workspace @canary/worker`
5. Ensure Playwright runtime is available (Railway Nixpacks handles this for standard Node images).

The repository includes `apps/worker/railway.json` with these commands.

## 3) Provision MongoDB

Use either Atlas or Railway MongoDB plugin.

Required output value:
- `MONGODB_URL`

Recommended database name:
- `canary`

## 4) Provision Redis

Use Railway Redis plugin (or equivalent managed Redis).

Required output value:
- `REDIS_URL`

## 5) Configure environment variables

Configure these on both deployment targets:

### Web (`apps/web`)
- `NEXTAUTH_URL`
- `NEXTAUTH_SECRET`
- `MONGODB_URL`
- `REDIS_URL`

### Worker (`apps/worker`)
- `MONGODB_URL`
- `REDIS_URL`
- `WORKER_CONCURRENCY`

Use `.env.example` and `.env.production.example` as source-of-truth templates.

## 6) Post-deploy smoke checks

1. Open `/signup` and create an email/password account.
2. Create a scan from `/scan`.
3. Confirm worker updates status from `queued` to `complete`.
4. Confirm CSV and PDF exports download from `/scan/[id]`.
