import { createHash } from 'node:crypto';
import { openRouterPricing } from './ai-config.js';
import { reserveArkSpend, reserveOpenRouterSpend } from './ai-usage.js';

export function openAiCompatibleProvider() {
  const baseUrl = process.env.AI_OPENAI_COMPATIBLE_BASE_URL?.trim();
  const model = process.env.AI_OPENAI_COMPATIBLE_MODEL?.trim();
  const apiKey = process.env.AI_OPENAI_COMPATIBLE_API_KEY?.trim();
  return chatCompletionsProvider({ id: 'openai-compatible', baseUrl, model, apiKey });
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

function chatCompletionsProvider({ id, baseUrl, model, apiKey, pricing }) {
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
  const ark = id === 'ark';
  const openRouter = id === 'openrouter';
  endpoint.pathname = endpoint.pathname.replace(/\/+$/, '') + '/chat/completions';
  const cacheScope = createHash('sha256').update(JSON.stringify([endpoint.href, apiKey,
    ...(pricing ? Object.values(pricing).map(String) : [])])).digest('hex');

  return {
    id,
    model,
    cacheScope,
    ...(ark && { reserveSpend: (request) => reserveArkSpend(model, request) }),
    ...(openRouter && {
      cooldownKey: 'openrouter:' + model + ':' + cacheScope,
      attemptLimit: 1,
      paid: !model.endsWith(':free'),
      reserveSpend: (request) => reserveOpenRouterSpend(model, request, undefined, 0, pricing),
    }),
    async generate({ contents, systemInstruction, schema, maxOutputTokens, signal }) {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(apiKey && { authorization: 'Bearer ' + apiKey }),
        },
        redirect: 'error',
        signal,
        body: JSON.stringify({
          model,
          ...(openRouter && {
            provider: {
              require_parameters: true, allow_fallbacks: false,
              max_price: { prompt: Number(pricing.inputRate) / 1_000_000, completion: Number(pricing.outputRate) / 1_000_000, request: 0 },
            },
            reasoning: { enabled: false },
          }),
          messages: [{ role: 'system', content: ark
            ? systemInstruction + '\nReturn one JSON object matching this schema: ' + JSON.stringify(schema)
            : systemInstruction }, { role: 'user', content: contents }],
          ...(ark ? {
            max_tokens: maxOutputTokens,
            thinking: { type: 'disabled' },
            response_format: { type: 'json_object' },
          } : {
            ...(openRouter ? { max_tokens: maxOutputTokens } : { max_completion_tokens: maxOutputTokens }),
            response_format: {
              type: 'json_schema',
              json_schema: { name: 'career_navigator_response', schema },
            },
          }),
        }),
      });
      if (!response.ok) {
        await response.body?.cancel().catch(() => {});
        throw Object.assign(new Error('OpenAI-compatible request failed'), {
          status: response.status,
          retryAfter: response.headers.get('retry-after'),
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
        });
      }
      if (openRouter && model.endsWith(':free') && Number(usage?.cost) > 0) {
        throw Object.assign(new Error('OpenRouter free request reported a charge'), { usage });
      }
      const text = !choice?.finish_reason || choice.finish_reason === 'stop' ? choice?.message?.content : undefined;
      return { text, usage };
    },
  };
}
