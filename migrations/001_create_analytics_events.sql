CREATE TABLE IF NOT EXISTS analytics_events (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id TEXT NOT NULL,
  session_id TEXT NOT NULL,
  event_type VARCHAR(80) NOT NULL,
  url TEXT,
  duration_ms INTEGER CHECK (duration_ms IS NULL OR duration_ms >= 0),
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT analytics_events_user_id_not_blank CHECK (btrim(user_id) <> ''),
  CONSTRAINT analytics_events_session_id_not_blank CHECK (btrim(session_id) <> ''),
  CONSTRAINT analytics_events_event_type_not_blank CHECK (btrim(event_type) <> '')
);

CREATE INDEX IF NOT EXISTS idx_analytics_events_user_id
ON analytics_events(user_id);

CREATE INDEX IF NOT EXISTS idx_analytics_events_session_id
ON analytics_events(session_id);

CREATE INDEX IF NOT EXISTS idx_analytics_events_created_at
ON analytics_events(created_at);

CREATE INDEX IF NOT EXISTS idx_analytics_events_event_type_created_at
ON analytics_events(event_type, created_at DESC);
