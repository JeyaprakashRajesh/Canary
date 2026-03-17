# Canary

Automated accessibility auditing SaaS. Paste a URL and get a WCAG-focused report with violation details, fix suggestions, contrast checks, and CSV/PDF export.

## Monorepo layout

- `apps/web`: Next.js app (UI + API routes)
- `apps/worker`: scanner + queue worker
- `packages/db`: Prisma schema and client exports
- `packages/types`: shared TypeScript types

## Architecture overview

1. User submits URL from web app.
2. `POST /api/scans` stores a queued scan and enqueues BullMQ job.
3. Worker consumes queue job, runs Playwright + axe scan, computes contrast, generates fixes.
4. Worker persists violations/fixes/contrast results in MongoDB.
5. UI polls scan status and renders report; exports are generated as CSV/PDF.

## Prerequisites

- Node.js 20+
- npm 10+
- MongoDB instance
- Redis instance

## Setup

1. Install dependencies:

```bash
npm ci
```

2. Create environment file from template:

```bash
cp .env.example .env
```

3. Update variables in `.env`.

4. Build all packages:

```bash
npm run build
```

## Run locally

### Start web and worker in parallel

```bash
npm run dev
```

### Run only web

```bash
npm run dev --workspace @canary/web
```

### Run only worker

```bash
npm run dev --workspace @canary/worker
```

## Quality gates

```bash
npm run lint
npm run type-check
npm run test
```

## Deploy

See `DEPLOYMENT.md` for Vercel + Railway setup, provisioning, and environment variable configuration.

## API quick links

- API reference: `docs/API.md`
- Contributing guide: `CONTRIBUTING.md`
- Public sample report page: `/sample-report`

## License

MIT. See `LICENSE`.
