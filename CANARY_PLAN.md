# Canary — Implementation Plan

> Automated accessibility auditing SaaS. Paste a URL, get a full WCAG report with violation details, fix suggestions, contrast ratios, and code diffs. Export as CSV or PDF.

---

## Phase 1 — Project scaffold

- [x] Initialise Turborepo monorepo (`npx create-turbo@latest`)
- [x] Configure `turbo.json` with `build`, `dev`, `lint` pipelines
- [x] Create `apps/web` — Next.js 14 app with App Router
- [x] Create `apps/worker` — standalone Node.js service
- [x] Create `packages/db` — Prisma client + schema
- [x] Create `packages/types` — shared TypeScript interfaces
- [x] Add root `package.json` with workspaces
- [x] Set up ESLint + Prettier across all packages
- [x] Add `.env.example` with all required variables

---

## Phase 2 — Database schema

- [x] Install Prisma and initialise with MongoDB provider
- [x] Define `User` model (id, email, createdAt)
- [x] Define `Project` model (id, name, userId, createdAt)
- [x] Define `Scan` model (id, url, status, projectId, createdAt)
- [x] Define `Violation` model (id, scanId, type, wcagLevel, selector, impact)
- [x] Define `Fix` model (id, violationId, codeBefore, codeAfter, description)
- [x] Define `ContrastResult` model (id, violationId, ratio, required, fg, bg)
- [x] Push schema to MongoDB (`prisma db push`)
- [x] Seed script for local development

---

## Phase 3 — Scanner core (`apps/worker`)

- [x] Install Playwright and axe-core
- [x] `scanner.ts` — launch headless Chromium, navigate to URL
- [x] Wait for `networkidle` before injecting axe
- [x] Inject axe-core via `page.evaluate()` and run `axe.run()`
- [x] Parse axe violations array into typed `Violation[]`
- [x] Extract raw HTML snippet per violation using Playwright
- [x] Resolve computed foreground + background colours for contrast checks
- [x] Calculate contrast ratio using WCAG relative luminance formula
- [x] Map axe rule IDs to WCAG success criteria and level (A / AA / AAA)

---

## Phase 4 — Fix suggestion engine (`apps/worker/fixer.ts`)

- [x] Map `aria-label` violations → suggest `aria-label="..."` on element
- [x] Map `label` violations → suggest `<label for="id">` wrapping pattern
- [x] Map `image-alt` violations → suggest `alt=""` (decorative) or descriptive alt
- [x] Map contrast violations → compute nearest compliant hex (HSL lightness shift)
- [x] Map `aria-labelledby` violations → suggest pointing to existing text node
- [x] Generate `codeBefore` from extracted HTML snippet
- [x] Generate `codeAfter` with fix applied as a clean diff
- [x] Return structured `Fix` object per violation

---

## Phase 5 — Job queue (`apps/worker/queue.ts`)

- [x] Install BullMQ and connect to Redis
- [x] Define `scan` job with payload `{ scanId, url }`
- [x] Worker picks up job → runs scanner → saves violations to DB
- [x] Update `Scan.status` (`queued` → `running` → `complete` / `failed`)
- [x] Handle errors and retry logic (max 3 attempts)
- [x] Emit job progress events for live UI updates

---

## Phase 6 — Report exporters

### CSV (`apps/worker/exporters/csv.ts`)
- [x] Install `csv-stringify`
- [x] Flatten violations + fixes + contrast results into rows
- [x] Columns: `wcag_level`, `violation_type`, `selector`, `impact`, `contrast_ratio`, `required_ratio`, `code_before`, `code_after`, `fix_description`
- [x] Stream CSV buffer and return for download

### PDF (`apps/worker/exporters/pdf.ts`)
- [x] Install `puppeteer`
- [x] Build HTML report template (summary + violation cards)
- [x] Include colour contrast swatches with hex values
- [x] Include code diffs (before / after blocks)
- [x] Render HTML → PDF via `page.pdf()`
- [x] Return PDF buffer for download

---

## Phase 7 — API routes (`apps/web`)

- [x] `POST /api/scans` — validate URL, create Scan record, enqueue job
- [x] `GET /api/scans/[id]` — return scan status + violations
- [x] `GET /api/scans/[id]/export?format=csv` — stream CSV download
- [x] `GET /api/scans/[id]/export?format=pdf` — stream PDF download
- [x] `GET /api/projects` — list user's projects
- [x] `POST /api/projects` — create project
- [x] Middleware: auth check on all `/api` routes

---

## Phase 8 — Authentication

- [x] Install NextAuth.js
- [x] Configure GitHub OAuth provider
- [x] Configure Google OAuth provider
- [x] Session strategy: JWT
- [x] Protect dashboard + scan routes
- [x] Store user in DB on first sign-in (`User` upsert)

---

## Phase 9 — Web UI (`apps/web`)

### Layout
- [x] Root layout with nav (logo, links, user menu)
- [x] Auth pages: sign in, sign up

### Dashboard (`/dashboard`)
- [x] List user's recent scans with status badges
- [x] List projects with scan counts
- [x] Quick-scan input field (URL → triggers new scan)

### New scan (`/scan`)
- [x] URL input form with validation
- [x] Project selector (or create new)
- [x] Submit triggers `POST /api/scans`
- [x] Redirect to live results page

### Live results (`/scan/[id]`)
- [x] Poll scan status every 2 seconds until `complete`
- [x] Progress indicator while scan is running
- [x] Violation summary: total count, breakdown by WCAG level
- [x] Violation cards: type, selector, impact, WCAG criterion
- [x] Expandable fix panel per card: code before/after, fix description
- [x] Contrast violations: show colour swatches + ratio badge
- [x] Export bar: CSV button + PDF button

### Report view (`/report/[id]`)
- [x] Static, shareable report page
- [x] Full violation list with all details
- [x] Export buttons (CSV, PDF)

---

## Phase 10 — Infrastructure

- [x] Deploy `apps/web` to Vercel
- [x] Deploy `apps/worker` to Railway (needs Playwright runtime)
- [x] Provision MongoDB (Atlas or Railway)
- [x] Provision Redis on Railway
- [x] Configure environment variables on both platforms
- [x] Set up GitHub Actions CI: lint, type-check, test on PR
- [x] Add Lighthouse CI action for Canary's own accessibility score (dogfood)

---

## Phase 11 — Testing

- [x] Unit tests for contrast ratio calculation (known pairs)
- [x] Unit tests for fix suggestion engine (per violation type)
- [x] Unit tests for CSV/PDF exporters (output shape)
- [x] Integration test: scan a known-bad HTML fixture, assert violations
- [x] E2E test (Playwright): submit URL → wait for report → verify export buttons

---

## Phase 12 — Polish + launch

- [x] README with setup instructions, architecture overview, contributing guide
- [x] `CONTRIBUTING.md` with PR conventions
- [x] API docs (how to trigger scans, fetch reports programmatically)
- [x] Open-source license (MIT)
- [x] Demo instance with a public sample report
- [x] GitHub repository with issue templates

---

## Stack summary

| Layer | Technology |
|---|---|
| Frontend | Next.js 14, Tailwind CSS, shadcn/ui |
| Backend | Next.js API routes |
| Scanner | Playwright, axe-core |
| Queue | BullMQ + Redis |
| Database | MongoDB + Prisma |
| Auth | NextAuth.js |
| CSV export | csv-stringify |
| PDF export | Puppeteer |
| Monorepo | Turborepo |
| Hosting (web) | Vercel |
| Hosting (worker) | Railway |
