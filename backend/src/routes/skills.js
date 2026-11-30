import { createDevelopment, readAttempt, readDevelopment, saveAttemptDraft, skillHistory, startAttempt, submitAttempt, updateDevelopment } from '../services/skill-workspaces.js';
import { Router } from 'express';
import { optionalAuthentication, requireAuthentication } from '../services/auth.js';
import { addChallengePractice } from '../services/practical-challenges.js';
import { compareUserSkills } from '../services/skill-comparison.js';
import { createUserSkill, deleteUserSkill, listUserSkills, skillsError, updateUserSkill } from '../services/user-skills.js';

function skillId(value) {
  const id = Number(value);
  if (!/^[1-9]\d*$/.test(value) || id > 2_147_483_647) throw skillsError(400, 'Skill ID must be a positive integer');
  return id;
}

function handle(handler) {
  return (request, response, next) => handler(request, response).catch(next);
}

export default function createSkillsRouter(database) {
  const router = Router();
  router.use(optionalAuthentication(database), requireAuthentication);

  router.get('/', async (request, response, next) => {
    try {
      const { userId } = request.auth;
      const skills = await listUserSkills(database, userId);
      return response.json({ skills: await addChallengePractice(database, userId, skills) });
    } catch (error) {
      return next(error);
    }
  });

  router.post('/', async (request, response, next) => {
    try {
      const skill = await createUserSkill(database, request.auth.userId, request.body);
      return response.status(201).json({ skill });
    } catch (error) {
      return next(error);
    }
  });

  router.post('/compare', async (request, response, next) => {
    try {
      const comparison = await compareUserSkills(database, request.auth.userId, request.body);
      if (comparison.resume_guidance) response.set('Cache-Control', 'private, no-store');
      return response.json(comparison);
    } catch (error) {
      return next(error);
    }
  });

  router.get('/assessments', handle(async (request, response) =>
    response.json({ attempts: await skillHistory(database, request.auth.userId) })));
  router.get('/assessments/:attemptId', handle(async (request, response) =>
    response.json({ attempt: await readAttempt(database, request.auth.userId, request.params.attemptId) })));
  router.patch('/assessments/:attemptId', handle(async (request, response) =>
    response.json({ attempt: await saveAttemptDraft(database, request.auth.userId, request.params.attemptId, request.body) })));
  router.post('/assessments/:attemptId/submit', handle(async (request, response) =>
    response.json({ attempt: await submitAttempt(database, request.auth.userId, request.params.attemptId, request.body) })));
  router.post('/:id/assessments', handle(async (request, response) =>
    response.status(201).json({ attempt: await startAttempt(database, request.auth.userId, skillId(request.params.id), request.body) })));
  router.get('/:id/development', handle(async (request, response) =>
    response.json(await readDevelopment(database, request.auth.userId, skillId(request.params.id), request.query.language))));
  router.post('/:id/development', handle(async (request, response) =>
    response.json(await createDevelopment(database, request.auth.userId, skillId(request.params.id), request.body))));
  router.patch('/:id/development', handle(async (request, response) =>
    response.json(await updateDevelopment(database, request.auth.userId, skillId(request.params.id), request.body))));

  router.patch('/:id', async (request, response, next) => {
    try {
      const skill = await updateUserSkill(database, request.auth.userId, skillId(request.params.id), request.body);
      return response.json({ skill });
    } catch (error) {
      return next(error);
    }
  });

  router.delete('/:id', async (request, response, next) => {
    try {
      await deleteUserSkill(database, request.auth.userId, skillId(request.params.id));
      return response.status(204).end();
    } catch (error) {
      return next(error);
    }
  });

  router.use((error, request, response, next) => {
    if (error.code === '42P01' || error.code === '42703') {
      return response.status(503).json({ error: 'Skills database schema is out of date' });
    }
    return next(error);
  });

  return router;
}
