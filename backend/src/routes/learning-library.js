import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { calendarDate, httpsUrl, inputText, pageOffset, recordId } from '../services/account-input.js';
import { optionalAuthentication, requireAuthentication } from '../services/auth.js';
import { learningResource } from '../services/challenge-catalog.js';
import { skillsBody, skillsError } from '../services/user-skills.js';

function nullable(validator) {
  return (value) => value === null ? null : validator(value);
}

function resourceId(value) {
  const id = inputText(value, 'resource_id', 100);
  if (!learningResource(id, 'en')) throw skillsError(404, 'Learning resource not found');
  return id;
}

const title = (value) => inputText(value, 'title', 120);
const resources = {
  notebooks: {
    table: 'learning_notebooks', required: ['title'],
    fields: { title },
  },
  notes: {
    table: 'learning_notes', required: ['title', 'content'],
    fields: {
      title, content: (value) => inputText(value, 'content', 12000),
      notebook_id: nullable((value) => recordId(value, 'notebook_id')),
      resource_id: nullable(resourceId),
    },
  },
  certificates: {
    table: 'learning_certificates', required: ['title', 'issuer'],
    fields: {
      title, issuer: (value) => inputText(value, 'issuer', 160),
      earned_on: (value) => calendarDate(value, 'earned_on'),
      resource_id: nullable(resourceId), credential_url: nullable((value) => httpsUrl(value, 'credential_url')),
    },
  },
};

function returning(resource, fields) {
  const columns = Object.keys(fields).map((key) => key === 'earned_on' ? 'earned_on::text AS earned_on' : key);
  if (resource === 'certificates') columns.push("'self_reported'::text AS verification");
  return ['id', ...columns, 'created_at', 'updated_at'].join(', ');
}

export default function learningLibraryRouter(database) {
  const router = Router();
  const authenticate = [optionalAuthentication(database), requireAuthentication];

  function handle(operation) {
    return async (request, response, next) => {
      try {
        await operation(request, response, request.auth.userId);
      } catch (error) {
        if (error.code === '23503' && error.constraint === 'learning_notes_user_id_notebook_id_fkey') {
          return next(skillsError(404, 'Notebook not found'));
        }
        next(error);
      }
    };
  }

  for (const [resource, { table, fields, required }] of Object.entries(resources)) {
    const path = '/' + resource;
    const columns = returning(resource, fields);
    const keys = Object.keys(fields);
    const readBody = (raw, create) => {
      const body = skillsBody(raw, keys);
      if (!Object.keys(body).length || (create && required.some((key) => !Object.hasOwn(body, key)))) {
        throw skillsError(400, 'Supply the required learning record fields');
      }
      return Object.entries(body).map(([key, value]) => [key, fields[key](value)]);
    };

    router.use(path, authenticate);
    router.get(path, handle(async (request, response, userId) => {
      const offset = pageOffset(request.query.offset);
      const notebook = request.query.notebook_id;
      const values = [userId, offset];
      let filter = '';
      if (resource === 'notes' && notebook !== undefined) {
        if (notebook === 'unfiled') filter = 'AND notebook_id IS NULL';
        else {
          values.push(recordId(notebook, 'notebook_id'));
          filter = 'AND notebook_id = $3';
        }
      }
      const { rows } = await database.query(
        `SELECT ${columns} FROM ${table} WHERE user_id = $1 ${filter} ORDER BY updated_at DESC, id DESC LIMIT 21 OFFSET $2`,
        values,
      );
      response.json({ [resource]: rows.slice(0, 20), next_offset: rows.length > 20 ? offset + 20 : null });
    }));

    router.post(path, handle(async (request, response, userId) => {
      const entries = readBody(request.body, true);
      const { rows: [item] } = await database.query(
        `INSERT INTO ${table} (id, user_id, ${entries.map(([key]) => key).join(', ')})
         VALUES ($1, $2, ${entries.map((_, index) => '$' + (index + 3)).join(', ')}) RETURNING ${columns}`,
        [randomUUID(), userId, ...entries.map(([, value]) => value)],
      );
      response.status(201).json({ item });
    }));

    router.get(path + '/:id', handle(async (request, response, userId) => {
      const { rows: [item] } = await database.query(
        `SELECT ${columns} FROM ${table} WHERE user_id = $1 AND id = $2`, [userId, recordId(request.params.id)],
      );
      if (!item) throw skillsError(404, 'Learning record not found');
      response.json({ item });
    }));

    router.patch(path + '/:id', handle(async (request, response, userId) => {
      const entries = readBody(request.body, false);
      const { rows: [item] } = await database.query(
        `UPDATE ${table} SET ${entries.map(([key], index) => key + ' = $' + (index + 3)).join(', ')},
         updated_at = clock_timestamp() WHERE user_id = $1 AND id = $2 RETURNING ${columns}`,
        [userId, recordId(request.params.id), ...entries.map(([, value]) => value)],
      );
      if (!item) throw skillsError(404, 'Learning record not found');
      response.json({ item });
    }));

    router.delete(path + '/:id', handle(async (request, response, userId) => {
      const { rowCount } = await database.query(
        `DELETE FROM ${table} WHERE user_id = $1 AND id = $2`, [userId, recordId(request.params.id)],
      );
      if (!rowCount) throw skillsError(404, 'Learning record not found');
      response.status(204).end();
    }));
  }
  return router;
}
