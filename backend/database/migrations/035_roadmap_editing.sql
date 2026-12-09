ALTER TABLE roadmap_milestones
  DROP CONSTRAINT roadmap_milestones_roadmap_id_position_key,
  ADD CONSTRAINT roadmap_milestones_roadmap_id_position_key UNIQUE (roadmap_id, position) DEFERRABLE;
