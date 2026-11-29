import { Router } from 'express';
import { pageOffset } from '../services/account-input.js';
import { optionalAuthentication, requireAuthentication } from '../services/auth.js';
import { validateCareerSlug } from '../services/career-catalog.js';
import { skillsError } from '../services/user-skills.js';

export default function savedCareersRouter(database) {
  const router = Router();
  router.use('/saved', optionalAuthentication(database), requireAuthentication);

  router.get('/saved', async (request, response, next) => {
    try {
      const offset = pageOffset(request.query.offset);
      const { rows } = await database.query(
        `SELECT s.saved_at, to_jsonb(c) AS career FROM saved_careers s JOIN career_roles c ON c.id = s.career_id
         WHERE s.user_id = $1 ORDER BY s.saved_at DESC, s.career_id DESC LIMIT 21 OFFSET $2`,
        [request.auth.userId, offset],
      );
      response.json({ saved_careers: rows.slice(0, 20), next_offset: rows.length > 20 ? offset + 20 : null });
    } catch (error) {
      next(error);
    }
  });

  router.put('/saved/:slug', async (request, response, next) => {
    try {
      const slug = validateCareerSlug(request.params.slug);
      const { rows: [row] } = await database.query(
        `WITH selected AS (
           SELECT * FROM career_roles WHERE slug = $2 AND is_active
         ), saved AS (
           INSERT INTO saved_careers (user_id, career_id) SELECT $1, id FROM selected
           ON CONFLICT (user_id, career_id) DO UPDATE SET saved_at = saved_careers.saved_at
           RETURNING career_id, saved_at
         )
         SELECT s.saved_at, to_jsonb(c) AS career FROM saved s JOIN selected c ON c.id = s.career_id`,
        [request.auth.userId, slug],
      );
      if (!row) throw skillsError(404, 'Active profession not found');
      response.json(row);
    } catch (error) {
      next(error);
    }
  });

  router.delete('/saved/:slug', async (request, response, next) => {
    try {
      validateCareerSlug(request.params.slug);
      const { rowCount } = await database.query(
        'DELETE FROM saved_careers s USING career_roles c WHERE s.user_id = $1 AND s.career_id = c.id AND c.slug = $2',
        [request.auth.userId, request.params.slug],
      );
      if (!rowCount) throw skillsError(404, 'Saved career not found');
      response.status(204).end();
    } catch (error) {
      next(error);
    }
  });
  return router;
}
