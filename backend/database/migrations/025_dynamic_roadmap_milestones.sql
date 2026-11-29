ALTER TABLE roadmap_milestones
    DROP CONSTRAINT roadmap_milestones_position_check,
    ADD CONSTRAINT roadmap_milestones_position_check CHECK (position BETWEEN 1 AND 12),
    ADD COLUMN objective text CHECK (char_length(btrim(objective)) BETWEEN 1 AND 240);
