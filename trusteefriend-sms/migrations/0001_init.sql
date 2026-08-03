-- trusteefriend-sms initial schema.
-- Apply with: wrangler d1 migrations apply trusteefriend_sms --remote

CREATE TABLE IF NOT EXISTS sms_log (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  twilio_sid    TEXT,
  to_number     TEXT NOT NULL,
  template      TEXT,
  matter_id     TEXT,
  status        TEXT NOT NULL,          -- queued|sent|delivered|failed|undelivered|suppressed|inbound
  error_code    TEXT,
  direction     TEXT NOT NULL,          -- outbound|inbound
  body_preview  TEXT,                   -- first ~40 chars, for audit; avoid storing full PII-heavy bodies long-term
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sms_optout (
  number      TEXT PRIMARY KEY,         -- E.164
  reason      TEXT,                     -- keyword|manual
  created_at  TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sms_log_sid ON sms_log(twilio_sid);
CREATE INDEX IF NOT EXISTS idx_sms_log_to  ON sms_log(to_number);
