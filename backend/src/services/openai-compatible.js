import { createHash, randomUUID } from 'node:crypto';
import {
  opencodePricing, OPENCODE_DEFAULT_BASE_URL, OPENCODE_DEFAULT_MODEL, OPENCODE_FREE_BASE_URL,
  openRouterPricing, relayRouterSettings,
} from './ai-config.js';
import { reserveArkSpend, reserveOpenCodeSpend, reserveOpenRouterSpend, reserveRelayRouterSpend } from './ai-usage.js';
import { reserveGroqTokens } from './groq-budget.js';

export const GROQ_MODEL = 'openai/gpt-oss-20b';
const GPT_41_MINI = 'openai/gpt-4.1-mini';
const groqAccessErrors = new Set(['model_permission_blocked', 'permission_denied', 'insufficient_permissions']);
const refusalErrors = new Set([
  'content_filter', 'content_filter_error', 'content_policy_violation', 'prompt_blocked', 'safety', 'safety_violation',
]);
const refusalMessage = /\b(?:content policy violation|violates (?:our |the )?content policy|blocked by (?:the |a )?content filter|blocked (?:for|due to) safety)\b/i;
const providerAccessErrors = new Set(['model_permission_blocked', 'permission_denied', 'insufficient_permissions', 'unauthorized']);

function errorDisposition(error, accessErrors) {
  const identifiers = [error?.code, error?.type].map((value) => String(value ?? '').toLowerCase());
  if (identifiers.some((id) => refusalErrors.has(id)) ||
      (typeof error?.message === 'string' && refusalMessage.test(error.message))) {
    return { contentRefusal: true };
  }
  // A forbidden response needs a structured access error before using another provider.
  return identifiers.some((id) => accessErrors.has(id)) ? { providerAccessDenied: true } : {};
}

function openAiStructuredSchema(schema) {
  // Only project supported wire constraints. The application validates against the original schema.
  const { type, enum: values, properties, items, minItems, maxItems } = schema;
  return {
    type,
    ...(values && { enum: values }),
    ...(properties && {
      properties: Object.fromEntries(Object.entries(properties).map(([key, value]) => [key, openAiStructuredSchema(value)])),
      required: Object.keys(properties),
      additionalProperties: false,
    }),
    ...(items && { items: openAiStructuredSchema(items) }),
    ...(minItems !== undefined && { minItems }),
    ...(maxItems !== undefined && { maxItems }),
  };
}

export function openAiCompatibleProvider() {
  if (process.env.NODE_ENV === 'production') {
    return chatCompletionsProvider({ id: 'openai-compatible', relayRouter: true, ...relayRouterSettings() });
  }
  const baseUrl = process.env.AI_OPENAI_COMPATIBLE_BASE_URL?.trim();
  const model = process.env.AI_OPENAI_COMPATIBLE_MODEL?.trim();
  const apiKey = process.env.AI_OPENAI_COMPATIBLE_API_KEY?.trim();
  return chatCompletionsProvider({ id: 'openai-compatible', baseUrl, model, apiKey });
}

export function groqProvider() {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey || process.env.NODE_ENV === 'test') return undefined;
  return chatCompletionsProvider({
    id: 'groq', apiKey, baseUrl: 'https://api.groq.com/openai/v1', model: GROQ_MODEL,
  });
}

export function arkProvider() {
  const apiKey = process.env.ARK_API_KEY?.trim();
  if (!apiKey) return undefined;
  return chatCompletionsProvider({
    id: 'ark', apiKey,
    baseUrl: process.env.ARK_BASE_URL?.trim() || 'https://ark.cn-beijing.volces.com/api/v3',
    model: process.env.ARK_MODEL?.trim(),
  });
}

export function openRouterProvider(model) {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  const pricing = openRouterPricing(model);
  if (!apiKey || !pricing) return undefined;
  return chatCompletionsProvider({
    id: 'openrouter', apiKey, baseUrl: 'https://openrouter.ai/api/v1',
    model, pricing,
  });
}

export function opencodeProvider() {
  const apiKey = process.env.OPENCODE_API_KEY?.trim();
  const model = process.env.OPENCODE_MODEL?.trim() || OPENCODE_DEFAULT_MODEL;
  const baseUrl = process.env.OPENCODE_BASE_URL?.trim() || OPENCODE_DEFAULT_BASE_URL;
  const pricing = opencodePricing(model);
  if (!apiKey || !pricing || !/^[a-z0-9][a-z0-9.-]{0,127}$/i.test(model)) return undefined;
  if (pricing.free && baseUrl.replace(/\/+$/, '') !== OPENCODE_FREE_BASE_URL) return undefined;
  return chatCompletionsProvider({
    id: 'opencode', apiKey,
    baseUrl,
    model, pricing,
  });
}

function chatCompletionsProvider({ id, baseUrl, model, apiKey, pricing, relayRouter = false }) {
  if (!baseUrl || !model) return undefined;

  let endpoint;
  try {
    endpoint = new URL(baseUrl);
  } catch {
    return undefined;
  }
  if (!['http:', 'https:'].includes(endpoint.protocol) ||
      endpoint.username || endpoint.password || endpoint.search || endpoint.hash) return undefined;
  if (id === 'ark' && endpoint.protocol !== 'https:') return undefined;
  if (id === 'opencode' && (endpoint.protocol !== 'https:' || endpoint.hostname !== 'opencode.ai')) return undefined;
  const ark = id === 'ark';
  const groq = id === 'groq';
  const openRouter = id === 'openrouter';
  const opencode = id === 'opencode';
  const accessErrors = groq ? groqAccessErrors : opencode || relayRouter ? providerAccessErrors : undefined;
  const gpt41Mini = openRouter && model === GPT_41_MINI;
  endpoint.pathname = endpoint.pathname.replace(/\/+$/, '') + '/chat/completions';
  const cacheScope = createHash('sha256').update(JSON.stringify([endpoint.href, apiKey,
    ...(pricing ? Object.values(pricing).map(String) : [])])).digest('hex');

  const payload = ({ contents, systemInstruction, schema, maxOutputTokens, careerRanking, groqContents, disableReasoning }) => ({
    model,
    ...(openRouter && {
      provider: {
        require_parameters: true, allow_fallbacks: false,
        max_price: { prompt: Number(pricing.inputRate) / 1_000_000, completion: Number(pricing.outputRate) / 1_000_000, request: 0 },
      },
      ...(!gpt41Mini && { reasoning: { enabled: false } }),
    }),
    ...(opencode && {
      reasoning: { enabled: false },
      thinking: { type: 'disabled' },
    }),
    messages: [{ role: 'system', content: (ark || relayRouter || (groq && !careerRanking))
      ? systemInstruction + '\nReturn one JSON object matching this schema: ' + JSON.stringify(schema)
      : systemInstruction }, { role: 'user', content: groq ? groqContents ?? contents : contents }],
    ...(groq ? {
      max_completion_tokens: careerRanking ? Math.min(maxOutputTokens, 3000) : maxOutputTokens,
      reasoning_effort: 'low',
      response_format: careerRanking ? {
        type: 'json_schema',
        json_schema: { name: 'career_ranking', strict: true, schema: openAiStructuredSchema(schema) },
      } : { type: 'json_object' },
    } : ark ? {
      max_tokens: maxOutputTokens,
      thinking: { type: 'disabled' },
      response_format: { type: 'json_object' },
    } : relayRouter ? {
      max_tokens: maxOutputTokens,
      ...(disableReasoning && { thinking: { type: 'disabled' } }),
      response_format: { type: 'json_object' },
    } : {
      ...(openRouter || opencode ? { max_tokens: maxOutputTokens } : { max_completion_tokens: maxOutputTokens }),
      response_format: {
        type: 'json_schema',
        json_schema: gpt41Mini || opencode
          ? { name: 'career_navigator_response', strict: true, schema: openAiStructuredSchema(schema) }
          : { name: 'career_navigator_response', schema },
      },
    }),
  });

  return {
    id,
    model,
    cacheScope,
    ...(groq && {
      cooldownKey: 'groq:' + cacheScope,
      attemptLimit: 1,
      reserveSpend: (request) => reserveGroqTokens(cacheScope, payload(request), undefined, request.priority),
    }),
    ...(ark && { reserveSpend: (request) => reserveArkSpend(model, request) }),
    ...(openRouter && {
      cooldownKey: 'openrouter:' + model + ':' + cacheScope,
      attemptLimit: 1,
      paid: !model.endsWith(':free'),
      reserveSpend: (request) => reserveOpenRouterSpend(model, request, undefined, 0, pricing),
    }),
    ...(opencode && {
      cooldownKey: 'opencode:' + model + ':' + cacheScope,
      attemptLimit: 1,
      paid: !pricing.free,
      reserveSpend: (request) => reserveOpenCodeSpend(model, request, undefined, pricing),
    }),
    ...(relayRouter && {
      cooldownKey: 'relayrouter:' + cacheScope,
      attemptLimit: 1,
      paid: true,
      reserveSpend: (request) => reserveRelayRouterSpend(model, {
        messages: payload(request).messages, maxOutputTokens: request.maxOutputTokens,
      }, pricing),
    }),
    async generate(request) {
      const { signal } = request;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(apiKey && { authorization: 'Bearer ' + apiKey }),
          ...(opencode && {
            'user-agent': 'ai-career-navigator-backend/1',
            'x-opencode-session': request.opencodeSession ?? randomUUID(),
          }),
        },
        redirect: 'error',
        signal,
        body: JSON.stringify(payload(request)),
      });
      if (!response.ok) {
        let disposition;
        let usage;
        if (accessErrors) {
          const result = await response.json().catch(() => undefined);
          disposition = errorDisposition(result?.error, accessErrors);
          if (relayRouter) usage = result?.usage;
        } else {
          await response.body?.cancel().catch(() => {});
        }
        throw Object.assign(new Error('OpenAI-compatible request failed'), {
          status: response.status,
          retryAfter: response.headers.get('retry-after'),
          ...(usage && { usage }),
          ...disposition,
        });
      }
      const result = await response.json();
      const { choices, usage, error } = result ?? {};
      const choice = choices?.[0];
      const blocked = choice?.finish_reason === 'content_filter' || Boolean(choice?.message?.refusal);
      if (error || blocked) {
        throw Object.assign(new Error('Chat completion was rejected'), {
          status: blocked ? 403 : Number(error?.code) || Number(error?.status) || undefined,
          retryAfter: response.headers.get('retry-after'), usage,
          ...(accessErrors && errorDisposition(error, accessErrors)),
          ...(blocked && { contentRefusal: true }),
        });
      }
      if (openRouter && model.endsWith(':free') && Number(usage?.cost) > 0) {
        throw Object.assign(new Error('OpenRouter free request reported a charge'), { usage });
      }
      if (opencode && pricing.free && Number(usage?.cost) > 0) {
        throw Object.assign(new Error('OpenCode free request reported a charge'), { usage });
      }
      const text = !choice?.finish_reason || choice.finish_reason === 'stop' ? choice?.message?.content : undefined;
      return {
        text, usage,
        ...((openRouter || opencode || groq || relayRouter) && choice?.finish_reason && choice.finish_reason !== 'stop' && {
          completionIssue: choice.finish_reason === 'length' ? 'length' : 'non_stop',
        }),
      };
    },
  };
}
