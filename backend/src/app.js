import cors from 'cors';
import express from 'express';
import swaggerUi from 'swagger-ui-express';
import pool from './db/pool.js';
import { corsOptions } from './deployment.js';
import { openapi } from './docs/openapi.js';
import accountRouter from './routes/account.js';
import assessmentRouter from './routes/assessment.js';
import authRouter from './routes/auth.js';
import careerAssistantRouter from './routes/career-assistant.js';
import careerMatchRouter from './routes/career-match.js';
import careersRouter from './routes/careers.js';
import challengesRouter from './routes/challenges.js';
import dashboardRouter from './routes/dashboard.js';
import healthRouter from './routes/health.js';
import interviewsRouter from './routes/interviews.js';
import jobsRouter from './routes/jobs.js';
import opportunityWorkspaceRouter from './routes/opportunity-workspace.js';
import learningRouter from './routes/learning.js';
import learningLibraryRouter from './routes/learning-library.js';
import savedCareersRouter from './routes/saved-careers.js';
import profileRouter from './routes/profile.js';
import resumesRouter from './routes/resumes.js';
import roadmapsRouter from './routes/roadmaps.js';
import settingsRouter from './routes/settings.js';
import skillsRouter from './routes/skills.js';
import { configuredOrganizationProvider, configuredVacancyProvider } from './services/opportunity-providers.js';
import supportRouter from './routes/support.js';
import { apiRateLimit, requestLog, securityHeaders, trustedProxies } from './services/http-security.js';

export function createApp(database = pool, { getAccountMailer, vacancyProvider = configuredVacancyProvider(),
  organizationProvider = configuredOrganizationProvider(), rateLimit, logRequest } = {}) {
  const app = express();
  const production = process.env.NODE_ENV === 'production';

  app.disable('x-powered-by');
  app.set('trust proxy', trustedProxies());
  app.use(securityHeaders(production));
  if (production || logRequest) app.use(requestLog(logRequest));
  app.use(cors(corsOptions()));
  if (production || rateLimit) app.use(apiRateLimit(rateLimit));
  app.use('/api/resumes', resumesRouter(database));
  app.use(express.json());
  if (!production) {
    app.get('/api-docs/openapi.json', (request, response) => response.json(openapi));
    app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openapi, {
      customSiteTitle: 'AI Career Navigator API',
      swaggerOptions: { docExpansion: 'list', validatorUrl: null },
    }));
  }
  app.use('/api', healthRouter(database));
  app.use('/api/auth', accountRouter(database, getAccountMailer));
  app.use('/api/auth', authRouter(database));
  app.use('/api/profile', profileRouter(database));
  app.use('/api', settingsRouter(database));
  app.use('/api/skills', skillsRouter(database));
  app.use('/api/challenges', challengesRouter(database));
  app.use('/api/interviews', interviewsRouter(database));
  app.use('/api/careers', savedCareersRouter(database), careersRouter(database));
  app.use('/api/career-assistant', careerAssistantRouter(database));
  app.use('/api/career-match', careerMatchRouter(database));
  app.use('/api/roadmaps', roadmapsRouter(database));
  app.use('/api/dashboard', dashboardRouter(database));
  app.use('/api/learning', learningLibraryRouter(database), learningRouter(database));
  app.use('/api/jobs/workspace', opportunityWorkspaceRouter(database));
  app.use('/api/jobs', jobsRouter(database, vacancyProvider, organizationProvider));
  app.use('/api/support', supportRouter(database));
  app.use('/api/assessment', assessmentRouter(database));
  app.use('/api/quiz', assessmentRouter(database));
  app.use((request, response) => {
    response.status(404).json({ error: 'Route not found' });
  });
  app.use((error, request, response, _next) => {
    const clientError = Number.isInteger(error.status) && error.status >= 400 && error.status < 500;
    const status = clientError || error.status === 503 ? error.status : 500;
    const message = status === 500 ? 'Internal server error' : error.message;

    if (status === 429 && Number.isInteger(error.retryAfter)) response.set('Retry-After', String(error.retryAfter));
    response.status(status).json({
      error: message,
      ...(status === 401 && error.authCode && { code: error.authCode }),
      ...(status === 429 && error.accountAiQuota && { account_ai_quota: error.accountAiQuota }),
    });
  });

  return app;
}

export default createApp();
