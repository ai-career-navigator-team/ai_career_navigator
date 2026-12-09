import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { httpsUrl, inputText, pageOffset, recordId } from '../services/account-input.js';
import { optionalAuthentication, requireAuthentication } from '../services/auth.js';
import { skillsBody, skillsError } from '../services/user-skills.js';

const columns = 'id, title, details, revision, created_at, updated_at';
const recordFields = {
  organizations: { website: httpsUrl, location: 160, notes: 4000 },
  contacts: { organization: 200, role: 160, website: httpsUrl, notes: 4000 },
  messages: { recipient: 160, organization: 200, content: 5000 },
};

export async function createWorkspaceRecord(database, userId, kind, title, details) {
  const { rows: [record] } = await database.query(
    `INSERT INTO opportunity_workspace_records (id, user_id, kind, title, details)
     VALUES ($1, $2, $3, $4, $5) RETURNING ${columns}`,
    [randomUUID(), userId, kind, title, JSON.stringify(details)],
  );
  return record;
}

function recordDetails(raw, kind) {
  const validators = recordFields[kind];
  if (!validators) throw skillsError(405, 'Analyses are saved by the opportunity analyzer');
  const fields = skillsBody(raw, Object.keys(validators));
  if (kind === 'messages') inputText(fields.content, 'content', 5000);
  return Object.fromEntries(Object.entries(fields).map(([key, value]) => {
    if (value === null || value === '') return [key, null];
    const validator = validators[key];
    return [key, typeof validator === 'function' ? validator(value, key) : inputText(value, key, validator)];
  }));
}

export default function opportunityWorkspaceRouter(database) {
  const router = Router();
  router.use(optionalAuthentication(database), requireAuthentication, (_request, response, next) => {
    response.set('Cache-Control', 'private, no-store');
    next();
  });
  router.param('kind', (_request, _response, next, kind) => {
    if (!Object.hasOwn(recordFields, kind) && kind !== 'analyses') return next(skillsError(404, 'Workspace section not found'));
    return next();
  });
  router.param('id', (_request, _response, next, id) => {
    try { recordId(id); return next(); } catch (error) { return next(error); }
  });

  router.get('/:kind', async (request, response, next) => {
    try {
      const offset = pageOffset(request.query.offset);
      const { rows } = await database.query(
        `SELECT ${columns} FROM opportunity_workspace_records WHERE user_id = $1 AND kind = $2
         ORDER BY updated_at DESC, id DESC LIMIT 21 OFFSET $3`,
        [request.auth.userId, request.params.kind, offset],
      );
      return response.json({ records: rows.slice(0, 20), next_offset: rows.length > 20 ? offset + 20 : null });
    } catch (error) { return next(error); }
  });
  router.post('/:kind', async (request, response, next) => {
    try {
      const { title, details } = skillsBody(request.body, ['title', 'details']);
      const { kind } = request.params;
      const record = await createWorkspaceRecord(database, request.auth.userId, kind,
        inputText(title, 'title', 200), recordDetails(details, kind));
      return response.status(201).json({ record });
    } catch (error) { return next(error); }
  });
  router.patch('/:kind/:id', async (request, response, next) => {
    try {
      const { title, details, revision } = skillsBody(request.body, ['title', 'details', 'revision']);
      const { kind, id } = request.params;
      if (!Number.isInteger(revision) || revision < 0 || revision >= 2_147_483_647) {
        throw skillsError(400, 'Invalid record revision');
      }
      const { rows: [record] } = await database.query(
        `UPDATE opportunity_workspace_records SET title = $4, details = $5,
           updated_at = clock_timestamp(), revision = revision + 1
         WHERE user_id = $1 AND kind = $2 AND id = $3 AND revision = $6 RETURNING ${columns}`,
        [request.auth.userId, kind, id, inputText(title, 'title', 200), JSON.stringify(recordDetails(details, kind)), revision],
      );
      if (!record) {
        const { rowCount } = await database.query(
          'SELECT 1 FROM opportunity_workspace_records WHERE user_id = $1 AND kind = $2 AND id = $3',
          [request.auth.userId, kind, id],
        );
        throw rowCount ? skillsError(409, 'Workspace record changed. Reload and retry.') : skillsError(404, 'Workspace record not found');
      }
      return response.json({ record });
    } catch (error) { return next(error); }
  });
  router.delete('/:kind/:id', async (request, response, next) => {
    try {
      const { rowCount } = await database.query('DELETE FROM opportunity_workspace_records WHERE user_id = $1 AND kind = $2 AND id = $3',
        [request.auth.userId, request.params.kind, request.params.id]);
      if (!rowCount) throw skillsError(404, 'Workspace record not found');
      return response.status(204).end();
    } catch (error) { return next(error); }
  });
  return router;
}
