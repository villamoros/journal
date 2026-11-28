CREATE TABLE privacy_receipts (
  id uuid PRIMARY KEY,
  browser_digest text NOT NULL,
  clerk_user_id text,
  scope text NOT NULL CHECK (scope IN ('cookies', 'account')),
  decision text NOT NULL CHECK (decision IN ('functional', 'essential', 'authorized')),
  version text NOT NULL,
  locale text NOT NULL CHECK (locale IN ('es', 'en')),
  surface text NOT NULL CHECK (surface IN ('banner', 'preferences', 'account-form')),
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK (
    (scope = 'cookies' AND decision IN ('functional', 'essential') AND surface IN ('banner', 'preferences'))
    OR (scope = 'account' AND decision = 'authorized' AND surface = 'account-form')
  )
);
CREATE INDEX privacy_browser_receipts ON privacy_receipts(browser_digest, scope, recorded_at DESC, id DESC);
CREATE INDEX privacy_account_receipts ON privacy_receipts(clerk_user_id, version) WHERE scope = 'account';
CREATE INDEX privacy_receipts_recent ON privacy_receipts(recorded_at DESC, id DESC);
