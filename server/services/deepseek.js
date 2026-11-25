import OpenAI from 'openai';

export const client = new OpenAI({
  apiKey: process.env.DEEPSEEK_API_KEY,
  baseURL: process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com',
});

export const MODEL = process.env.AI_MODEL || 'deepseek-chat';

export async function chat(messages, { json = false, temperature = 0.4 } = {}) {
  const res = await client.chat.completions.create({
    model: MODEL,
    messages,
    temperature,
    ...(json ? { response_format: { type: 'json_object' } } : {}),
  });
  return res.choices[0]?.message?.content ?? '';
}

export function safeJson(text) {
  try { return JSON.parse(text); } catch {
    const m = text.match(/\{[\s\S]*\}/);
    if (m) try { return JSON.parse(m[0]); } catch {}
    return null;
  }
}
