CREATE TABLE groq_token_reservations (
  id uuid PRIMARY KEY,
  account_scope text NOT NULL,
  reserved_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  tokens integer NOT NULL CHECK (tokens BETWEEN 1 AND 8000)
);

CREATE INDEX groq_token_reservations_scope_time
  ON groq_token_reservations (account_scope, reserved_at);
