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
CORS_ORIGIN=http://localhost:3000
```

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
    "user_id": "123",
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
