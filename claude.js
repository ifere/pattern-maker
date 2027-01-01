// Asks Claude about a picture or a style change, with the person's own API key. The key never leaves this file except to api.anthropic.com.
const MODELS = { sonnet: 'claude-sonnet-5-6', opus: 'claude-opus-5-6' };
const fail = (code, message) => Object.assign(new Error(message), { code });
function pick(text) { const t = text.replace(/```(?:json)?/g, ''), i = t.search(/\{\s*["}]/); if (i < 0) throw fail('bad_answer', 'No answer'); let d = 0, q = false; for (let k = i; k < t.length; k++) { const c = t[k]; if (q) { if (c === '\\') k++; else if (c === '"') q = false; } else if (c === '"') q = true; else if (c === '{') d++; else if (c === '}' && !--d) return JSON.parse(t.slice(i, k + 1)); } throw fail('bad_answer', 'The answer was cut off'); }
async function ask({ key, model, prompt, images = [], web = false }, post = fetch) {
  if (!key) throw fail('no_key', 'No key');
  const content = [...images.map(b => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: Buffer.from(b).toString('base64') } })), { type: 'text', text: String(prompt).slice(0, 60000) }]; const messages = [{ role: 'user', content }], parts = [], sources = [];
  // a search can pause part-way; sending the answer back as it is lets it carry on
  for (let turn = 0; turn < 4; turn++) {
    const j = await send(); parts.push(...(j.content || [])); for (const c of j.content || []) if (c.type === 'web_search_tool_result' && Array.isArray(c.content)) for (const x of c.content) if (x.url) sources.push({ url: x.url, title: x.title || '' });
    if (!web || j.stop_reason !== 'pause_turn') break; messages[1] = { role: 'assistant', content: parts };
  }
  const last = parts.map(c => c.type).lastIndexOf('web_search_tool_result'), value = pick(parts.slice(last + 1).filter(c => c.type === 'text').map(c => c.text).join('')); return web ? { value, sources } : value;
  async function send() { let r;
  try { r = await post('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' }, body: JSON.stringify({ model: MODELS[model] || MODELS.sonnet, max_tokens: 16000, messages, ...(web ? { tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 5 }] } : {}) }), signal: AbortSignal.timeout(240000) }); } catch (e) { throw fail(e.name === 'TimeoutError' ? 'slow' : 'offline', e.message); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const m = String(j.error?.message || r.status); throw fail(web && /web.?search/i.test(m) ? 'web_off' : r.status === 401 || r.status === 403 ? 'bad_key' : /credit|billing/i.test(m) ? 'no_credit' : r.status === 429 ? 'rate_limited' : r.status === 529 || r.status >= 500 ? 'busy' : 'failed', m); }
  return j; }
}
module.exports = { ask, pick, MODELS };
