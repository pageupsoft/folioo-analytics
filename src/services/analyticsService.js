const db = require('../db');

const RETURNING_COLUMNS = `
  id,
  subscriber_id,
  template_id,
  session_id,
  event_type,
  url,
  duration_ms,
  metadata,
  created_at
`;

function normalizeRequiredString(value) {
  return value.trim();
}

function normalizeNullableString(value) {
  if (value === undefined || value === null) {
    return null;
  }

  return value.trim();
}

function normalizeNullableUuid(value) {
  if (value === undefined || value === null) {
    return null;
  }

  return value.trim();
}

function normalizeMetadata(value) {
  if (value === undefined) {
    return {};
  }

  return value;
}

function mapAnalyticsEvent(row) {
  return {
    id: row.id,
    subscriber_id: row.subscriber_id,
    template_id: row.template_id,
    session_id: row.session_id,
    event_type: row.event_type,
    url: row.url,
    duration_ms: row.duration_ms,
    metadata: row.metadata,
    created_at: row.created_at,
  };
}

async function createAnalyticsEvent(payload) {
  const subscriberId = payload.subscriber_id ?? payload.user_id;

  const result = await db.query(
    `INSERT INTO analytics_events
      (subscriber_id, template_id, session_id, event_type, url, duration_ms, metadata)
     VALUES
      ($1, $2, $3, $4, $5, $6, $7::jsonb)
     RETURNING ${RETURNING_COLUMNS}`,
    [
      normalizeRequiredString(subscriberId),
      normalizeNullableUuid(payload.template_id),
      normalizeRequiredString(payload.session_id),
      normalizeRequiredString(payload.event_type),
      normalizeNullableString(payload.url),
      payload.duration_ms ?? null,
      normalizeMetadata(payload.metadata),
    ],
  );

  return mapAnalyticsEvent(result.rows[0]);
}

async function replaceAnalyticsEvent(id, payload) {
  const subscriberId = payload.subscriber_id ?? payload.user_id;

  const result = await db.query(
    `UPDATE analytics_events
        SET subscriber_id = $2,
            template_id = $3,
            session_id = $4,
            event_type = $5,
            url = $6,
            duration_ms = $7,
            metadata = $8::jsonb
      WHERE id = $1
      RETURNING ${RETURNING_COLUMNS}`,
    [
      id,
      normalizeRequiredString(subscriberId),
      normalizeNullableUuid(payload.template_id),
      normalizeRequiredString(payload.session_id),
      normalizeRequiredString(payload.event_type),
      normalizeNullableString(payload.url),
      payload.duration_ms ?? null,
      normalizeMetadata(payload.metadata),
    ],
  );

  return result.rows[0] ? mapAnalyticsEvent(result.rows[0]) : null;
}

async function patchAnalyticsEvent(id, payload) {
  const updates = [];
  const values = [id];
  let parameterIndex = 2;
  const subscriberId = payload.subscriber_id ?? payload.user_id;

  if (payload.subscriber_id !== undefined || payload.user_id !== undefined) {
    updates.push(`subscriber_id = $${parameterIndex}`);
    values.push(normalizeRequiredString(subscriberId));
    parameterIndex += 1;
  }

  if (payload.template_id !== undefined) {
    updates.push(`template_id = $${parameterIndex}`);
    values.push(normalizeNullableUuid(payload.template_id));
    parameterIndex += 1;
  }

  if (payload.session_id !== undefined) {
    updates.push(`session_id = $${parameterIndex}`);
    values.push(normalizeRequiredString(payload.session_id));
    parameterIndex += 1;
  }

  if (payload.event_type !== undefined) {
    updates.push(`event_type = $${parameterIndex}`);
    values.push(normalizeRequiredString(payload.event_type));
    parameterIndex += 1;
  }

  if (payload.url !== undefined) {
    updates.push(`url = $${parameterIndex}`);
    values.push(normalizeNullableString(payload.url));
    parameterIndex += 1;
  }

  if (payload.duration_ms !== undefined) {
    updates.push(`duration_ms = $${parameterIndex}`);
    values.push(payload.duration_ms);
    parameterIndex += 1;
  }

  if (payload.metadata !== undefined) {
    updates.push(`metadata = $${parameterIndex}::jsonb`);
    values.push(normalizeMetadata(payload.metadata));
    parameterIndex += 1;
  }

  const result = await db.query(
    `UPDATE analytics_events
        SET ${updates.join(', ')}
      WHERE id = $1
      RETURNING ${RETURNING_COLUMNS}`,
    values,
  );

  return result.rows[0] ? mapAnalyticsEvent(result.rows[0]) : null;
}

module.exports = {
  createAnalyticsEvent,
  replaceAnalyticsEvent,
  patchAnalyticsEvent,
};
