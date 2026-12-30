// Asks Claude about a picture or a style change, with the person's own API key. The key never leaves this file except to api.anthropic.com.
const MODELS = { sonnet: 'claude-sonnet-5-6', opus: 'claude-opus-5-6' };
const fail = (code, message) => Object.assign(new Error(message), { code });
function pick(text) { const t = text.replace(/```(?:json)?/g, ''), i = t.indexOf('{'); if (i < 0) throw fail('bad_answer', 'No answer'); let d = 0, q = false; for (let k = i; k < t.length; k++) { const c = t[k]; if (q) { if (c === '\\') k++; else if (c === '"') q = false; } else if (c === '"') q = true; else if (c === '{') d++; else if (c === '}' && !--d) return JSON.parse(t.slice(i, k + 1)); } throw fail('bad_answer', 'The answer was cut off'); }
async function ask({ key, model, prompt, images = [] }, post = fetch) {
  if (!key) throw fail('no_key', 'No key');
  const content = [...images.map(b => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: Buffer.from(b).toString('base64') } })), { type: 'text', text: String(prompt).slice(0, 60000) }]; let r;
  try { r = await post('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' }, body: JSON.stringify({ model: MODELS[model] || MODELS.sonnet, max_tokens: 16000, messages: [{ role: 'user', content }] }), signal: AbortSignal.timeout(240000) }); } catch (e) { throw fail(e.name === 'TimeoutError' ? 'slow' : 'offline', e.message); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const m = String(j.error?.message || r.status); throw fail(r.status === 401 || r.status === 403 ? 'bad_key' : /credit|billing/i.test(m) ? 'no_credit' : r.status === 429 ? 'rate_limited' : r.status === 529 || r.status >= 500 ? 'busy' : 'failed', m); }
  return pick((j.content || []).filter(c => c.type === 'text').map(c => c.text).join(''));
}
module.exports = { ask, pick, MODELS };
