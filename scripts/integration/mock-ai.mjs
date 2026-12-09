import assert from 'node:assert/strict';

const relay = 'https://relay.example.test/v1/chat/completions';
const groq = 'https://api.groq.com/openai/v1/chat/completions';

globalThis.fetch = async (url, options) => {
  assert.ok([relay, groq].includes(url.href), 'Unexpected external request in browser tests');
  const { messages, model } = JSON.parse(options.body);
  const { language, message } = JSON.parse(messages.at(-1).content);
  if (url.href === relay) {
    assert.equal(model, 'deepseek-v4.1-flash');
    if (message.includes('[fallback]')) return Response.json({}, { status: 503 });
  } else {
    assert.ok(message.includes('[fallback]'));
  }
  const reply = url.href === groq ? '可以先用公开数据完成一份小报告。'
    : language === 'Simplified Chinese' ? '先做一个小型数据分析项目。' : 'Start with a small data analysis project.';
  return Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ reply }) } }],
    usage: { prompt_tokens: 45, completion_tokens: 18 } });
};
