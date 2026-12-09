CREATE TABLE auth_sessions (
  id uuid PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_version integer NOT NULL,
  device text NOT NULL,
  remember boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  last_seen_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  refresh_generation integer NOT NULL DEFAULT 0 CHECK (refresh_generation >= 0)
);

CREATE INDEX auth_sessions_user_active_idx ON auth_sessions(user_id, expires_at) WHERE revoked_at IS NULL;

CREATE TABLE retired_legacy_access_tokens (
  digest bytea PRIMARY KEY,
  expires_at timestamptz NOT NULL
);
