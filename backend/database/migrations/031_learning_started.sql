ALTER TABLE learning_resource_progress ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ;

UPDATE learning_resource_progress SET started_at = completed_at
WHERE started_at IS NULL AND completed_at IS NOT NULL;
