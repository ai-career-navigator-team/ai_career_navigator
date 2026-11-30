ALTER TABLE user_skills ADD COLUMN IF NOT EXISTS category text
  CHECK (category IN ('technical', 'soft', 'digital', 'language', 'management', 'creative', 'other'));

CREATE TABLE IF NOT EXISTS skill_assessment_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  skill_id integer NOT NULL REFERENCES user_skills(id) ON DELETE CASCADE,
  skill_name text NOT NULL,
  skill_key text NOT NULL,
  language text NOT NULL CHECK (language IN ('en', 'zh-CN')),
  difficulty text NOT NULL,
  questions jsonb NOT NULL,
  answers jsonb,
  evaluation jsonb,
  evaluation_claim uuid,
  claimed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  CHECK ((evaluation IS NULL) = (completed_at IS NULL))
);

CREATE INDEX IF NOT EXISTS skill_assessment_history_idx
  ON skill_assessment_attempts (skill_id, created_at DESC);

CREATE TABLE IF NOT EXISTS skill_development_plans (
  skill_id integer NOT NULL REFERENCES user_skills(id) ON DELETE CASCADE,
  language text NOT NULL CHECK (language IN ('en', 'zh-CN')),
  skill_key text NOT NULL,
  guidance jsonb NOT NULL,
  completed smallint[] NOT NULL DEFAULT '{}',
  PRIMARY KEY (skill_id, language)
);
