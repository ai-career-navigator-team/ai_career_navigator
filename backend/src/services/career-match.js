import { academicDirections } from './academic-directions.js';
import { accountAiBudget } from './ai-limits.js';
import { evaluateAnswers, loadActiveCareers } from './assessment.js';
import { alignRecommendationScores } from './assessment-ranking.js';
import { catalogLanguage, challengePracticeDetails } from './challenge-catalog.js';
import { addEnrichment, enrichRecommendations } from './gemini.js';
import { challengeProgress } from './practical-challenges.js';
import { resumeAdvice, resumeEvidence } from './resume-ai.js';
import { addCareerEvidence, careerEvidence } from './career-match-evidence.js';
import { consentedResume } from './resumes.js';
import { compareSkillsToCareers } from './skill-comparison.js';
import { buildUserContext, latestCompletedAssessment } from './user-context.js';
import { listUserSkills, skillsBody, skillsError } from './user-skills.js';

function requireAssessment(assessment) {
  if (!assessment) throw skillsError(404, 'Complete an assessment to get career recommendations');
  return assessment;
}

function localizeRecommendations(recommendations, language) {
  if (language !== 'zh-CN') return recommendations;
  const professions = recommendations.professions.map((role) => {
    const translation = role.market_pulse?.translations?.[language];
    return {
      ...role, title: translation?.title ?? role.title, summary: translation?.summary ?? role.summary,
    };
  });
  return { ...recommendations, professions };
}

function matchDetails(professions, skills, history, language) {
  return {
    skill_gaps: compareSkillsToCareers(skills, professions, language),
    skills,
    challenge_practice: {
      scope: 'practice_activity',
      history: history.map((item) => ({ ...item, ...challengePracticeDetails(item.challenge_id, language) })),
    },
  };
}

function legacySnapshot(assessment) {
  const { trait_scores, recommended_roles: professions } = assessment;
  const language = professions.some(({ reason }) => typeof reason === 'string' && /\p{Script=Han}/u.test(reason))
    ? 'zh-CN' : 'en';
  return {
    language, trait_scores,
    ...addEnrichment({ directions: [], specializations: [], professions }, { reason: 'not_saved' }, language),
  };
}

export async function getSavedCareerMatch(database, userId) {
  const assessment = await latestCompletedAssessment(database, userId);
  if (!assessment) return null;
  const stored = assessment.career_match ?? legacySnapshot(assessment);
  const snapshot = localizeRecommendations(alignRecommendationScores(stored), stored.language);
  return {
    assessment_session_id: assessment.id,
    completed_at: assessment.completed_at,
    ...snapshot,
    refreshed_at: snapshot.refreshed_at ?? null,
  };
}

export async function getCareerMatch(database, userId) {
  const match = requireAssessment(await getSavedCareerMatch(database, userId));
  const skills = await listUserSkills(database, userId);
  const history = await challengeProgress(database, userId);
  return { ...match, ...matchDetails(match.professions, skills, history, match.language),
    academic_directions: await academicDirections(database, match.language, { professions: match.professions }) };
}

function enrichmentEvidence({ skills, skill_gaps: skillGaps, challenge_practice: practice }) {
  return {
    structured_skills: skills.slice(0, 20).map(({ name, self_assessment, practical_assessment }) => ({
      name,
      self_reported_level: self_assessment?.level ?? null,
      recorded_practical_level: practical_assessment?.level ?? null,
    })),
    prioritized_gaps: skillGaps.prioritized_gaps.slice(0, 10).map(({ key, name, status, priority, evidence, current_level, career_ids }) =>
      ({ key, name, status, priority, evidence, current_level, career_ids })),
    challenge_practice: practice.history.slice(0, 10).map(({ challenge_id, title, skill_keys, submitted_count, evaluated_count }) =>
      ({ challenge_id, title, skill_keys, submitted_count, evaluated_count })),
  };
}

export async function refreshCareerMatch(database, userId, raw) {
  const { language, resume_context: resumeContext } = skillsBody(raw, ['language', 'resume_context']);
  if (language !== undefined) catalogLanguage(language);
  const resume = await consentedResume(database, userId, resumeContext);
  const context = await buildUserContext(database, userId);
  const assessment = requireAssessment(context.latest_assessment);
  const skills = await listUserSkills(database, userId);
  const history = await challengeProgress(database, userId);
  const selectedLanguage = language ?? context.profile?.preferred_language ?? 'en';
  const roles = await loadActiveCareers(database);
  const evaluation = evaluateAnswers(assessment.answers, roles, selectedLanguage, { includeCandidates: true });
  const evidence = careerEvidence(assessment.answers, skills, selectedLanguage);
  const cvEvidence = resume ? resumeEvidence(resume).slice(0, 8).map(({ id, section, text }) => ({
    id: 'cv:' + id, source: 'resume', kind: 'resume_claim', section, text,
  })) : [];
  const recommendations = addCareerEvidence(localizeRecommendations(evaluation.recommendations, selectedLanguage),
    evidence, skills, selectedLanguage, roles);
  const candidates = evaluation.aiCandidates && addCareerEvidence(
    localizeRecommendations({ professions: evaluation.aiCandidates }, selectedLanguage),
    evidence, skills, selectedLanguage, roles,
  ).professions;
  const details = matchDetails(recommendations.professions, skills, history, selectedLanguage);
  const enrichment = await enrichRecommendations({
    userId, answers: assessment.answers, traitScores: evaluation.trait_scores, recommendations, candidates,
    userContext: context, language: selectedLanguage, matchEvidence: enrichmentEvidence(details),
    careerEvidence: [...evidence, ...cvEvidence],
    privateEvidence: cvEvidence.length > 0,
    beforeRequest: accountAiBudget(database, userId), priority: true, maxAttempts: 2, waitForSlot: true,
  });
  const snapshot = {
    language: selectedLanguage,
    trait_scores: evaluation.trait_scores,
    ...addEnrichment(recommendations, cvEvidence.length ? { reason: 'not_saved' } : enrichment, selectedLanguage),
  };
  const { rows: [saved] } = await database.query(
    `UPDATE quiz_sessions AS session
     SET career_match = CASE WHEN $5 AND career_match IS NOT NULL THEN career_match
                             ELSE $4::jsonb || jsonb_build_object('refreshed_at', clock_timestamp()) END
     WHERE session.user_id = $1 AND session.id = $2 AND session.career_match IS NOT DISTINCT FROM $3::jsonb
       AND session.id = (SELECT id FROM quiz_sessions WHERE user_id = $1 ORDER BY completed_at DESC, id DESC LIMIT 1)
     RETURNING career_match`,
    [userId, assessment.id, assessment.career_match && JSON.stringify(assessment.career_match),
      JSON.stringify(snapshot), cvEvidence.length > 0],
  );
  if (!saved) throw skillsError(409, 'The saved assessment or career recommendations changed. Reload and retry');
  const result = { assessment_session_id: assessment.id, completed_at: assessment.completed_at,
    ...alignRecommendationScores(saved.career_match) };
  if (resume) {
    if (cvEvidence.length) {
      Object.assign(result, {
        language: selectedLanguage, trait_scores: evaluation.trait_scores,
        ...addEnrichment(recommendations, enrichment, selectedLanguage),
        refreshed_at: new Date().toISOString(),
      });
    }
    result.resume_guidance = await resumeAdvice(database, userId, resume, 'career_match', {
      professions: result.professions.map(({ title }) => title),
    }, selectedLanguage, false);
  }
  Object.assign(result, matchDetails(result.professions, skills, history, result.language));
  result.academic_directions = await academicDirections(database, result.language, { professions: result.professions });
  return result;
}
