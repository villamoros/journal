CREATE TABLE studio_import_operations (
  operation_id uuid PRIMARY KEY,
  edition_id text NOT NULL,
  base_revision text NOT NULL,
  fingerprint text NOT NULL,
  resulting_revision text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (edition_id, base_revision)
);

CREATE TABLE studio_edition_write_revisions (
  edition_id text PRIMARY KEY,
  revision text NOT NULL
);
