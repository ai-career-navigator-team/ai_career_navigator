import { resumeTranslationLanguages } from '../services/resume-translation.js';
import { notificationFields, privacyFields } from '../services/settings.js';

export const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
export const object = (properties, required = Object.keys(properties)) => ({
  type: 'object', properties, ...(required.length && { required }),
});
export const array = (items, limits = {}) => ({ type: 'array', items, ...limits });
export const string = { type: 'string' };
const integer = { type: 'integer' };
const bool = { type: 'boolean' };
const nullableText = { ...string, nullable: true };
const dateTime = { ...string, format: 'date-time' };
const uuid = { ...string, format: 'uuid' };
const choices = (...values) => ({ ...string, enum: values });
const untrimmed = { ...string, minLength: 1, pattern: '\\S' };
const id = { ...integer, minimum: 1 };
const strings = array(string);
const bearer = { ...string, description: 'Opaque bearer token returned by the API.', example: '<access_token>' };
const token = { access_token: bearer, token_type: choices('Bearer') };
const language = choices('en', 'zh-CN');
const ageGroup = choices('under_18', '18_24', '25_34', '35_44', '45_plus', 'prefer_not_to_say');
const optionalPatchText = (maxLength) => ({ ...nullableText, maxLength });
const patchList = array({ ...untrimmed, maxLength: 100 }, { maxItems: 30 });
const email = { ...string, format: 'email', maxLength: 254 };
const credentials = {
  email,
  password: { ...string, format: 'password', minLength: 10, maxLength: 128, writeOnly: true },
};
const username = { ...string, pattern: '^[a-zA-Z0-9_.]{3,20}$', maxLength: 20 };
const date = { ...string, format: 'date' };
const profileExtras = {
  first_name: optionalPatchText(120), last_name: optionalPatchText(120),
  username: { ...username, nullable: true }, city: optionalPatchText(100),
  date_of_birth: { ...date, nullable: true }, current_status: optionalPatchText(120), about_me: optionalPatchText(500),
};
const patchProperties = {
  ...profileExtras,
  display_name: optionalPatchText(120),
  country: optionalPatchText(100),
  preferred_language: { ...choices('en', 'zh-CN', '', null), nullable: true, description: 'An empty string or null resets the preference to English.' },
  age_group: { ...choices(...ageGroup.enum, '', null), nullable: true },
  education: optionalPatchText(2000),
  work_experience: optionalPatchText(2000),
  interests: patchList,
  skills: patchList,
  career_goals: optionalPatchText(2000),
};
const profileProperties = {
  ...profileExtras,
  id,
  email: { ...email, nullable: true },
  display_name: nullableText,
  country: nullableText,
  preferred_language: language,
  age_group: { ...choices(...ageGroup.enum, null), nullable: true },
  education: nullableText,
  work_experience: nullableText,
  interests: strings,
  skills: strings,
  career_goals: nullableText,
  is_guest: bool,
  email_verified_at: { ...dateTime, nullable: true },
  profile_photo_url: nullableText,
  created_at: dateTime,
};
const privacyProperties = Object.fromEntries(privacyFields.map((field) => [field, choices('private', 'public')]));
const notificationProperties = Object.fromEntries(notificationFields.map((field) => [field, bool]));
const code = { ...string, pattern: '^[0-9]{8}$', writeOnly: true };
const currentPassword = { current_password: credentials.password };
const newPassword = { new_password: credentials.password };
const career = {
  id,
  slug: string,
  title: string,
  cluster: string,
  summary: string,
  niche_pivot_friendly: bool,
  market_pulse: ref('MarketPulse'),
};
const range = object({ min: integer, max: integer });
const score = { ...integer, minimum: 0, maximum: 100 };
const matchFields = {
  match_percent: { ...score, description: 'Score relative to the top result. Zero indicates no positive ranking evidence.' },
  reason: string,
};
const provider = choices('gemini', 'groq', 'ollama', 'openai-compatible', 'ark', 'openrouter', 'opencode');
const fallbackReason = choices(
  'not_configured', 'daily_limit', 'session_limit', 'daily_limit_unavailable', 'spending_limit', 'spending_limit_unavailable', 'provider_daily_limit',
  'rate_limited', 'quota_exceeded', 'timeout', 'service_unavailable', 'network_error',
  'invalid_response', 'unavailable', 'provider_authentication', 'provider_billing', 'model_unavailable',
  'provider_request_rejected',
  'provider_token_limit',
);
const savedMatchFallbackReason = choices(...fallbackReason.enum, 'not_saved', 'insufficient_evidence');
const guidance = {
  strengths: strings,
  skills_to_develop: strings,
  roadmap: array(ref('RoadmapStep'), { minItems: 3, maxItems: 3 }),
};
const evidence = { question_id: string, quote: string, kind: choices('interest', 'experience', 'goal', 'constraint') };
const progress = {
  assessment_id: uuid,
  language,
  stage: choices('general', 'adaptive', 'clarification'),
  question: ref('Question'),
  progress: object({ answered: { ...integer, minimum: 0, maximum: 24 }, target: { ...integer, enum: [18, 25] } }),
  assessment_version: { ...integer, enum: [2] },
  question_phase: choices('getting_to_know_you', 'thinking', 'strengths', 'values', 'next_steps'),
};
const result = {
  assessment_id: uuid,
  session_id: { ...id, nullable: true },
  user_id: id,
  completed_at: dateTime,
  language,
  trait_scores: object({ analytics: score, creativity: score, people: score, structure: score, autonomy: score }),
  directions: array(ref('Direction'), { maxItems: 3 }),
  specializations: array(ref('Specialization'), { maxItems: 5 }),
  professions: array(ref('RecommendedProfession'), { minItems: 1, maxItems: 5 }),
  custom_analysis: array(ref('CustomAnswerAnalysis')),
  personalization: { oneOf: [ref('AiPersonalization'), ref('FallbackPersonalization')] },
  assessment_version: { ...integer, enum: [2] },
};
const requiredProgress = Object.keys(progress).filter((key) => !['assessment_version', 'question_phase'].includes(key));
const requiredResult = Object.keys(result).filter((key) => key !== 'assessment_version');
const answerFields = {
  question_id: untrimmed,
  option_id: untrimmed,
  option_ids: { ...array(untrimmed, { minItems: 1, maxItems: 3 }), uniqueItems: true },
  custom_answer: { ...untrimmed, maxLength: 1000 },
  note: { ...string, maxLength: 1000 },
};
const answerChoice = [
  { required: ['option_id'] },
  { required: ['option_ids'] },
  { required: ['custom_answer'] },
];
const skillLevel = {
  ...integer, minimum: 1, maximum: 5,
  description: '1 = beginner, 2 = developing, 3 = independent, 4 = advanced, 5 = expert.',
};
const skillCategory = { ...choices('technical', 'soft', 'digital', 'language', 'management', 'creative', 'other', null), nullable: true };
const skillInputFields = {
  category: skillCategory,
  name: { ...untrimmed, maxLength: 100 },
  notes: optionalPatchText(1000),
  self_assessed_level: { ...skillLevel, nullable: true, description: skillLevel.description + ' Use null to clear your rating.' },
};
const skillRequirement = {
  name: string,
  key: string,
  target_level: { ...integer, enum: [3], description: 'Default planning target used for catalog skill names.' },
  status: choices('missing', 'unrated', 'below_target', 'meets_target'),
  priority: choices('high', 'medium', 'review', 'none'),
  skill_id: { ...id, nullable: true },
  current_level: { ...skillLevel, nullable: true },
  evidence: { ...choices('practical', 'self_reported', null), nullable: true },
};
const skillCareerIds = array(id, { minItems: 1, maxItems: 5, uniqueItems: true });
const skillGapFields = {
  target_basis: choices('default_level_3'),
  careers: array(object({
    id, slug: string, title: string, requirements_status: choices('available', 'unavailable'),
    requirements: array(ref('SkillRequirement')),
  }), { maxItems: 5 }),
  prioritized_gaps: array(object({ ...skillRequirement, career_ids: skillCareerIds })),
};
const challengeDifficulty = choices('beginner', 'intermediate', 'advanced');
const weeklyStudyMinutes = { ...integer, minimum: 30, maximum: 2400 };
const milestoneFields = {
  title: { ...untrimmed, maxLength: 120 },
  action: { ...untrimmed, maxLength: 400 },
  outcome: { ...untrimmed, maxLength: 240 },
  estimated_minutes: { ...integer, minimum: 5, maximum: 2400 },
  notes: { ...untrimmed, maxLength: 1000, nullable: true },
};
const interviewEvaluationStatus = choices('pending', 'ai', 'unavailable');
const interviewScore = { points: integer, max_points: integer };
const interviewMode = choices('mixed', 'technical', 'behavioral', 'custom');
const interviewAnalyticsCounts = object({
  sessions: integer, in_progress: integer, paused: integer, completed: integer,
  ended_early: integer, answered: integer, skipped: integer, scored: integer,
  average_percent: { type: 'number', minimum: 0, maximum: 100, nullable: true },
});
const interviewSessionSummary = {
  id: uuid,
  profession: object({ id, slug: string, title: string, career_field: string }),
  difficulty: challengeDifficulty,
  language,
  mode: interviewMode,
  status: choices('in_progress', 'paused', 'completed'),
  processing: bool,
  progress: object({ answered: { ...integer, minimum: 0, maximum: 6 }, total: { ...integer, enum: [2, 4, 6] } }),
  skipped: { ...integer, minimum: 0, maximum: 6 },
  paused_at: { ...dateTime, nullable: true },
  ended_early_at: { ...dateTime, nullable: true },
  evaluation_status: interviewEvaluationStatus,
  score: { ...object(interviewScore), nullable: true },
  created_at: dateTime,
  updated_at: dateTime,
};
const interviewQuestion = object({
  id: string,
  type: choices('behavioral', 'situational', 'technical', 'problem-solving', 'custom', 'follow_up'),
  text: string,
  source: choices('bank', 'ai', 'fallback', 'custom'),
  relevance: choices('profession', 'career_field', 'general', 'custom'),
  provider,
  reason: choices(...fallbackReason.enum, 'interview_feedback_reserved'),
}, ['id', 'type', 'text', 'source', 'relevance']);
const submissionStatus = choices('submitted', 'evaluating', 'evaluated', 'unavailable');
const practiceCounts = {
  submitted_count: integer, evaluated_count: integer, latest_submission_id: uuid,
};
const challengeProgressFields = {
  challenge_id: string, ...practiceCounts, latest_status: submissionStatus, last_submitted_at: dateTime,
};
const criterion = { id: string, points: integer };
const practiceScope = choices('practice_artifact');
const challengeEvaluation = {
  ...object({
    status: choices('ai', 'unavailable'),
    scope: practiceScope,
    provider, cached: bool, reason: fallbackReason,
    points: integer, max_points: integer,
    criteria: array(object({
      ...criterion, max_points: integer, evidence: { ...nullableText, maxLength: 240 },
      feedback: { ...string, maxLength: 280 },
    })),
  }, ['status', 'scope']),
  nullable: true,
};

const resumeEntry = object({
  name: { ...untrimmed, maxLength: 120 },
  organization: { ...untrimmed, maxLength: 120 },
  dates: { ...untrimmed, maxLength: 80 },
  details: { ...untrimmed, maxLength: 500 },
}, ['name']);
const resumeSectionNames = ['skills', 'education', 'work_experience', 'projects', 'certifications'];
const resumeSections = Object.fromEntries(resumeSectionNames.map((section) => [section, array(ref('ResumeEntry'), { maxItems: 25 })]));
const resumeTitle = { ...untrimmed, maxLength: 120 };
const resumeEditor = {
  contact: object({ full_name: nullableText, email: nullableText, phone: nullableText, location: nullableText, website: nullableText }, []),
  styling: object({
    template: nullableText, font_family: nullableText,
    accent_color: { ...nullableText, pattern: '^#[0-9a-fA-F]{6}$' },
    font_size: { ...integer, minimum: 8, maximum: 24, nullable: true },
    page_size: { ...choices('A4', 'A3', 'US Letter'), nullable: true },
    columns: { ...choices('one', 'two'), nullable: true },
    margins: { type: 'number', minimum: 5, maximum: 30, nullable: true },
    line_spacing: { type: 'number', minimum: 1, maximum: 2.5, nullable: true },
  }, []),
  custom_sections: array(object({
    title: { ...string, maxLength: 120 }, content: { ...string, maxLength: 4000 },
  }), { maxItems: 10 }),
  draft_progress: object({
    current_step: { ...nullableText, maxLength: 80 },
    completed_steps: array({ ...string, maxLength: 80 }, { maxItems: 20, uniqueItems: true }),
  }, []),
};
const resumeSummary = {
  id: uuid, title: resumeTitle, language,
  source_resume_id: { ...uuid, nullable: true },
  file_media_type: { ...choices('application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', null), nullable: true },
  created_at: dateTime, updated_at: dateTime,
  revision: { ...integer, minimum: 0 },
  draft_progress: resumeEditor.draft_progress,
};
const resumeUpdate = { title: resumeTitle, language, sections: ref('ResumeSectionUpdate'), ...resumeEditor };
const resumeContext = { resume_context: ref('ResumeContext') };
const resumeGuidance = { resume_guidance: ref('ResumeGuidance') };
const resumeConsent = { ...bool, enum: [true] };

export const schemas = {
  SettingsResponse: object({ settings: object({
    preferred_language: language, privacy_settings: object(privacyProperties),
    notification_settings: object(notificationProperties),
  }) }),
  SettingsPatch: {
    ...object({
      preferred_language: language,
      privacy_settings: { ...object(privacyProperties, []), additionalProperties: false },
      notification_settings: { ...object(notificationProperties, []), additionalProperties: false },
    }, []),
    minProperties: 1, additionalProperties: false,
  },
  NotificationList: object({
    notifications: array(object({
      id, kind: choices('career_recommendations', 'roadmap_created', 'roadmap_completed', 'cv_analysis_completed', 'support_update',
        'job_status_changed', 'learning_reminder', 'platform_update'),
      message: string, related_id: string, created_at: dateTime, read_at: { ...dateTime, nullable: true },
    }), { maxItems: 20 }),
    next_before: { ...id, nullable: true },
  }),
  PublicProfile: object({ profile: object({
    ...Object.fromEntries(privacyFields.filter((key) => key !== 'profile_photo').map((key) => [key, string])),
    profile_photo_url: string,
  }, []) }),
  ProfilePhoto: object({ profile_photo_url: string }),
  EmailCodeAccepted: object({ accepted: { ...bool, enum: [true] } }),
  EmailCode: object({ code }),
  EmailChangeRequest: object({ email, ...currentPassword }),
  PasswordResetRequest: object({ email, language }, ['email']),
  PasswordResetConfirm: object({ email, code, ...newPassword }),
  PasswordChange: object({ ...currentPassword, ...newPassword }),
  AccountDelete: object({ ...currentPassword, confirmation: choices('DELETE') }),
  ResumeEntry: { ...resumeEntry, additionalProperties: false },
  ResumeSectionUpdate: { ...object(resumeSections, []), additionalProperties: false },
  ResumeCreate: { ...object({ ...resumeUpdate, source_resume_id: { type: 'string', format: 'uuid' } }, ['title']), additionalProperties: false },
  ResumeUpdate: { ...object({ ...resumeUpdate, revision: resumeSummary.revision }, []), minProperties: 1, additionalProperties: false },
  Resume: object({ ...resumeSummary, ...resumeEditor, sections: object(resumeSections), extracted_text: { ...nullableText, maxLength: 40000 } }),
  ResumeResponse: object({ resume: ref('Resume') }),
  ResumeExtraction: object({ contact: resumeEditor.contact, sections: ref('ResumeSectionUpdate'), requires_review: { ...bool, enum: [true] } }),
  ResumeExtractionResponse: object({ extraction: ref('ResumeExtraction') }),
  ResumeUploadResponse: object({ resume: ref('Resume'), extraction: ref('ResumeExtraction') }),
  ResumeList: object({ resumes: array(object(resumeSummary), { maxItems: 20 }), next_offset: { ...integer, nullable: true } }),
  ResumeAnalyze: {
    ...object({ consent: resumeConsent, target_role: { ...untrimmed, maxLength: 120 } }, ['consent']),
    additionalProperties: false,
  },
  ResumeContext: { ...object({ resume_id: uuid, consent: resumeConsent }), additionalProperties: false },
  ResumeGuidance: object({
    status: choices('ai', 'fallback'),
    provider,
    reason: choices(...fallbackReason.enum, 'no_resume_content'),
    suggestions: array(object({
      code: choices('clarify_result', 'clarify_contribution', 'add_example', 'clarify_credential',
        'tailor_to_role', 'practice_skill', 'prepare_example', 'check_dates'),
      action: string,
      evidence: {
        ...object({ section: choices(...resumeSectionNames, 'custom', 'document'), quote: string, source: choices('resume_claim') }),
        nullable: true,
      },
    }), { minItems: 1, maxItems: 4 }),
  }, ['status', 'suggestions']),
  ResumeAnalysisResponse: object({ guidance: ref('ResumeGuidance') }),
  ResumeTranslationInput: { ...object({
    text: { ...string, minLength: 1, maxLength: 2400 },
    target_language: choices(...resumeTranslationLanguages), consent: resumeConsent,
  }), additionalProperties: false },
  ResumeTranslationResult: object({
    status: choices('ai', 'unavailable'), target_language: choices(...resumeTranslationLanguages),
    translation: nullableText, provider, reason: fallbackReason,
  }, ['status', 'target_language', 'translation']),
  InterviewEvaluate: object(resumeContext, []),
  InterviewCreate: {
    ...object({
      profession_slug: { ...string, pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$', maxLength: 100 },
      difficulty: challengeDifficulty,
      language: { ...language, description: 'Defaults to the account language.' },
      mode: { ...interviewMode, default: 'mixed' },
      custom_questions: {
        ...array({ ...untrimmed, maxLength: 500 }, { minItems: 1, maxItems: 3 }),
        description: 'Required for custom mode and accepted only in that mode. Submit prompts in the selected language.',
      },
    }, ['profession_slug', 'difficulty']),
    additionalProperties: false,
  },
  InterviewAnswer: {
    ...object({ question_id: untrimmed, answer: { ...untrimmed, maxLength: 1500 } }),
    additionalProperties: false,
  },
  InterviewSkip: {
    ...object({ question_id: untrimmed }),
    additionalProperties: false,
  },
  InterviewAnalytics: object({
    totals: interviewAnalyticsCounts,
    by_mode: object({
      mixed: interviewAnalyticsCounts, technical: interviewAnalyticsCounts,
      behavioral: interviewAnalyticsCounts, custom: interviewAnalyticsCounts,
    }, []),
    recent_scores: array(object({
      id: uuid, mode: interviewMode, updated_at: dateTime, ended_early: bool,
      answered: integer, planned: integer, ...interviewScore,
      percent: { type: 'number', minimum: 0, maximum: 100 },
    }), { maxItems: 20 }),
  }),
  InterviewHistory: object({
    sessions: array(object(interviewSessionSummary), { maxItems: 20 }),
    next_offset: { ...integer, nullable: true },
  }),
  InterviewSessionResponse: object({
    session: object({
      ...interviewSessionSummary,
      current_question: { ...interviewQuestion, nullable: true },
      transcript: array(object({ question: interviewQuestion, answer: string }), { maxItems: 6 }),
      evaluation: {
        ...object({
          status: choices('ai', 'unavailable'),
          scope: choices('practice_interview'),
          provider, cached: bool, reason: choices(...fallbackReason.enum, 'no_answers'),
          retry_at: { ...dateTime, description: 'Earliest daily account allowance reset when the limit is enabled.' },
          ...interviewScore,
          strengths: strings, mistakes: strings, suggestions: strings, missing_knowledge: strings,
          improved_answers: array(object({
            question_id: string, example: { ...string, maxLength: 480 },
          }), { maxItems: 3 }),
          criteria: array(object({
            question_id: string, criterion_id: string,
            ...interviewScore,
            evidence: { ...nullableText, maxLength: 180 },
            feedback: { ...string, maxLength: 240 },
            suggestion: { ...nullableText, maxLength: 240 },
            missing_knowledge: { ...nullableText, maxLength: 240 },
          }, ['question_id', 'criterion_id', 'points', 'max_points', 'evidence', 'feedback', 'suggestion'])),
        }, ['status', 'scope']),
        nullable: true,
      },
      guidance: object({ examples: string, interpretation: string }),
      ...resumeGuidance,
    }, [...Object.keys(interviewSessionSummary), 'current_question', 'transcript', 'evaluation', 'guidance']),
  }),
  Error: object({ error: string, code: string }, ['error']),
  Health: object({ status: choices('ok') }),
  Credentials: object({ ...credentials, remember: bool }, ['email', 'password']),
  Registration: object({
    ...credentials, display_name: optionalPatchText(120), username, preferred_language: language, remember: bool,
  }, ['email', 'password']),
  UserProfile: object(profileProperties),
  AuthUser: object(profileProperties, Object.keys(profileProperties).filter((field) => field !== 'created_at')),
  AuthResponse: object({ ...token, session_id: uuid, expires_in: id, user: ref('AuthUser') }),
  SessionReference: object({ session_id: uuid }),
  DeviceSessions: object({ sessions: array(object({ id: uuid, device: string, current: bool,
    created_at: dateTime, last_seen_at: dateTime, expires_at: dateTime })) }),
  IdentityResponse: object({ user: ref('UserProfile') }),
  GuestTransfer: object({ guest_access_token: bearer }),
  GuestTransferResult: object({ transferred_assessments: { ...integer, minimum: 0 } }),
  ProfilePatch: {
    ...object(patchProperties, []),
    anyOf: Object.keys(patchProperties).map((field) => ({ required: [field] })),
  },
  ProfileResponse: object({ profile: ref('UserProfile') }),
  CareerPickerOption: object({
    id, slug: string, title: string, category: nullableText, title_zh: nullableText, category_zh: nullableText,
  }),
  Career: object({ ...career, tags: strings, is_active: { ...bool, enum: [true] } }),
  MarketPulse: {
    ...object({
      career_field: string,
      specializations: strings,
      education_requirements: string,
      education_market: string,
      interests: strings,
      demand: string,
      ai_impact: string,
      market_data_basis: string,
      salary_data_basis: string,
      key_skills: strings,
      salary_tiers: {
        ...object({ market: string, currency: string, period: string, basis: string, entry: range, mid: range, senior: range }, []),
        nullable: true,
      },
    }, []),
    description: 'Catalog metadata stored as JSON. Fields vary by role and additional metadata may appear.',
  },
  AssessmentStart: object({
    language, assessment_version: { ...integer, enum: [1, 2], default: 2 },
    life_stage: choices('school', 'university', 'graduate', 'working', 'career_changer'),
  }, []),
  AssessmentStarted: object({ ...progress, user_id: id, ...token }, [...requiredProgress, 'user_id']),
  Question: object({
    id: string,
    dimension: string,
    text: string,
    source: choices('bank', 'ai', 'fallback'),
    allows_custom_answer: bool,
    type: choices('scenario', 'multiple_choice', 'yes_no_unsure', 'preference_scale', 'open_ended'),
    max_selections: { ...integer, enum: [3] },
    options: array(object({ id: string, label: string })),
  }, ['id', 'dimension', 'text', 'source', 'allows_custom_answer', 'options']),
  BankAnswer: { ...object(answerFields, ['question_id']), oneOf: answerChoice },
  AssessmentAnswer: { ...object({ assessment_id: uuid, ...answerFields }, ['assessment_id', 'question_id']), oneOf: answerChoice },
  AssessmentInProgress: object(
    { ...progress, complete: { ...bool, enum: [false] }, clarifications: ref('ClarificationSummary') },
    [...requiredProgress, 'complete'],
  ),
  AssessmentCompleted: object({
    complete: { ...bool, enum: [true] },
    result: object({ ...result, clarifications: ref('ClarificationSummary') }, requiredResult),
  }),
  AssessmentEvaluation: object(
    { answers: array(ref('BankAnswer'), { minItems: 15, maxItems: 18 }), language },
    ['answers'],
  ),
  AssessmentEvaluated: object({ ...result, ...token }, requiredResult),
  AssessmentEvaluatedEnvelope: object({
    complete: { ...bool, enum: [true] },
    result: object({ ...result, clarifications: ref('ClarificationSummary') }, requiredResult),
  }),
  ClarificationSummary: object({
    status: choices('ai', 'mixed', 'fallback'),
    ai_questions: { ...integer, minimum: 0, maximum: 4 },
    provider,
    reason: fallbackReason,
  }, ['status', 'ai_questions']),
  CustomAnswerAnalysis: object({
    question_id: string,
    source: choices('ai', 'fallback'),
    evidence: { ...object(evidence), nullable: true },
    scoring_keywords: array(string, { maxItems: 3 }),
  }),
  Direction: object({ name: string, ...matchFields, score_basis: choices('relative_to_top_direction', 'relative_to_top_profession'),
    profession_slug: string }, ['name', 'match_percent', 'reason', 'score_basis']),
  Specialization: object({ name: string, ...matchFields, score_basis: choices('relative_to_top_profession'),
    profession_slug: string }, ['name', 'match_percent', 'reason', 'score_basis']),
  RecommendedProfession: object({
    ...career, ...matchFields, score_basis: choices('relative_to_top_profession'), ai_explanation: string,
    analysis: object({
      evidence: array(ref('CareerEvidence'), { maxItems: 3 }),
      skill_gaps: array(object({ key: string, name: string, status: choices('missing', 'unrated', 'below_target') }), { maxItems: 3 }),
      difficulty: string, next_step: string, catalog_education: string,
    }, ['evidence', 'skill_gaps', 'difficulty', 'next_step']),
    ai_analysis: object({
      evidence: array(ref('CareerEvidence'), { maxItems: 3 }),
      difficulty: string, next_step: string,
      requirements: array(object({ id: string, name: string, kind: choices('skill', 'education') }), { maxItems: 3 }),
      skill_gaps: array(object({ key: string, name: string, status: choices('missing', 'unrated', 'below_target') }), { maxItems: 3 }),
      uncertainty: string,
    }, ['evidence', 'difficulty', 'next_step']),
  }, [...Object.keys(career), ...Object.keys(matchFields), 'score_basis']),
  CareerEvidence: object({
    id: string, source: choices('assessment', 'skills', 'resume'),
    kind: choices('self_reported_ability', 'interest', 'preference', 'reflection', 'recorded_practice', 'self_reported_skill', 'resume_claim'),
    text: string, prompt: string, level: skillLevel, section: string,
  }, ['id', 'source', 'kind', 'text']),
  RoadmapStep: object({ phase: string, action: string, outcome: string }),
  AiPersonalization: object({
    status: choices('ai'),
    ranking_source: choices('ai', 'deterministic'),
    provider,
    model: string,
    cached: bool,
    overview: string,
    ...guidance,
    filtered_fields: object({ overview: bool, profession_explanations: { ...integer, minimum: 0, maximum: 5 } }),
  }, ['status', 'cached', 'overview', ...Object.keys(guidance)]),
  FallbackPersonalization: object({
    status: choices('fallback'),
    ranking_source: choices('deterministic'),
    reason: savedMatchFallbackReason,
    message: string,
    strengths: { ...guidance.strengths, maxItems: 0 },
    skills_to_develop: { ...guidance.skills_to_develop, maxItems: 0 },
    roadmap: array(ref('RoadmapStep'), { maxItems: 0 }),
  }, ['status', 'reason', 'message', ...Object.keys(guidance)]),
  SkillCreate: { ...object(skillInputFields, ['name']), additionalProperties: false },
  SkillUpdate: { ...object(skillInputFields, []), minProperties: 1, additionalProperties: false },
  UserSkill: object({
    id,
    name: string,
    key: string,
    category: skillCategory,
    notes: nullableText,
    self_assessment: { ...object({ level: skillLevel, assessed_at: dateTime }), nullable: true },
    practical_assessment: {
      ...object({ level: skillLevel, reference: string, assessed_at: dateTime }),
      nullable: true,
      description: 'Latest practical result recorded by a trusted assessment workflow.',
    },
    created_at: dateTime,
    updated_at: dateTime,
  }),
  SkillResponse: object({ skill: ref('UserSkill') }),
  SkillList: object({ skills: array({
    allOf: [ref('UserSkill'), object({ challenge_practice: { ...object(practiceCounts), nullable: true } })],
  }) }),
  SkillCompare: {
    ...object({ career_ids: skillCareerIds, language, include_ai: { ...bool, default: true }, ...resumeContext }, ['career_ids']),
    additionalProperties: false,
  },
  SkillRequirement: object(skillRequirement),
  SkillComparison: object({
    language,
    ...skillGapFields,
    careers: { ...skillGapFields.careers, minItems: 1 },
    guidance: object({
      status: choices('ai', 'fallback', 'skipped', 'not_needed'),
      provider,
      cached: bool,
      reason: fallbackReason,
      recommendations: array(object({ skill_key: string, action: { ...string, maxLength: 280 } }), { maxItems: 5 }),
    }, ['status', 'recommendations']),
    ...resumeGuidance,
  }, ['language', ...Object.keys(skillGapFields), 'guidance']),
  CareerMatchRefresh: { ...object({ language, ...resumeContext }, []), additionalProperties: false },
  CareerMatch: object({
    assessment_session_id: id,
    completed_at: dateTime,
    refreshed_at: { ...dateTime, nullable: true },
    language,
    trait_scores: result.trait_scores,
    directions: result.directions,
    academic_directions: array(ref('AcademicDirection')),
    specializations: result.specializations,
    professions: { ...result.professions, minItems: 0 },
    personalization: result.personalization,
    skill_gaps: object(skillGapFields),
    skills: array(ref('UserSkill')),
    challenge_practice: object({
      scope: choices('practice_activity'),
      history: array(object({ ...challengeProgressFields, title: nullableText, skill_keys: strings })),
    }),
    ...resumeGuidance,
  }, ['assessment_session_id', 'completed_at', 'refreshed_at', 'language', 'trait_scores', 'directions',
    'specializations', 'professions', 'personalization', 'skill_gaps', 'skills', 'challenge_practice', 'academic_directions']),
  RoadmapCreate: {
    ...object({
      career_source: { ...choices('top_match', 'match', 'catalog'),
        description: 'Catalog mode requires a profession slug and does not require an assessment. If omitted, a slug selects a match and no slug selects the top match.' },
      profession_slug: { ...string, maxLength: 100, pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$' },
      language,
      weekly_study_minutes: { ...weeklyStudyMinutes, default: 180 },
      ...resumeContext,
    }, []),
    additionalProperties: false,
  },
  RoadmapMilestonePatch: {
    ...object({ ...milestoneFields, completed: bool }, []),
    minProperties: 1, additionalProperties: false,
  },
  RoadmapMilestone: object({
    id: uuid,
    position: { ...integer, minimum: 1, maximum: 12 },
    objective: { ...string, maxLength: 240, nullable: true },
    ...milestoneFields,
    skill_keys: strings,
    resources: array(object({
      id: string, title: string, provider: string, url: { ...string, format: 'uri' },
      learning_language: string, access_type: string,
      provider_estimated_minutes: { ...integer, nullable: true },
    })),
    challenges: array(object({
      id: string, title: string, difficulty: challengeDifficulty, estimated_minutes: integer,
      expected_deliverable: string, prior_submissions: integer, prior_evaluations: integer,
    })),
    completed_at: { ...dateTime, nullable: true },
    updated_at: dateTime,
  }),
  Roadmap: object({
    id: uuid,
    assessment_session_id: { ...id, nullable: true },
    language,
    profession: object({ id, slug: string, title: string }),
    weekly_study_minutes: weeklyStudyMinutes,
    prioritized_skills: array(object({
      key: string, name: string, priority: skillRequirement.priority, status: skillRequirement.status,
      evidence: skillRequirement.evidence, current_level: skillRequirement.current_level,
      focus: choices('needs_practice', 'bridge', 'verify_claim', 'build_on_experience', 'extend_recorded_skill'),
      resume_evidence: { ...choices('listed', 'described_use'), nullable: true },
      transferable_experience: string,
    }, ['key', 'name', 'priority', 'status', 'evidence', 'current_level']), { maxItems: 6 }),
    personalization: { oneOf: [
      object({ status: choices('ai'), provider, cached: bool }),
      object({ status: choices('fallback'), reason: fallbackReason }),
    ] },
    milestones: array(ref('RoadmapMilestone'), { minItems: 1, maxItems: 12 }),
    study_plan: object({ estimated_minutes: integer, estimated_weeks: integer }),
    progress: object({ completed_milestones: integer, total_milestones: integer, completed_estimated_minutes: integer }),
    created_at: dateTime,
    archived_at: { ...dateTime, nullable: true },
    ...resumeGuidance,
  }, ['id', 'assessment_session_id', 'language', 'profession', 'weekly_study_minutes', 'prioritized_skills',
    'personalization', 'milestones', 'study_plan', 'progress', 'created_at']),
  RoadmapResponse: object({ roadmap: ref('Roadmap') }),
  RoadmapList: object({
    roadmaps: array(ref('Roadmap'), { maxItems: 20 }), next_offset: { ...integer, nullable: true },
  }),
  Challenge: object({
    id: string, career_field: string, profession_slugs: strings, skills: strings, difficulty: challengeDifficulty,
    estimated_minutes: integer, title: string, description: string, instructions: string, expected_deliverable: string,
    match_basis: choices('shared_skill', 'career_field'),
    rubric: object({ max_points: integer, criteria: array(object({ ...criterion, full_credit_when: string })) }),
  }, ['id', 'career_field', 'profession_slugs', 'skills', 'difficulty', 'estimated_minutes', 'title', 'description', 'instructions', 'expected_deliverable', 'rubric']),
  ChallengeList: object({ language, challenges: array(ref('Challenge')) }),
  ChallengeDetail: object({
    language, challenge: ref('Challenge'), execution_guidance: string, rubric_interpretation: string,
  }),
  ChallengeSubmit: {
    ...object({ artifact: { ...untrimmed, maxLength: 6000 }, language: { ...language, default: 'en' } }, ['artifact']),
    additionalProperties: false,
  },
  ChallengeProgress: object({ progress: array(object(challengeProgressFields)) }),
  ChallengeEvaluation: challengeEvaluation,
  ChallengeSubmissionResponse: object({
    submission: object({
      id: uuid, challenge_id: string, artifact: string, language, skill_keys: strings, status: submissionStatus,
      evaluation: ref('ChallengeEvaluation'),
      created_at: dateTime, updated_at: dateTime,
    }),
  }),
  LearningResourceList: object({
    language,
    resources: array(object({
      id: string, title: string, description: string, primaryCareerField: string, careerFields: strings,
      skills: strings, catalogSkillMatches: strings, difficulty: choices(...challengeDifficulty.enum, 'mixed'),
      difficultyBasis: string, prerequisites: object({ basis: string, skills: strings }),
      type: string, provider: string, url: { ...string, format: 'uri' },
      learningLanguages: strings, languageEditions: array(object({ language: string, url: { ...string, format: 'uri' } })),
      access: { type: 'object', additionalProperties: true },
      studyTime: { ...object({ estimatedMinutes: integer, basis: string, sourceUrl: string }), nullable: true },
      geography: object({ contentJurisdictions: strings, availabilityCountries: { ...strings, nullable: true } }),
      verification: object({ method: string, checkedOn: { ...string, format: 'date' } }),
    })),
  }),
};
