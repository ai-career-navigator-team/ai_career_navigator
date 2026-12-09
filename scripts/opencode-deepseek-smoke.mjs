#!/usr/bin/env node

import { randomUUID } from 'node:crypto';

const DEFAULT_BASE_URL = 'https://opencode.ai/inference/go/openai/v1';
const DEFAULT_MODEL = 'deepseek-v4.1-flash';
const APPROVAL_SENTINEL = 'I_APPROVE_PAID_TEST';

const baseUrl = process.env.OPENCODE_API_BASE_URL?.trim() || DEFAULT_BASE_URL;
const model = process.env.OPENCODE_MODEL?.trim() || DEFAULT_MODEL;
const apiKey = process.env.OPENCODE_API_KEY?.trim();
const inputRate = numberEnv('OPENCODE_INPUT_USD_PER_MILLION', 0.15);
const outputRate = numberEnv('OPENCODE_OUTPUT_USD_PER_MILLION', 0.60);

function numberEnv(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

function endpointUrl() {
  let url;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new Error('OPENCODE_API_BASE_URL must be a valid URL.');
  }
  if (url.protocol !== 'https:' || url.hostname !== 'opencode.ai' || url.username || url.password ||
      url.search || url.hash) {
    throw new Error('The smoke test only permits an HTTPS opencode.ai endpoint.');
  }
  url.pathname = url.pathname.replace(/\/+$/, '') + '/chat/completions';
  return url;
}

function schema() {
  return {
    type: 'object',
    additionalProperties: false,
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

function prompts() {
  return [
    {
      language: 'en',
      text: 'A synthetic user enjoys debugging small web apps, explaining technical ideas, and organizing tasks. Return two concise next-step recommendations.',
    },
    {
      language: 'zh-CN',
      text: '一位虚构用户喜欢调试小型网页应用、解释技术概念并安排任务。请返回两条简洁的下一步建议。',
    },
  ];
}

function validateResult(value, expectedLanguage) {
  const han = /\p{Script=Han}/u;
  const latin = /[A-Za-z]/u;
  const validShape = value && typeof value === 'object' &&
    value.language === expectedLanguage && typeof value.summary === 'string' &&
    Array.isArray(value.recommendations) && value.recommendations.length === 2 &&
    value.recommendations.every((item) => typeof item === 'string' && item.trim());
  if (!validShape) return { pass: false, reason: 'schema_or_shape' };
  const text = [value.summary, ...value.recommendations].join(' ');
  if (expectedLanguage === 'zh-CN' && !han.test(text)) return { pass: false, reason: 'missing_chinese_text' };
  if (expectedLanguage === 'en' && !latin.test(text)) return { pass: false, reason: 'missing_english_text' };
  return { pass: true };
}

function tokenCount(usage, ...names) {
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

function estimateCost(promptTokens, completionTokens) {
  if (promptTokens === null || completionTokens === null) return null;
  return promptTokens * inputRate / 1_000_000 + completionTokens * outputRate / 1_000_000;
}

async function request(prompt, url) {
  const started = performance.now();
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      authorization: `Bearer ${apiKey}`,
      'user-agent': 'ai-career-navigator-opencode-smoke/1',
      'x-opencode-session': randomUUID(),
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
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'opencode_deepseek_smoke', strict: true, schema: schema() },
      },
    }),
  });
  const latencyMs = Math.round(performance.now() - started);
  const raw = await response.text();
  let body;
  try {
    body = raw ? JSON.parse(raw) : undefined;
  } catch {
    body = undefined;
  }
  if (!response.ok) {
    return {
      language: prompt.language,
      latency_ms: latencyMs,
      http_status: response.status,
      request_id: response.headers.get('x-request-id') || response.headers.get('request-id'),
      retry_after: response.headers.get('retry-after'),
      pass: false,
      reason: 'http_error',
      provider_error: body?.error && {
        code: body.error.code ?? null,
        type: body.error.type ?? null,
        message: body.error.message ?? null,
      },
    };
  }

  const choice = body?.choices?.[0];
  const content = choice?.message?.content;
  let value;
  try {
    value = typeof content === 'string' ? JSON.parse(content) : content;
  } catch {
    value = undefined;
  }
  const promptTokens = tokenCount(body?.usage, 'prompt_tokens', 'input_tokens');
  const completionTokens = tokenCount(body?.usage, 'completion_tokens', 'output_tokens');
  const result = validateResult(value, prompt.language);
  return {
    language: prompt.language,
    latency_ms: latencyMs,
    http_status: response.status,
    finish_reason: choice?.finish_reason ?? null,
    request_id: response.headers.get('x-request-id') || response.headers.get('request-id'),
    prompt_tokens: promptTokens,
    completion_tokens: completionTokens,
    total_tokens: tokenCount(body?.usage, 'total_tokens') ??
      (promptTokens !== null && completionTokens !== null ? promptTokens + completionTokens : null),
    reported_cost_usd: reportedCost(body),
    estimated_cost_usd: estimateCost(promptTokens, completionTokens),
    pass: result.pass,
    ...(result.reason && { reason: result.reason }),
    response: result.pass ? value : undefined,
  };
}

async function main() {
  if (process.env.RUN_OPENCODE_PAID_TEST !== '1' || process.env.OPENCODE_PAID_APPROVAL !== APPROVAL_SENTINEL) {
    console.log('No API request sent. Set RUN_OPENCODE_PAID_TEST=1 and OPENCODE_PAID_APPROVAL=' + APPROVAL_SENTINEL + ' after approval.');
    return;
  }
  if (!apiKey) throw new Error('OPENCODE_API_KEY is required.');
  const url = endpointUrl();
  const results = [];
  for (const prompt of prompts()) results.push(await request(prompt, url));
  const report = {
    endpoint: url.href,
    model,
    paid_request: true,
    price_assumptions_usd_per_million: { input: inputRate, output: outputRate },
    results,
    overall_pass: results.every(({ pass }) => pass),
  };
  console.log(JSON.stringify(report, null, 2));
  if (!report.overall_pass) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
