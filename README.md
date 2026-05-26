# Folioo Analytics

Lightweight Express.js backend for collecting authenticated-user analytics events and storing them in PostgreSQL.

## Setup

Install dependencies:

```bash
npm install
```

Create an environment file:

```bash
cp .env.example .env
```

Set these values in `.env`:

```bash
DATABASE_URL=postgres://username:password@localhost:5432/folioo_analytics
```

The API only allows browser requests from `https://www.folioo.in/`.

Run the migration manually with `psql`:

```bash
psql "$DATABASE_URL" -f migrations/001_create_analytics_events.sql
```

Start the development server:

```bash
npm run dev
```

Start the production server:

```bash
npm start
```

## Health Check

```bash
curl http://localhost:3000/health
```

Response:

```json
{
  "status": "ok"
}
```

## Send an Analytics Event

```bash
curl -i -X POST http://localhost:3000/analytics/event \
  -H "Content-Type: application/json" \
  -d '{
    "subscriber_id": "123",
    "template_id": "550e8400-e29b-41d4-a716-446655440000",
    "session_id": "abc-session-id",
    "event_type": "page_engagement",
    "url": "/dashboard",
    "duration_ms": 42000,
    "metadata": {
      "reason": "visibility_hidden"
    }
  }'
```

Successful requests return `204 No Content`.

## Replace an Analytics Event

```bash
curl -i -X PUT http://localhost:3000/analytics/event/1 \
  -H "Content-Type: application/json" \
  -d '{
    "subscriber_id": "123",
    "template_id": "550e8400-e29b-41d4-a716-446655440000",
    "session_id": "updated-session-id",
    "event_type": "page_engagement",
    "url": "/dashboard",
    "duration_ms": 30000,
    "metadata": {
      "reason": "manual_update"
    }
  }'
```

Successful requests return `200 OK` with the updated event payload.

## Template Page Tracking Script

A standalone browser integration script is available at [src/client/templatePageAnalyticsTracker.js](</D:/Ritesh Workspace/folio backend/folioo-analytics/src/client/templatePageAnalyticsTracker.js:1>).

What it does:
- Tracks only template detail URLs matching `/templates/:slug`
- Starts timing only when the current route is a template detail page and the user is logged in
- Pauses timing while the tab is hidden, then resumes when visible again
- Saves analytics on SPA route changes, tab close, browser close, and page unload
- Uses `navigator.sendBeacon()` first for unload reliability
- Queues failed events in `localStorage` and retries them later
- Reads the logged-in user from `localStorage.access_token`
- Reads the template UUID from template page meta tags such as `og:image`

Expected payload sent to the analytics API:

```json
{
  "subscriber_id": "subscriber-123",
  "template_id": "550e8400-e29b-41d4-a716-446655440000",
  "session_id": "browser-session-id",
  "event_type": "template_page_duration",
  "url": "/templates/fitness-template-5",
  "duration_ms": 12800,
  "metadata": {
    "template_slug": "fitness-template-5",
    "duration_seconds": 12.8,
    "reason": "pagehide"
  }
}
```

Example integration on `https://www.folioo.in/`:

```html
<script src="/js/templatePageAnalyticsTracker.js"></script>
<script>
  window.FoliooTemplateAnalyticsTracker.init({
    analyticsEndpoint: 'https://analytics.folioo.in/analytics/event',
    metadata: {
      app: 'folioo-web',
    },
  });
</script>
```

Integration notes:
- By default, the tracker only runs when `localStorage.access_token` exists and contains a JWT `sub`
- By default, the tracker uses JWT `sub` as `subscriber_id` and JWT `sid` as `session_id` when available
- By default, the tracker extracts the template UUID from meta tags like `og:image` or `twitter:image`
- By default, the tracker does not send cross-origin cookies or credentials with analytics requests
- The API accepts both `application/json` and `text/plain` JSON bodies for better unload/beacon compatibility
- `getCurrentUser()` can still be overridden if the site changes how auth is stored
- `getTemplateId()` can still be overridden if the site exposes the template UUID in a better source
- If login state becomes available after initialization, call `tracker.refresh()`

## Partially Update an Analytics Event

```bash
curl -i -X PATCH http://localhost:3000/analytics/event/1 \
  -H "Content-Type: application/json" \
  -d '{
    "template_id": null,
    "duration_ms": 45000,
    "metadata": {
      "reason": "tab_closed"
    }
  }'
```

Successful requests return `200 OK` with the updated event payload.
