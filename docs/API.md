# Canary API

All endpoints are served from `apps/web` via Next.js App Router API routes.

## Auth

Protected routes require authenticated session middleware in production.

## Endpoints

### POST /api/scans

Create a scan and enqueue worker job.

Request body:

```json
{
  "url": "https://example.com",
  "projectId": "optional_project_id"
}
```

Response `201`:

```json
{
  "scan": {
    "id": "scan_id",
    "url": "https://example.com",
    "status": "queued",
    "projectId": "project_id"
  }
}
```

### GET /api/scans/:id

Fetch scan status and violations.

Response `200`:

```json
{
  "scan": {
    "id": "scan_id",
    "url": "https://example.com",
    "status": "running",
    "violations": []
  }
}
```

### GET /api/scans/:id/export?format=csv

Returns CSV attachment.

### GET /api/scans/:id/export?format=pdf

Returns PDF attachment.

### GET /api/projects

List projects for current user.

### POST /api/projects

Create a project.

Request body:

```json
{
  "name": "Marketing site"
}
```

Response `201`:

```json
{
  "project": {
    "id": "project_id",
    "name": "Marketing site"
  }
}
```

## Typical client flow

1. Create scan with `POST /api/scans`.
2. Poll `GET /api/scans/:id` until `status` is `complete` or `failed`.
3. Download report from CSV/PDF export endpoints.
