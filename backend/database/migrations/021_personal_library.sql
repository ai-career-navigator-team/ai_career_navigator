CREATE TABLE saved_careers (
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  career_id integer NOT NULL REFERENCES career_roles(id) ON DELETE CASCADE,
  saved_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (user_id, career_id)
);
CREATE INDEX saved_careers_list_idx ON saved_careers (user_id, saved_at DESC, career_id DESC);

CREATE TABLE learning_notebooks (
  id uuid PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (user_id, id)
);
CREATE INDEX learning_notebooks_owner_idx ON learning_notebooks (user_id, updated_at DESC, id DESC);

CREATE TABLE learning_notes (
  id uuid PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  notebook_id uuid,
  resource_id text,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 12000),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY (user_id, notebook_id) REFERENCES learning_notebooks(user_id, id) ON DELETE SET NULL (notebook_id)
);
CREATE INDEX learning_notes_list_idx ON learning_notes (user_id, updated_at DESC, id DESC);
CREATE INDEX learning_notes_notebook_idx ON learning_notes (user_id, notebook_id);

CREATE TABLE learning_certificates (
  id uuid PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  issuer text NOT NULL CHECK (char_length(issuer) BETWEEN 1 AND 160),
  earned_on date,
  resource_id text,
  credential_url text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX learning_certificates_owner_idx ON learning_certificates (user_id, updated_at DESC, id DESC);
