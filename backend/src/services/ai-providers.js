import { GoogleGenAI } from '@google/genai';
import { geminiFetch } from './gemini-fetch.js';
import { openRouterModels } from './ai-config.js';
import { reserveProviderRequest } from './provider-quota.js';
import { arkProvider, groqProvider, openAiCompatibleProvider, openRouterProvider, opencodeProvider } from './openai-compatible.js';

export const GEMINI_DEFAULT_MODEL = 'gemini-3.1-flash-lite';

function geminiResponseSchema(schema) {
  // These constraints are checked against the original schema by Ajv after generation.
  const { minLength, maxLength, uniqueItems, properties, items, ...compatible } = schema;
  if (properties) compatible.properties = Object.fromEntries(Object.entries(properties)
    .map(([name, property]) => [name, geminiResponseSchema(property)]));
  if (items) compatible.items = geminiResponseSchema(items);
  return compatible;
}

export function geminiProvider(injectedClient) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!injectedClient && (!apiKey || process.env.NODE_ENV === 'test')) return undefined;
  const model = process.env.GEMINI_MODEL?.trim() || GEMINI_DEFAULT_MODEL;
  return {
    id: 'gemini',
    model,
    ...(!injectedClient && { reserveSpend: ({ priority }) => reserveProviderRequest('gemini', priority) }),
    async generate({ contents, systemInstruction, schema, maxOutputTokens, signal, timeoutMs, careerRanking }) {
      let retryAfter;
      // The ranking schema exceeds Gemini's structured decoding state limit.
      // ai-service still validates the response against the complete schema.
      const responseJsonSchema = careerRanking ? undefined : geminiResponseSchema(schema);
      const transport = injectedClient ? undefined : geminiFetch() || fetch;
      const client = injectedClient || new GoogleGenAI({
        apiKey,
        httpOptions: {
          async fetch(input, init) {
            const response = await transport(input, init);
            retryAfter = response.headers.get('retry-after');
            return response;
          },
        },
      });
      try {
        const response = await client.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            ...(responseJsonSchema && { responseJsonSchema }),
            maxOutputTokens,
            temperature: 0.2,
            abortSignal: signal,
            httpOptions: { timeout: timeoutMs, retryOptions: { attempts: 1 } },
          },
        });
        const finish = response.candidates?.[0]?.finishReason;
        if (response.promptFeedback?.blockReason || ['SAFETY', 'RECITATION', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'SPII'].includes(finish)) {
          throw Object.assign(new Error('Gemini blocked generation'), { status: 403 });
        }
        const usage = response.usageMetadata;
        return {
          text: !finish || finish === 'STOP' ? response.text : undefined,
          model: response.modelVersion,
          ...(finish === 'MAX_TOKENS' && { completionIssue: 'length' }),
          usage: usage && { prompt_tokens: usage.promptTokenCount,
            completion_tokens: usage.candidatesTokenCount, reasoning_tokens: usage.thoughtsTokenCount },
        };
      } catch (error) {
        if (retryAfter) error.retryAfter = retryAfter;
        throw error;
      }
    },
  };
}

export function ollamaProvider() {
  const model = process.env.OLLAMA_MODEL?.trim();
  if (!model) return undefined;
  const baseUrl = process.env.OLLAMA_BASE_URL?.trim() || 'http://127.0.0.1:11434';
  return {
    id: 'ollama',
    model,
    cacheScope: baseUrl,
    async generate({ contents, systemInstruction, schema, maxOutputTokens, signal }) {
      const endpoint = new URL('api/chat', baseUrl.endsWith('/') ? baseUrl : baseUrl + '/');
      if (!['http:', 'https:'].includes(endpoint.protocol)) throw new Error('Invalid Ollama URL protocol');
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        redirect: 'error',
        signal,
        body: JSON.stringify({
          model,
          stream: false,
          format: schema,
          messages: [{ role: 'system', content: systemInstruction }, { role: 'user', content: contents }],
          options: { temperature: 0.2, num_predict: maxOutputTokens },
        }),
      });
      if (!response.ok) {
        await response.body?.cancel().catch(() => {});
        throw Object.assign(new Error('Ollama request failed'), {
          status: response.status,
          retryAfter: response.headers.get('retry-after'),
        });
      }
      const result = await response.json();
      return {
        text: result.done === false || (result.done_reason && result.done_reason !== 'stop') ? undefined : result.message?.content,
        usage: { prompt_tokens: result.prompt_eval_count, completion_tokens: result.eval_count },
      };
    },
  };
}

export function configuredAiProviders(injectedGemini) {
  const registry = new Map([
    ['ark', arkProvider],
    ['gemini', () => geminiProvider(injectedGemini)],
    ['groq', groqProvider],
    ['ollama', ollamaProvider],
    ['openai-compatible', openAiCompatibleProvider],
    ['openrouter', () => openRouterModels().map(openRouterProvider)],
    ['opencode', opencodeProvider],
  ]);
  const primary = process.env.AI_PRIMARY_PROVIDER?.trim() || (injectedGemini ? 'gemini' : 'groq');
  const secondary = process.env.AI_SECONDARY_PROVIDER?.trim();
  if (primary === 'opencode') return [opencodeProvider(), groqProvider()].filter(Boolean);
  const configured = [...new Set([primary, secondary])].map((name) => registry.get(name)?.());
  const [first, second] = configured;
  // Keep the explicit secondary reachable within the two-attempt workflows.
  const [preferred, ...otherModels] = Array.isArray(first) ? first.filter(Boolean) : [first];
  return [preferred, ...[second].flat(), ...otherModels].filter(Boolean);
}
