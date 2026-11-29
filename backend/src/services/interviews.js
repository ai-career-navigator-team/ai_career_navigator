import { randomUUID } from 'node:crypto';
import { inputText } from './account-input.js';
import { catalogLanguage } from './challenge-catalog.js';
import { bankFollowUp, evaluateInterview, selectInterviewFollowUp } from './interview-ai.js';
import { customInterviewRounds, INTERVIEW_DIFFICULTIES, INTERVIEW_MODES, interviewGuidance, interviewRounds } from './interview-bank.js';
import { skillsBody, skillsError } from './user-skills.js';

const columns = `id, user_id, profession, difficulty, language, mode, rounds, revision, evaluation, created_at, updated_at,
  paused_at, ended_early_at,
  COALESCE(operation_started_at > clock_timestamp() - INTERVAL '2 minutes', false) AS processing`;

function progress(session) {
  const answered = session.rounds.reduce((count, round) =>
    count + Number(Boolean(round.answer)) + Number(Boolean(round.follow_up_answer)), 0);
  return { answered, total: session.rounds.length * 2 };
}

function sessionSummary(session) {
  const { id, profession, difficulty, language, mode, paused_at, ended_early_at, created_at, updated_at } = session;
  const counts = progress(session);
  return {
    id, profession, difficulty, language, mode, paused_at, ended_early_at, created_at, updated_at,
    status: sessionStatus(session),
    processing: session.processing,
    progress: counts,
    skipped: session.rounds.reduce((count, round) =>
      count + Number(Boolean(round.skipped)) + Number(Boolean(round.follow_up_skipped)), 0),
    evaluation_status: session.evaluation?.status ?? 'pending',
    score: session.evaluation?.status === 'ai'
      ? { points: session.evaluation.points, max_points: session.evaluation.max_points } : null,
  };
}

function currentRound(session) {
  const index = session.rounds.findIndex((round) => !round.skipped && !round.follow_up_answer && !round.follow_up_skipped);
  const round = session.rounds[index];
  return { index, question: round?.follow_up ?? round?.question ?? null };
}

function sessionStatus(session) {
  if (session.ended_early_at || !currentRound(session).question) return 'completed';
  return session.paused_at ? 'paused' : 'in_progress';
}

function publicSession(session) {
  const transcript = session.rounds.flatMap((round) => {
    if (!round.answer) return [];
    const entries = [{ question: round.question, answer: round.answer }];
    if (round.follow_up_answer) entries.push({ question: round.follow_up, answer: round.follow_up_answer });
    return entries;
  });
  return {
    ...sessionSummary(session),
    current_question: session.processing || sessionStatus(session) !== 'in_progress' ? null : currentRound(session).question,
    transcript,
    evaluation: session.evaluation,
    guidance: interviewGuidance(session.language),
  };
}

async function ownSession(database, userId, id) {
  const { rows } = await database.query(`SELECT ${columns} FROM interview_sessions WHERE user_id = $1 AND id = $2`, [userId, id]);
  if (!rows.length) throw skillsError(404, 'Interview session not found');
  return rows[0];
}

export async function createInterview(database, userId, raw) {
  const { profession_slug: slug, difficulty, language, mode = 'mixed', custom_questions: customQuestions } =
    skillsBody(raw, ['profession_slug', 'difficulty', 'language', 'mode', 'custom_questions']);
  if (!INTERVIEW_MODES.includes(mode)) throw skillsError(400, 'Invalid interview mode');
  if (mode === 'custom') {
    if (!Array.isArray(customQuestions) || customQuestions.length < 1 || customQuestions.length > 3) {
      throw skillsError(400, 'custom_questions must contain one to three questions');
    }
  } else if (customQuestions !== undefined) {
    throw skillsError(400, 'custom_questions requires custom mode');
  }
  if (typeof slug !== 'string' || slug.length > 100 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw skillsError(400, 'profession_slug must be a career slug');
  }
  if (!INTERVIEW_DIFFICULTIES.includes(difficulty)) throw skillsError(400, 'Invalid interview difficulty');
  const selectedLanguage = catalogLanguage(language);
  const { rows: [role] } = await database.query(
    `SELECT id, slug, title, market_pulse->>'career_field' AS career_field,
        market_pulse #>> '{translations,zh-CN,title}' AS chinese_title
     FROM career_roles WHERE slug = $1 AND is_active`,
    [slug],
  );
  if (!role) throw skillsError(404, 'Active profession not found');
  const profession = {
    id: role.id, slug, career_field: role.career_field,
    title: (selectedLanguage === 'zh-CN' && role.chinese_title) || role.title,
  };
  const rounds = mode === 'custom'
    ? customInterviewRounds(customQuestions.map((question) => inputText(question, 'Custom question', 500)), selectedLanguage)
    : interviewRounds(profession, difficulty, selectedLanguage, mode);
  if (mode !== 'custom' && rounds.length !== 3) {
    throw skillsError(409, 'Interview questions are unavailable for this profession and difficulty');
  }
  const { rows: [session] } = await database.query(
    `INSERT INTO interview_sessions (id, user_id, profession, difficulty, language, rounds, mode)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING ${columns}`,
    [randomUUID(), userId, JSON.stringify(profession), difficulty, selectedLanguage, JSON.stringify(rounds), mode],
  );
  return publicSession(session);
}

export async function readInterview(database, userId, id) {
  return publicSession(await ownSession(database, userId, id));
}

export async function interviewHistory(database, userId, offset) {
  const { rows } = await database.query(
    `SELECT ${columns} FROM interview_sessions WHERE user_id = $1
     ORDER BY created_at DESC, id DESC LIMIT 21 OFFSET $2`, [userId, offset],
  );
  return {
    sessions: rows.slice(0, 20).map(sessionSummary),
    next_offset: rows.length > 20 ? offset + 20 : null,
  };
}

export async function interviewAnalytics(database, userId) {
  const { rows: [analytics] } = await database.query(
    `WITH activity AS (
      SELECT id, mode, updated_at, ended_early_at IS NOT NULL AS ended_early,
        CASE WHEN ended_early_at IS NOT NULL OR remaining = 0 THEN 'completed'
             WHEN paused_at IS NOT NULL THEN 'paused' ELSE 'in_progress' END AS status,
        answered, skipped, jsonb_array_length(rounds) * 2 AS planned,
        CASE WHEN evaluation->>'status' = 'ai' THEN (evaluation->>'points')::integer END AS points,
        CASE WHEN evaluation->>'status' = 'ai' THEN (evaluation->>'max_points')::integer END AS max_points
      FROM interview_sessions
      CROSS JOIN LATERAL (
        SELECT count(*) FILTER (WHERE round->>'answer' IS NOT NULL)
                 + count(*) FILTER (WHERE round->>'follow_up_answer' IS NOT NULL) AS answered,
               count(*) FILTER (WHERE round @> '{"skipped":true}')
                 + count(*) FILTER (WHERE round @> '{"follow_up_skipped":true}') AS skipped,
               count(*) FILTER (WHERE round->>'follow_up_answer' IS NULL
                 AND NOT round @> '{"skipped":true}' AND NOT round @> '{"follow_up_skipped":true}') AS remaining
        FROM jsonb_array_elements(rounds) AS items(round)
      ) AS counts
      WHERE user_id = $1
    ), scores AS (
      SELECT *, 100.0 * points / NULLIF(max_points, 0) AS percent FROM activity
    ), aggregates AS (
      SELECT mode, count(*) AS sessions,
        count(*) FILTER (WHERE status = 'in_progress') AS in_progress,
        count(*) FILTER (WHERE status = 'paused') AS paused,
        count(*) FILTER (WHERE status = 'completed') AS completed,
        count(*) FILTER (WHERE ended_early) AS ended_early,
        coalesce(sum(answered), 0) AS answered, coalesce(sum(skipped), 0) AS skipped,
        count(percent) AS scored, round(avg(percent), 2) AS average_percent
      FROM scores GROUP BY GROUPING SETS ((), (mode))
    ), recent AS (
      SELECT id, mode, updated_at, ended_early, answered, planned, points, max_points, round(percent, 2) AS percent
      FROM scores WHERE percent IS NOT NULL ORDER BY updated_at DESC, id DESC LIMIT 20
    )
    SELECT (SELECT to_jsonb(a) - 'mode' FROM aggregates a WHERE mode IS NULL) AS totals,
      coalesce((SELECT jsonb_object_agg(mode, to_jsonb(a) - 'mode') FROM aggregates a WHERE mode IS NOT NULL), '{}') AS by_mode,
      coalesce((SELECT jsonb_agg(r ORDER BY updated_at DESC, id DESC) FROM recent r), '[]') AS recent_scores`,
    [userId],
  );
  return analytics;
}

async function finishOperation(database, { id, user_id: userId }, token, rounds, evaluation) {
  const { rows } = await database.query(
    `UPDATE interview_sessions SET rounds = $4, evaluation = $5, operation_token = NULL, operation_started_at = NULL,
       revision = revision + 1, updated_at = clock_timestamp()
     WHERE user_id = $1 AND id = $2 AND operation_token = $3 RETURNING ${columns}`,
    [userId, id, token, JSON.stringify(rounds), evaluation && JSON.stringify(evaluation)],
  );
  return publicSession(rows[0] ?? await ownSession(database, userId, id));
}

async function changeQuestion(database, userId, id, questionId, answer) {
  if (typeof questionId !== 'string' || !questionId.trim()) throw skillsError(400, 'Provide a question_id');
  const session = await ownSession(database, userId, id);
  if (session.processing) throw skillsError(409, 'This interview is processing a request');
  if (sessionStatus(session) !== 'in_progress') throw skillsError(409, 'The interview must be in progress');
  const { question, index } = currentRound(session);
  if (questionId !== question.id) throw skillsError(409, 'Use the current interview question ID');
  const round = session.rounds[index];
  const isMain = question.type !== 'follow_up';
  const token = isMain && answer !== null ? randomUUID() : null;
  if (answer === null) {
    if (isMain) round.skipped = true;
    else round.follow_up_skipped = true;
  } else if (isMain) {
    round.answer = answer;
    round.follow_up = bankFollowUp(round, 'unavailable');
  } else {
    round.follow_up_answer = answer;
  }
  const { rows: [saved] } = await database.query(
    `UPDATE interview_sessions SET rounds = $4, revision = revision + 1, operation_token = $5::uuid,
       operation_started_at = CASE WHEN $5::uuid IS NOT NULL THEN clock_timestamp() END, updated_at = clock_timestamp()
     WHERE user_id = $1 AND id = $2 AND revision = $3 RETURNING ${columns}`,
    [userId, id, session.revision, JSON.stringify(session.rounds), token],
  );
  if (!saved) throw skillsError(409, 'This interview changed. Reload the current question');
  if (!token) return publicSession(saved);
  round.follow_up = await selectInterviewFollowUp(database, session, round, round.answer);
  return finishOperation(database, session, token, session.rounds, null);
}

export function answerInterview(database, userId, id, raw) {
  const { question_id: questionId, answer } = skillsBody(raw, ['question_id', 'answer']);
  if (typeof answer !== 'string' || !answer.trim() || answer.length > 1500 || answer.includes('\0') || !answer.isWellFormed()) {
    throw skillsError(400, 'Provide nonempty answer text of at most 1500 characters');
  }
  return changeQuestion(database, userId, id, questionId, answer.trim());
}

export function skipInterviewQuestion(database, userId, id, raw) {
  const { question_id: questionId } = skillsBody(raw, ['question_id']);
  return changeQuestion(database, userId, id, questionId, null);
}

export async function controlInterview(database, userId, id, action) {
  const session = await ownSession(database, userId, id);
  if (session.processing) throw skillsError(409, 'This interview is processing a request');
  const status = sessionStatus(session);
  if (status === 'completed' || (action === 'pause' && status === 'paused') ||
      (action === 'resume' && status === 'in_progress')) return publicSession(session);
  const { rows: [saved] } = await database.query(
    `UPDATE interview_sessions SET
       paused_at = CASE WHEN $4 = 'pause' THEN clock_timestamp() END,
       ended_early_at = CASE WHEN $4 = 'complete' THEN clock_timestamp() END,
       operation_token = NULL, operation_started_at = NULL,
       revision = revision + 1, updated_at = clock_timestamp()
     WHERE user_id = $1 AND id = $2 AND revision = $3 RETURNING ${columns}`,
    [userId, id, session.revision, action],
  );
  if (!saved) throw skillsError(409, 'This interview changed. Reload the session');
  return publicSession(saved);
}

export async function deleteInterview(database, userId, id) {
  const { rowCount } = await database.query(
    `DELETE FROM interview_sessions WHERE user_id = $1 AND id = $2
       AND (operation_started_at IS NULL OR operation_started_at <= clock_timestamp() - interval '2 minutes')`,
    [userId, id],
  );
  if (!rowCount) {
    await ownSession(database, userId, id);
    throw skillsError(409, 'This interview is processing a request. Reload the session');
  }
}

export async function requestInterviewEvaluation(database, userId, id) {
  const session = await ownSession(database, userId, id);
  if (sessionStatus(session) !== 'completed') {
    throw skillsError(409, 'Complete the interview before requesting feedback');
  }
  if (session.processing || session.evaluation?.status === 'ai') return publicSession(session);
  if (!session.rounds.some(({ answer }) => answer)) {
    if (session.evaluation?.reason === 'no_answers') return publicSession(session);
    const { rows: [saved] } = await database.query(
      `UPDATE interview_sessions SET evaluation = $4, revision = revision + 1, updated_at = clock_timestamp()
       WHERE user_id = $1 AND id = $2 AND revision = $3 RETURNING ${columns}`,
      [userId, id, session.revision, JSON.stringify({ status: 'unavailable', reason: 'no_answers', scope: 'practice_interview' })],
    );
    return publicSession(saved ?? await ownSession(database, userId, id));
  }
  const token = randomUUID();
  const { rowCount } = await database.query(
    `UPDATE interview_sessions SET operation_token = $4, operation_started_at = clock_timestamp(),
       revision = revision + 1, updated_at = clock_timestamp()
     WHERE user_id = $1 AND id = $2 AND revision = $3`,
    [userId, id, session.revision, token],
  );
  if (!rowCount) return publicSession(await ownSession(database, userId, id));
  const evaluation = await evaluateInterview(database, session);
  return finishOperation(database, session, token, session.rounds, evaluation);
}
