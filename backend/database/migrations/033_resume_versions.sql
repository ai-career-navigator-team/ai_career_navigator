ALTER TABLE resumes ADD COLUMN IF NOT EXISTS source_resume_id UUID REFERENCES resumes(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS resumes_version_history ON resumes (user_id, source_resume_id) WHERE source_resume_id IS NOT NULL;
