import { ref, string, array } from './schemas.js';

const object = (properties, required = Object.keys(properties)) => ({ type: 'object', properties, required });
const nullable = (schema) => ({ ...schema, nullable: true });
const id = { type: 'string', format: 'uuid' };
const timestamp = { type: 'string', format: 'date-time' };
const integer = { type: 'integer' };
const language = { type: 'string', enum: ['en', 'zh-CN'] };
const query = (name, schema = string) => ({ name, in: 'query', schema });
const path = (name, schema = string) => ({ name, in: 'path', required: true, schema });
const json = (schema, description = 'Request completed.') => ({ description, content: { 'application/json': { schema } } });
const offset = query('offset', { ...integer, minimum: 0 });
const accountErrors = {
  400: json(ref('Error'), 'Invalid input.'), 401: json(ref('Error'), 'Registered account required.'),
  404: json(ref('Error'), 'Requested resource not found.'), 503: json(ref('Error'), 'Service unavailable.'),
};
const operation = (tags, operationId, summary, result, options = {}) => ({
  tags: [tags], operationId, summary, security: options.public ? [] : [{ bearerAuth: [] }],
  ...(options.parameters && { parameters: options.parameters }),
  ...(options.body && { requestBody: { required: true, content: { 'application/json': { schema: options.body } } } }),
  responses: {
    ...accountErrors,
    [options.status ?? 200]: result ? json(result) : { description: 'Deleted.' },
  },
});

const libraryFields = {
  notebooks: { title: { ...string, maxLength: 120 } },
  notes: { title: { ...string, maxLength: 120 }, content: { ...string, maxLength: 12000 },
    notebook_id: nullable(id), resource_id: nullable(string) },
  certificates: { title: { ...string, maxLength: 120 }, issuer: { ...string, maxLength: 160 },
    earned_on: nullable({ type: 'string', format: 'date' }), resource_id: nullable(string),
    credential_url: nullable({ type: 'string', format: 'uri' }) },
};
const required = { notebooks: ['title'], notes: ['title', 'content'], certificates: ['title', 'issuer'] };
const libraryPaths = {};
for (const [kind, fields] of Object.entries(libraryFields)) {
  const name = kind[0].toUpperCase() + kind.slice(1);
  const route = '/api/learning/' + kind;
  const tag = 'Learning Hub';
  const item = object({ id, ...fields, created_at: timestamp, updated_at: timestamp,
    ...(kind === 'certificates' && { verification: { type: 'string', enum: ['self_reported'] } }) });
  const result = object({ item });
  libraryPaths[route] = {
    get: operation(tag, 'listLearning' + name, 'List owned ' + kind,
      object({ [kind]: array(item), next_offset: nullable(integer) }), {
        parameters: [offset, ...(kind === 'notes' ? [query('notebook_id')] : [])],
      }),
    post: operation(tag, 'createLearning' + name, 'Create a record', result,
      { status: 201, body: { ...object(fields, required[kind]), additionalProperties: false } }),
  };
  libraryPaths[route + '/{id}'] = {
    get: operation(tag, 'readLearning' + name, 'Read an owned record', result, { parameters: [path('id', id)] }),
    patch: operation(tag, 'updateLearning' + name, 'Update an owned record', result,
      { parameters: [path('id', id)], body: { ...object(fields, []), additionalProperties: false, minProperties: 1 } }),
    delete: operation(tag, 'deleteLearning' + name, 'Delete an owned record', null,
      { parameters: [path('id', id)], status: 204 }),
  };
}

const saved = object({ saved_at: timestamp, career: { type: 'object', description: 'Catalog role. Saved retired roles may appear.' } });
const skill = object({ name: string, self_reported_level: nullable(integer), practical_level: nullable(integer) });
const evidence = object({ id: integer, text: string,
  source: { type: 'string', enum: ['skill_record', 'resume_claim', 'career_goal'] }, section: string }, ['id', 'text', 'source']);
export const finalWorkflowSchemas = {
  AcademicDirection: object({
    slug: string, title: string, summary: string, career_field: string,
    related_professions: array(object({ id: integer, slug: string, title: string })),
    match_basis: { type: 'string', enum: ['related_profession', 'career_direction'] },
  }, ['slug', 'title', 'summary', 'career_field', 'related_professions']),
};

export const finalWorkflowPaths = {
  ...libraryPaths,
  '/api/careers/saved': {
    get: operation('Careers', 'listSavedCareers', 'List your saved careers',
      object({ saved_careers: array(saved), next_offset: nullable(integer) }), { parameters: [offset] }),
  },
  '/api/careers/saved/{slug}': {
    put: operation('Careers', 'saveCareer', 'Save an active career', saved, { parameters: [path('slug')] }),
    delete: operation('Careers', 'removeSavedCareer', 'Remove a saved career', null, { parameters: [path('slug')], status: 204 }),
  },
  '/api/careers/academic-directions': {
    get: operation('Careers', 'listAcademicDirections', 'Explore academic fields and linked professions',
      object({ language, academic_directions: array(ref('AcademicDirection')) }),
      { public: true, parameters: [query('language', language), query('q'), query('profession_slug')] }),
  },
  '/api/jobs/organizations': {
    get: operation('Jobs and Internships', 'searchOrganizations', 'Search the configured organization registry',
      object({ availability: { type: 'string', enum: ['available', 'not_configured'] }, language,
        organizations: array(object({ id: string, provider: string, name: string,
          types: array(string), location: nullable(string), country: nullable(string) })) }),
      { public: true, parameters: [{ ...query('q'), required: true }, query('language', language)] }),
  },
  '/api/jobs/analyze': {
    post: operation('Jobs and Internships', 'analyzeOpportunity', 'Analyze a pasted job description against your account evidence',
      object({
        language, opportunity: object({ saved_job_id: nullable(id), title: string, url: nullable(string) }),
        profession_slug: nullable(string), career_goals: nullable(string), matched_skills: array(skill),
        skills_to_verify: array(string), resume_evidence_used: { type: 'boolean' },
        recommendations: array(object({ action: string, text: string, evidence: nullable(evidence) })),
        personalization: object({ status: { type: 'string', enum: ['ai', 'fallback'] }, provider: string, reason: string }, ['status']),
      }), { body: {
        ...object({ saved_job_id: id, title: { ...string, maxLength: 200 }, description: { ...string, maxLength: 10000 },
          url: { type: 'string', format: 'uri' }, profession_slug: string, language, resume_context: ref('ResumeContext') }, ['description']),
        oneOf: [{ required: ['saved_job_id'], not: { anyOf: [{ required: ['url'] }, { required: ['title'] }] } },
          { required: ['title'], not: { required: ['saved_job_id'] } }],
        additionalProperties: false,
      } }),
  },
};
