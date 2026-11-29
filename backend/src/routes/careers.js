import { academicDirections } from '../services/academic-directions.js';
import { catalogLanguage } from '../services/challenge-catalog.js';
import { Router } from 'express';

export default function createCareersRouter(database) {
  const router = Router();

  router.get('/academic-directions', async (request, response, next) => {
    try {
      const language = catalogLanguage(request.query.language);
      response.json({ language, academic_directions: await academicDirections(database, language, { q: request.query.q, profession_slug: request.query.profession_slug }) });
    } catch (error) {
      next(error);
    }
  });

  router.get('/', async (request, response, next) => {
    const {
      category, q, view,
      cluster,
      niche_pivot_friendly: nichePivotFriendly,
    } = request.query;

    for (const [name, value] of [['category', category], ['cluster', cluster]]) {
      if (value !== undefined && (typeof value !== 'string' || !value.trim() || value.includes('\0'))) {
        return response.status(400).json({ error: `${name} must be a non-empty string` });
      }
    }

    if (q !== undefined && (typeof q !== 'string' || !q.trim() || q.trim().length > 120 || q.includes('\0'))) {
      return response.status(400).json({ error: 'q must be non-empty text of at most 120 characters' });
    }

    if (view !== undefined && view !== 'picker') {
      return response.status(400).json({ error: 'view must be picker' });
    }

    if (category !== undefined && cluster !== undefined) {
      return response.status(400).json({ error: 'Use either category or cluster, not both' });
    }

    if (nichePivotFriendly !== undefined && !['true', 'false'].includes(nichePivotFriendly)) {
      return response.status(400).json({ error: 'niche_pivot_friendly must be true or false' });
    }

    const values = [];
    const filters = ['is_active = TRUE'];

    if (category !== undefined) {
      values.push(category.trim());
      filters.push(`market_pulse->>'career_field' = $${values.length}`);
    }

    if (cluster !== undefined) {
      values.push(cluster.trim());
      filters.push(`cluster = $${values.length}`);
    }

    if (nichePivotFriendly !== undefined) {
      values.push(nichePivotFriendly === 'true');
      filters.push(`niche_pivot_friendly = $${values.length}`);
    }

    if (q !== undefined) {
      const search = q.trim().normalize('NFKC');
      values.push(search);
      filters.push(`strpos(lower(concat_ws(' ', slug, title, market_pulse->>'career_field',
        market_pulse->>'specializations', market_pulse->>'key_skills', market_pulse #>> '{translations,zh-CN,title}',
        market_pulse #>> '{translations,zh-CN,career_field}', market_pulse #>> '{translations,zh-CN,specializations}',
        market_pulse #>> '{translations,zh-CN,key_skills}')), lower($${values.length})) > 0`);
    }

    const columns = view === 'picker'
      ? `id, slug, title, market_pulse->>'career_field' AS category,
         market_pulse #>> '{translations,zh-CN,title}' AS title_zh,
         market_pulse #>> '{translations,zh-CN,career_field}' AS category_zh`
      : '*';
    const query = `SELECT ${columns} FROM career_roles WHERE ${filters.join(' AND ')} ORDER BY id`;

    try {
      const result = await database.query(query, values);
      return response.json(result.rows);
    } catch (error) {
      return next(error);
    }
  });

  router.get('/:id', async (request, response, next) => {
    const { id } = request.params;

    if (!/^[1-9]\d*$/.test(id) || Number(id) > 2_147_483_647) {
      return response.status(400).json({ error: 'Career id must be a positive integer' });
    }

    try {
      const result = await database.query(
        'SELECT * FROM career_roles WHERE is_active = TRUE AND id = $1',
        [Number(id)],
      );

      if (result.rows.length === 0) {
        return response.status(404).json({ error: 'Career not found' });
      }

      return response.json(result.rows[0]);
    } catch (error) {
      return next(error);
    }
  });

  return router;
}
