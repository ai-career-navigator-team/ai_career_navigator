import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { pageOffset, recordId } from '../services/account-input.js';
import { optionalAuthentication, requireAnyIdentity, requireAuthentication } from '../services/auth.js';
import { getCareerMatch, refreshCareerMatch } from '../services/career-match.js';
import { skillsBody, skillsError } from '../services/user-skills.js';

export default function createCareerMatchRouter(database) {
  const router = Router();
  router.use(optionalAuthentication(database), requireAnyIdentity);

  function sessionId(value) {
    if (!/^[1-9]\d{0,9}$/.test(value) || Number(value) > 2_147_483_647) throw skillsError(400, 'Invalid assessment session ID');
    return Number(value);
  }

  router.use('/comparisons', requireAuthentication, (_request, response, next) => {
    response.set('Cache-Control', 'private, no-store');
    next();
  });

  router.get('/comparisons', async (request, response, next) => {
    try {
      const offset = pageOffset(request.query.offset);
      const { rows } = await database.query(
        `SELECT id, career_ids, created_at FROM saved_career_comparisons
         WHERE user_id = $1 ORDER BY created_at DESC, id DESC LIMIT 21 OFFSET $2`,
        [request.auth.userId, offset],
      );
      return response.json({ comparisons: rows.slice(0, 20), next_offset: rows.length > 20 ? offset + 20 : null });
    } catch (error) { return next(error); }
  });

  router.post('/comparisons', async (request, response, next) => {
    try {
      const { career_ids: ids } = skillsBody(request.body, ['career_ids']);
      if (!Array.isArray(ids) || ids.length < 2 || ids.length > 3 || new Set(ids).size !== ids.length ||
          ids.some((id) => !Number.isInteger(id) || id < 1 || id > 2_147_483_647)) {
        throw skillsError(400, 'Select two or three distinct career IDs');
      }
      const { rows: [comparison] } = await database.query(
        `INSERT INTO saved_career_comparisons (id, user_id, career_ids)
         SELECT $1, $2, $3::integer[]
         WHERE (SELECT count(*) FROM career_roles WHERE is_active AND id = ANY($3::integer[])) = cardinality($3::integer[])
         ON CONFLICT (user_id, career_ids) DO UPDATE SET career_ids = EXCLUDED.career_ids
         RETURNING id, career_ids, created_at`,
        [randomUUID(), request.auth.userId, ids.toSorted((left, right) => left - right)],
      );
      if (!comparison) throw skillsError(404, 'One or more active careers were not found');
      return response.status(201).json({ comparison });
    } catch (error) { return next(error); }
  });

  router.delete('/comparisons/:id', async (request, response, next) => {
    try {
      const { rowCount } = await database.query('DELETE FROM saved_career_comparisons WHERE user_id = $1 AND id = $2',
        [request.auth.userId, recordId(request.params.id)]);
      if (!rowCount) throw skillsError(404, 'Saved comparison not found');
      return response.status(204).end();
    } catch (error) { return next(error); }
  });

  router.put('/history/:id/visibility', requireAuthentication, async (request, response, next) => {
    try {
      const id = sessionId(request.params.id);
      const { hidden } = skillsBody(request.body, ['hidden']);
      if (typeof hidden !== 'boolean') throw skillsError(400, 'Supply a boolean visibility');
      const { rowCount } = await database.query('UPDATE quiz_sessions SET hidden_in_career_match = $3 WHERE user_id = $1 AND id = $2',
        [request.auth.userId, id, hidden]);
      if (!rowCount) throw skillsError(404, 'Assessment not found');
      return response.set('Cache-Control', 'private, no-store').status(204).end();
    } catch (error) { return next(error); }
  });

  router.get('/history/:id/guidance-progress', requireAuthentication, async (request, response, next) => {
    try {
      const { rows: [history] } = await database.query(
        `SELECT COALESCE(array_agg(p.step ORDER BY p.step) FILTER (WHERE p.step IS NOT NULL), '{}') AS completed
         FROM quiz_sessions q LEFT JOIN career_guidance_progress p ON p.session_id = q.id
         WHERE q.user_id = $1 AND q.id = $2 GROUP BY q.id`, [request.auth.userId, sessionId(request.params.id)],
      );
      if (!history) throw skillsError(404, 'Assessment not found');
      return response.set('Cache-Control', 'private, no-store').json(history);
    } catch (error) { return next(error); }
  });

  router.put('/history/:id/guidance-progress/:step', requireAuthentication, async (request, response, next) => {
    try {
      const id = sessionId(request.params.id);
      const { step } = request.params;
      const { completed } = skillsBody(request.body, ['completed']);
      if (!/^(?:[0-9]|1[01])$/.test(step) || typeof completed !== 'boolean') throw skillsError(400, 'Invalid step progress');
      const { rowCount } = await database.query(
        `WITH owned AS (
           SELECT id FROM quiz_sessions WHERE user_id = $1 AND id = $2
           AND CASE WHEN jsonb_typeof(COALESCE(assessment_result, career_match) #> '{personalization,roadmap}') = 'array'
               THEN jsonb_array_length(COALESCE(assessment_result, career_match) #> '{personalization,roadmap}') > $3::integer
               ELSE false END
         ), marked AS (
           INSERT INTO career_guidance_progress (session_id, step) SELECT id, $3 FROM owned WHERE $4
           ON CONFLICT (session_id, step) DO NOTHING
         ), cleared AS (
           DELETE FROM career_guidance_progress p USING owned WHERE NOT $4 AND p.session_id = owned.id AND p.step = $3
         ) SELECT id FROM owned`, [request.auth.userId, id, Number(step), completed],
      );
      if (!rowCount) throw skillsError(404, 'Guidance step not found');
      return response.set('Cache-Control', 'private, no-store').status(204).end();
    } catch (error) { return next(error); }
  });

  router.get('/', async (request, response, next) => {
    try {
      return response.set('Cache-Control', 'private, no-store').json(await getCareerMatch(database, request.auth.userId));
    } catch (error) {
      return next(error);
    }
  });

  router.post('/refresh', requireAuthentication, async (request, response, next) => {
    try {
      const body = request.body === undefined ? {} : request.body;
      const match = await refreshCareerMatch(database, request.auth.userId, body);
      return response.set('Cache-Control', 'private, no-store').json(match);
    } catch (error) {
      return next(error);
    }
  });

  router.use((error, request, response, next) => {
    if (error.code === '42P01' || error.code === '42703') {
      return response.status(503).json({ error: 'Career Match database schema is out of date' });
    }
    return next(error);
  });

  return router;
}
