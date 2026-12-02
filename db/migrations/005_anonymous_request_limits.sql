CREATE TABLE anonymous_rate_windows (
  route text NOT NULL,
  bucket text NOT NULL,
  window_start timestamptz NOT NULL,
  requests integer NOT NULL CHECK (requests > 0),
  PRIMARY KEY (route, bucket, window_start)
);

CREATE INDEX anonymous_rate_windows_expiry_idx ON anonymous_rate_windows (window_start);
