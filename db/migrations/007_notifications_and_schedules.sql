CREATE TABLE reader_series_follows (
  user_id text NOT NULL,
  series_key text NOT NULL,
  locale text NOT NULL CHECK (locale IN ('es', 'en')),
  PRIMARY KEY (user_id, locale, series_key)
);
CREATE INDEX reader_series_audience_idx ON reader_series_follows (locale, series_key);

CREATE TABLE series_publication_events (
  edition_id text NOT NULL,
  locale text NOT NULL,
  series_key text NOT NULL,
  PRIMARY KEY (edition_id, locale, series_key)
);

CREATE TABLE reader_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('reply', 'series')),
  target_id text NOT NULL,
  href text NOT NULL,
  title text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz
);
CREATE INDEX reader_notifications_recent_idx ON reader_notifications (user_id, created_at DESC, id DESC);
CREATE INDEX reader_notifications_unread_idx ON reader_notifications (user_id) WHERE read_at IS NULL;

CREATE TABLE studio_publication_schedules (
  edition_id text PRIMARY KEY,
  revision text NOT NULL,
  locale text NOT NULL CHECK (locale IN ('es', 'en')),
  slug text NOT NULL,
  title text NOT NULL,
  owner_id text NOT NULL,
  scheduled_at timestamptz NOT NULL,
  retry_at timestamptz NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'failed', 'published', 'cancelled')),
  error_code text,
  finished_at timestamptz
);
CREATE INDEX studio_publication_due_idx ON studio_publication_schedules (retry_at) WHERE status = 'pending';
