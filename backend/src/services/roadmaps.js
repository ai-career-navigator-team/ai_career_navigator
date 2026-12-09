import { randomUUID } from 'node:crypto';
import { recordId } from './account-input.js';
import { getSavedCareerMatch } from './career-match.js';
import { activeCareerBySlug, validateCareerSlug } from './career-catalog.js';
import { catalogLanguage } from './challenge-catalog.js';
import { challengeProgress } from './practical-challenges.js';
import { resumeAdvice } from './resume-ai.js';
import { consentedResume } from './resumes.js';
import { roadmapResumeContext } from './roadmap-resume.js';
import { planRoadmap } from './roadmap-plan.js';
import { compareSkillsToCareers } from './skill-comparison.js';
import { buildUserContext } from './user-context.js';
import { listUserSkills, skillsBody, skillsError } from './user-skills.js';

const pageSize = 20;
const readRoadmaps = `
  SELECT r.id, r.assessment_session_id, r.language, r.profession, r.prioritized_skills,
         r.personalization, r.weekly_study_minutes, r.created_at, r.archived_at,
         COALESCE(jsonb_agg(to_jsonb(m) - 'roadmap_id' ORDER BY m.position)
           FILTER (WHERE m.id IS NOT NULL), '[]'::jsonb) AS milestones
  FROM roadmaps r LEFT JOIN roadmap_milestones m ON m.roadmap_id = r.id
`;

function presentRoadmap(roadmap) {
  const { milestones, weekly_study_minutes: weeklyMinutes } = roadmap;
  const totalMinutes = milestones.reduce((sum, { estimated_minutes }) => sum + estimated_minutes, 0);
  const completed = milestones.filter(({ completed_at }) => completed_at !== null);
  return {
    ...roadmap,
    study_plan: {
      estimated_minutes: totalMinutes,
      estimated_weeks: Math.ceil(totalMinutes / weeklyMinutes),
    },
    progress: {
      completed_milestones: completed.length,
      total_milestones: milestones.length,
      completed_estimated_minutes: completed.reduce((sum, { estimated_minutes }) => sum + estimated_minutes, 0),
    },
  };
}

export async function readRoadmap(database, userId, id) {
  const { rows: [roadmap] } = await database.query(
    `${readRoadmaps} WHERE r.user_id = $1 AND r.id = $2 GROUP BY r.id`,
    [userId, id],
  );
  if (!roadmap) throw skillsError(404, 'Roadmap not found');
  return presentRoadmap(roadmap);
}

export async function latestRoadmap(database, userId) {
  const { rows: [roadmap] } = await database.query(
    `${readRoadmaps} WHERE r.user_id = $1 AND r.archived_at IS NULL
     GROUP BY r.id ORDER BY r.created_at DESC, r.id DESC LIMIT 1`,
    [userId],
  );
  return roadmap ? presentRoadmap(roadmap) : undefined;
}

export async function listRoadmaps(database, userId, offset, status = 'active') {
  const { rows } = await database.query(
    `${readRoadmaps} WHERE r.user_id = $1
     AND ($4 = 'all' OR (r.archived_at IS NOT NULL) = ($4 = 'archived')) GROUP BY r.id
     ORDER BY r.created_at DESC, r.id DESC LIMIT $2 OFFSET $3`,
    [userId, pageSize + 1, offset, status],
  );
  return {
    roadmaps: rows.slice(0, pageSize).map(presentRoadmap),
    next_offset: rows.length > pageSize ? offset + pageSize : null,
  };
}

export async function archiveRoadmap(database, userId, id, raw) {
  const { archived } = skillsBody(raw, ['archived']);
  if (typeof archived !== 'boolean') throw skillsError(400, 'archived must be a boolean');
  const { rows: [roadmap] } = await database.query(
    `UPDATE roadmaps
     SET archived_at = CASE WHEN $3 THEN COALESCE(archived_at, clock_timestamp()) ELSE NULL END
     WHERE user_id = $1 AND id = $2 RETURNING id, archived_at`,
    [userId, id, archived],
  );
  if (!roadmap) throw skillsError(404, 'Roadmap not found');
  return roadmap;
}

export async function deleteRoadmap(database, userId, id) {
  const { rowCount } = await database.query('DELETE FROM roadmaps WHERE user_id = $1 AND id = $2', [userId, id]);
  if (!rowCount) throw skillsError(404, 'Roadmap not found');
}

export async function duplicateRoadmap(database, userId, id) {
  const copyId = randomUUID();
  const { rowCount } = await database.query(
    `WITH copied AS (
       INSERT INTO roadmaps (id, user_id, assessment_session_id, language, profession,
         prioritized_skills, personalization, weekly_study_minutes)
       SELECT $3, user_id, assessment_session_id, language, profession, prioritized_skills,
         personalization, weekly_study_minutes
       FROM roadmaps WHERE user_id = $1 AND id = $2 RETURNING id
     ), milestones AS (
       INSERT INTO roadmap_milestones (id, roadmap_id, position, title, objective, action, outcome,
         estimated_minutes, resources, challenges, skill_keys, notes)
       SELECT gen_random_uuid(), copied.id, m.position, m.title, m.objective, m.action, m.outcome,
         m.estimated_minutes, m.resources, m.challenges, m.skill_keys, m.notes
       FROM copied CROSS JOIN roadmap_milestones m WHERE m.roadmap_id = $2
     ) SELECT id FROM copied`, [userId, id, copyId],
  );
  if (!rowCount) throw skillsError(404, 'Roadmap not found');
  return readRoadmap(database, userId, copyId);
}

function validateMinutes(value, minimum, maximum, field) {
  if (!Number.isInteger(value) || value < minimum || value > maximum) {
    throw skillsError(400, `${field} must be an integer between ${minimum} and ${maximum}`);
  }
  return value;
}

export async function createRoadmap(database, userId, raw) {
  const { profession_slug: slug, career_source: source = slug === undefined ? 'top_match' : 'match',
    language, weekly_study_minutes: weeklyMinutes = 180, resume_context: resumeContext } =
    skillsBody(raw, ['profession_slug', 'career_source', 'language', 'weekly_study_minutes', 'resume_context']);
  if (!['top_match', 'match', 'catalog'].includes(source)) {
    throw skillsError(400, 'career_source must be top_match, match, or catalog');
  }
  if (source === 'top_match') {
    if (slug !== undefined) throw skillsError(400, 'Omit profession_slug for top_match');
  } else {
    validateCareerSlug(slug);
  }
  validateMinutes(weeklyMinutes, 30, 2400, 'weekly_study_minutes');
  if (language !== undefined) catalogLanguage(language);
  const resume = await consentedResume(database, userId, resumeContext);

  const match = await getSavedCareerMatch(database, userId);
  const recommendation = source === 'top_match'
    ? match?.professions[0] : match?.professions.find((profession) => profession.slug === slug);
  if (source !== 'catalog' && !recommendation) {
    throw skillsError(404, 'Profession not found in the latest Career Match');
  }
  const role = await activeCareerBySlug(database, source === 'catalog' ? slug : recommendation.slug);
  const { profile } = await buildUserContext(database, userId, { loadAssessment: false });
  const skills = await listUserSkills(database, userId);
  const practice = await challengeProgress(database, userId);
  const selectedLanguage = catalogLanguage(language ?? profile?.preferred_language ?? match?.language);
  const translation = role.market_pulse?.translations?.[selectedLanguage];
  const profession = { id: role.id, slug: role.slug, title: translation?.title ?? role.title };
  const comparison = compareSkillsToCareers(skills, [role], selectedLanguage);
  const requirements = comparison.careers[0].requirements.map(({ key, name, priority, status, evidence, current_level }) =>
    ({ key, name, priority, status, evidence, current_level }));
  const resumeContextForPlan = roadmapResumeContext(resume, role, requirements, selectedLanguage);
  const resumePlanning = resumeContextForPlan?.hasEvidence ? resumeContextForPlan : null;
  const gaps = requirements.filter(({ priority }) => priority !== 'none');
  const prioritizedSkills = (resumePlanning?.priorities ?? (gaps.length ? gaps : requirements)).slice(0, 6);
  const plan = await planRoadmap(database, {
    userId, role, profession, language: selectedLanguage, weeklyMinutes, profile, match, recommendation, skills, practice, prioritizedSkills, resumePlanning,
  });
  const id = randomUUID();
  await database.query(
    `WITH saved AS (
       INSERT INTO roadmaps (id, user_id, assessment_session_id, language, profession,
         prioritized_skills, personalization, weekly_study_minutes)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, $8)
       RETURNING id
     )
     INSERT INTO roadmap_milestones
       (id, roadmap_id, position, title, objective, action, outcome, estimated_minutes, resources, challenges, skill_keys)
     SELECT m.id, saved.id, m.position, m.title, m.objective, m.action, m.outcome, m.estimated_minutes, m.resources, m.challenges, m.skill_keys
     FROM saved CROSS JOIN jsonb_to_recordset($9::jsonb) AS m(
       id uuid, position smallint, title text, objective text, action text, outcome text, estimated_minutes integer,
       resources jsonb, challenges jsonb, skill_keys text[]
     )`,
    [id, userId, match?.assessment_session_id ?? null, selectedLanguage, JSON.stringify(profession),
      JSON.stringify(prioritizedSkills), JSON.stringify(plan.personalization), weeklyMinutes,
      JSON.stringify(plan.milestones.map((milestone) => ({ ...milestone, id: randomUUID() })))],
  );
  const roadmap = await readRoadmap(database, userId, id);
  if (resume) {
    roadmap.resume_guidance = await resumeAdvice(database, userId, resume, 'my_roadmap', {
      profession: profession.title,
      weekly_study_minutes: weeklyMinutes,
      prioritized_skills: prioritizedSkills.map(({ name }) => name),
    }, selectedLanguage, false);
  }
  return roadmap;
}

function validateText(value, limit, field) {
  if (typeof value !== 'string' || value.includes('\0') || !value.trim() || value.trim().length > limit) {
    throw skillsError(400, `${field} must be nonempty text of at most ${limit} characters`);
  }
  return value.trim();
}

export async function addMilestone(database, userId, roadmapId, raw) {
  const { title, action, outcome, estimated_minutes: minutes } = skillsBody(raw, ['title', 'action', 'outcome', 'estimated_minutes']);
  const values = [userId, roadmapId, randomUUID(), validateText(title, 120, 'title'), validateText(action, 400, 'action'),
    validateText(outcome, 240, 'outcome'), validateMinutes(minutes, 5, 2400, 'estimated_minutes')];
  try {
    const { rowCount } = await database.query(
      `WITH owned AS (SELECT id FROM roadmaps WHERE user_id = $1 AND id = $2 FOR UPDATE),
       unused AS (
         SELECT available.position FROM generate_series(1, 12) AS available(position)
         WHERE NOT EXISTS (SELECT 1 FROM roadmap_milestones WHERE roadmap_id = $2 AND position = available.position)
         ORDER BY available.position > COALESCE((SELECT max(position) FROM roadmap_milestones WHERE roadmap_id = $2), 0) DESC,
           available.position LIMIT 1
       )
       INSERT INTO roadmap_milestones (id, roadmap_id, position, title, action, outcome, estimated_minutes, resources, challenges, skill_keys)
       SELECT $3, owned.id, unused.position, $4, $5, $6, $7, '[]', '[]', '{}' FROM owned CROSS JOIN unused`, values,
    );
    if (!rowCount) {
      await readRoadmap(database, userId, roadmapId);
      throw skillsError(409, 'This roadmap already has 12 milestones');
    }
  } catch (error) {
    if (error.constraint === 'roadmap_milestones_roadmap_id_position_key') throw skillsError(409, 'Milestone order changed. Reload the roadmap.');
    throw error;
  }
  return readRoadmap(database, userId, roadmapId);
}

export async function orderMilestones(database, userId, roadmapId, raw) {
  const { milestone_ids: ids } = skillsBody(raw, ['milestone_ids']);
  if (!Array.isArray(ids) || ids.length < 1 || ids.length > 12 || new Set(ids).size !== ids.length) {
    throw skillsError(400, 'Supply all milestone IDs in the new order');
  }
  ids.forEach(id => recordId(id, 'milestone ID'));
  try {
    const { rowCount } = await database.query(
      `WITH owned AS (SELECT id FROM roadmaps WHERE user_id = $1 AND id = $2 FOR UPDATE),
       requested AS (SELECT id, position FROM unnest($3::uuid[]) WITH ORDINALITY AS items(id, position))
       UPDATE roadmap_milestones m SET position = requested.position, updated_at = clock_timestamp()
       FROM owned, requested WHERE m.roadmap_id = owned.id AND m.id = requested.id
       AND (SELECT count(*) FROM roadmap_milestones WHERE roadmap_id = owned.id) = cardinality($3::uuid[])
       AND (SELECT count(*) FROM roadmap_milestones WHERE roadmap_id = owned.id AND id = ANY($3::uuid[])) = cardinality($3::uuid[])`,
      [userId, roadmapId, ids],
    );
    if (rowCount !== ids.length) {
      await readRoadmap(database, userId, roadmapId);
      throw skillsError(409, 'Milestones changed. Reload the roadmap.');
    }
  } catch (error) {
    if (error.constraint === 'roadmap_milestones_roadmap_id_position_key') throw skillsError(409, 'Milestone order changed. Reload the roadmap.');
    throw error;
  }
  return readRoadmap(database, userId, roadmapId);
}

export async function removeMilestone(database, userId, roadmapId, milestoneId) {
  const { rowCount } = await database.query(
    `DELETE FROM roadmap_milestones m USING roadmaps r
     WHERE r.user_id = $1 AND r.id = $2 AND m.roadmap_id = r.id AND m.id = $3`, [userId, roadmapId, milestoneId],
  );
  if (!rowCount) throw skillsError(404, 'Roadmap milestone not found');
  return readRoadmap(database, userId, roadmapId);
}

export async function updateMilestone(database, userId, roadmapId, milestoneId, raw) {
  const fields = ['title', 'action', 'outcome', 'estimated_minutes', 'notes', 'completed'];
  const body = skillsBody(raw, fields);
  if (!Object.keys(body).length) throw skillsError(400, 'Supply at least one milestone field');
  const { title, action, outcome, estimated_minutes: minutes, notes, completed } = body;
  const hasNotes = Object.hasOwn(body, 'notes');
  if (completed !== undefined && typeof completed !== 'boolean') throw skillsError(400, 'completed must be a boolean');
  const updated = await database.query(
    `UPDATE roadmap_milestones AS m
     SET title = COALESCE($4, m.title), action = COALESCE($5, m.action), outcome = COALESCE($6, m.outcome),
         estimated_minutes = COALESCE($7, m.estimated_minutes),
         notes = CASE WHEN $8 THEN $9 ELSE m.notes END,
         completed_at = CASE WHEN $10::boolean IS TRUE THEN COALESCE(m.completed_at, clock_timestamp())
            WHEN $10 IS FALSE THEN NULL ELSE m.completed_at END,
         updated_at = clock_timestamp()
     FROM roadmaps r WHERE r.user_id = $1 AND r.id = $2 AND m.roadmap_id = r.id AND m.id = $3`,
    [userId, roadmapId, milestoneId,
      title === undefined ? null : validateText(title, 120, 'title'),
      action === undefined ? null : validateText(action, 400, 'action'),
      outcome === undefined ? null : validateText(outcome, 240, 'outcome'),
      minutes === undefined ? null : validateMinutes(minutes, 5, 2400, 'estimated_minutes'),
      hasNotes, notes == null ? null : validateText(notes, 1000, 'notes'), completed ?? null],
  );
  if (!updated.rowCount) throw skillsError(404, 'Roadmap milestone not found');
  return readRoadmap(database, userId, roadmapId);
}
