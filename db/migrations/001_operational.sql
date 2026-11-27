CREATE TABLE community_entries (
  id text PRIMARY KEY, kind text NOT NULL, locale text NOT NULL, title text, body text NOT NULL,
  author_id text NOT NULL, author_name text NOT NULL, tags jsonb NOT NULL DEFAULT '[]',
  created_at bigint NOT NULL, edited_at bigint, status text NOT NULL DEFAULT 'visible'
    CHECK (status IN ('visible', 'hidden', 'deleted')),
  parent_id text REFERENCES community_entries(id) DEFERRABLE INITIALLY DEFERRED, article_id text, article_slug text
);
CREATE INDEX community_feed_idx ON community_entries(locale, status, kind, created_at DESC);
CREATE INDEX community_parent_idx ON community_entries(parent_id, status, created_at);
CREATE INDEX community_article_idx ON community_entries(article_id, status, created_at);
CREATE INDEX community_author_idx ON community_entries(author_id, kind, created_at DESC);
CREATE TABLE community_reports (
  entry_id text NOT NULL REFERENCES community_entries(id), reporter_id text NOT NULL, reason text NOT NULL,
  created_at bigint NOT NULL, resolved_at bigint, PRIMARY KEY (entry_id, reporter_id)
);
CREATE INDEX community_open_reports_idx ON community_reports(entry_id) WHERE resolved_at IS NULL;
CREATE TABLE community_audit (
  id text PRIMARY KEY, entry_id text NOT NULL REFERENCES community_entries(id),
  actor_id text NOT NULL, decision text NOT NULL, reason text NOT NULL, created_at bigint NOT NULL
);
CREATE TABLE community_rate (actor_id text NOT NULL, created_at bigint NOT NULL);
CREATE INDEX community_rate_actor_idx ON community_rate(actor_id, created_at);
CREATE INDEX community_rate_time_idx ON community_rate(created_at);

CREATE TABLE newsletter_drafts (
  id text PRIMARY KEY, title text NOT NULL, subject_es text NOT NULL, subject_en text NOT NULL,
  body_es text NOT NULL, body_en text NOT NULL, revision integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE editorial_plans (
  id text PRIMARY KEY, title text NOT NULL, day text NOT NULL, language text NOT NULL CHECK (language IN ('es', 'en'))
);
CREATE INDEX editorial_plans_day ON editorial_plans(day);

CREATE TABLE reader_state (
  clerk_user_id text PRIMARY KEY, state jsonb NOT NULL, revision integer NOT NULL CHECK (revision >= 1)
);
CREATE TABLE profiles (
  clerk_user_id text PRIMARY KEY, display_name text, avatar_url text,
  source_updated_at_ms bigint NOT NULL, event_at_ms bigint NOT NULL, deleted boolean NOT NULL
);
CREATE TABLE webhook_events (
  provider text NOT NULL, idempotency_key text NOT NULL, event_type text NOT NULL,
  metadata jsonb NOT NULL, status text NOT NULL DEFAULT 'received', received_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (provider, idempotency_key)
);
