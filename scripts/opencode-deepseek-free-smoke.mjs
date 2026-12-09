#!/usr/bin/env node

import { randomUUID } from 'node:crypto';

const DEFAULT_BASE_URL = 'https://opencode.ai/inference/openai/v1';
const DEFAULT_MODEL = 'deepseek-v4.1-flash-free';
const FREE_MODELS = new Set(['deepseek-v4.1-flash-free', 'deepseek-v4-flash-free']);
const apiKey = process.env.OPENCODE_API_KEY?.trim();
const baseUrl = process.env.OPENCODE_BASE_URL?.trim() || DEFAULT_BASE_URL;
const model = process.env.OPENCODE_MODEL?.trim() || DEFAULT_MODEL;

function endpointUrl() {
  const url = new URL(baseUrl);
  if (url.protocol !== 'https:' || url.hostname !== 'opencode.ai' || url.username || url.password ||
      url.search || url.hash || url.pathname.replace(/\/+$/, '') !== '/inference/openai/v1') {
    throw new Error('Free smoke test requires https://opencode.ai/inference/openai/v1.');
  }
  url.pathname = '/inference/openai/v1/chat/completions';
  return url;
}

function responseSchema() {
  return {
    type: 'object', additionalProperties: false,
    required: ['language', 'summary', 'recommendations'],
    properties: {
      language: { type: 'string', enum: ['en', 'zh-CN'] },
      summary: { type: 'string', minLength: 1, maxLength: 240 },
      recommendations: {
        type: 'array', minItems: 2, maxItems: 2,
        items: { type: 'string', minLength: 1, maxLength: 160 },
      },
    },
  };
}

const prompts = [
  { language: 'en', text: 'A synthetic user enjoys debugging small web apps, explaining technical ideas, and organizing tasks. Return two concise next-step recommendations.' },
  { language: 'zh-CN', text: '一位虚构用户喜欢调试小型网页应用、解释技术概念并安排任务。请返回两条简洁的下一步建议。' },
];

function tokenCount(usage, names) {
  for (const name of names) {
    const value = Number(usage?.[name]);
    if (Number.isSafeInteger(value) && value >= 0) return value;
  }
  return null;
}

function reportedCost(body) {
  for (const value of [body?.usage?.cost, body?.usage?.cost_usd, body?.cost, body?.cost_usd]) {
    const number = Number(value);
    if (Number.isFinite(number) && number >= 0) return number;
  }
  return null;
}

function validate(value, language) {
  const text = [value?.summary, ...(value?.recommendations ?? [])].join(' ');
  const languageText = language === 'zh-CN' ? /\p{Script=Han}/u.test(text) : /[A-Za-z]/u.test(text);
  return value?.language === language && typeof value.summary === 'string' &&
    Array.isArray(value.recommendations) && value.recommendations.length === 2 &&
    value.recommendations.every((item) => typeof item === 'string' && item.trim()) && languageText;
}

async function run(prompt, endpoint) {
  const started = performance.now();
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      accept: 'application/json', 'content-type': 'application/json', authorization: `Bearer ${apiKey}`,
      'user-agent': 'ai-career-navigator-opencode-smoke/1', 'x-opencode-session': randomUUID(),
    },
    redirect: 'error',
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: 'Return exactly one JSON object matching the supplied schema. Do not include Markdown.' },
        { role: 'user', content: prompt.text },
      ],
      temperature: 0.2,
      max_tokens: 256,
      response_format: { type: 'json_schema', json_schema: { name: 'deepseek_free_smoke', strict: true, schema: responseSchema() } },
    }),
  });
  const latencyMs = Math.round(performance.now() - started);
  const bodyText = await response.text();
  let body;
  try { body = bodyText ? JSON.parse(bodyText) : undefined; } catch { body = undefined; }
  if (!response.ok) {
    return {
      language: prompt.language, latency_ms: latencyMs, http_status: response.status, pass: false,
      reason: 'http_error', provider_error: body?.error && {
        code: body.error.code ?? null, type: body.error.type ?? null, message: body.error.message ?? null,
      },
    };
  }
  const choice = body?.choices?.[0];
  let value;
  try { value = typeof choice?.message?.content === 'string' ? JSON.parse(choice.message.content) : undefined; } catch { value = undefined; }
  const promptTokens = tokenCount(body?.usage, ['prompt_tokens', 'input_tokens']);
  const completionTokens = tokenCount(body?.usage, ['completion_tokens', 'output_tokens']);
  const cost = reportedCost(body);
  return {
    language: prompt.language, latency_ms: latencyMs, http_status: response.status,
    finish_reason: choice?.finish_reason ?? null, prompt_tokens: promptTokens,
    completion_tokens: completionTokens,
    total_tokens: tokenCount(body?.usage, ['total_tokens']) ??
      (promptTokens !== null && completionTokens !== null ? promptTokens + completionTokens : null),
    reported_cost_usd: cost, pass: validate(value, prompt.language) && (cost === null || cost === 0),
    ...(value && { response: value }),
  };
}

async function main() {
  if (process.env.RUN_OPENCODE_FREE_TEST !== '1') {
    console.log('No API request sent. Set RUN_OPENCODE_FREE_TEST=1 to run the free-only smoke test.');
    return;
  }
  if (!apiKey) throw new Error('OPENCODE_API_KEY is required.');
  if (!FREE_MODELS.has(model)) throw new Error(`Refusing non-free OpenCode model: ${model}`);
  if (process.env.OPENCODE_ALLOW_FREE_MODELS !== 'true') throw new Error('Set OPENCODE_ALLOW_FREE_MODELS=true for the free route.');
  const endpoint = endpointUrl();
  const results = [];
  for (const prompt of prompts) results.push(await run(prompt, endpoint));
  const report = { endpoint: endpoint.href, model, free_only: true, paid_fallback_attempted: false, results,
    overall_pass: results.every(({ pass }) => pass) };
  console.log(JSON.stringify(report, null, 2));
  if (!report.overall_pass) process.exitCode = 1;
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
