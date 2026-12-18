/* Around the World: sync Worker for Cloudflare.
 *
 * Keeps one copy of the planner online so every device sees the same tasks,
 * schedule, day plans, reflections and goals. Paste this whole file into a
 * Cloudflare Worker (Workers & Pages > your Worker > Edit code), then give the
 * Worker two settings:
 *   - a KV namespace binding named PLANNER  (Settings > Bindings > KV namespace)
 *   - a secret named SYNC_KEY holding your sync passphrase (Settings > Variables and Secrets, type Secret)
 * Optional: a plain variable ALLOW_ORIGIN set to the planner's address
 * (for example https://jmurgel.github.io) so only that site can use it.
 *
 *   GET  /data   -> { data, updatedAt } or null
 *   PUT  /data   body: the planner's saved data as JSON
 * Both need the header  Authorization: Bearer <passphrase>.
 */
const KEY = 'progress';
const MAX_BYTES = 5 * 1024 * 1024;

export default {
  async fetch(request, env) {
    const cors = {
      'Access-Control-Allow-Origin': env.ALLOW_ORIGIN || '*',
      'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    };
    const reply = (body, status) => new Response(JSON.stringify(body), { status: status || 200, headers: Object.assign({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, cors) });

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const url = new URL(request.url);
    if (url.pathname === '/') return reply({ ok: true, service: 'Around the World sync' });
    if (url.pathname !== '/data') return reply({ error: 'Not found' }, 404);
    if (!env.PLANNER || !env.SYNC_KEY) return reply({ error: 'The Worker is not set up yet: add the PLANNER KV binding and the SYNC_KEY secret.' }, 500);

    const given = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    if (!given || !(await samePass(given, env.SYNC_KEY))) return reply({ error: 'That passphrase doesn\u2019t match.' }, 401);

    if (request.method === 'GET') {
      const saved = await env.PLANNER.get(KEY);
      return new Response(saved || 'null', { headers: Object.assign({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, cors) });
    }
    if (request.method === 'PUT') {
      const text = await request.text();
      if (text.length > MAX_BYTES) return reply({ error: 'That is too much data to save.' }, 413);
      let data;
      try { data = JSON.parse(text); } catch (e) { return reply({ error: 'That isn\u2019t valid planner data.' }, 400); }
      if (!data || typeof data !== 'object' || Array.isArray(data)) return reply({ error: 'That isn\u2019t valid planner data.' }, 400);
      const updatedAt = Date.now();
      await env.PLANNER.put(KEY, JSON.stringify({ data, updatedAt }));
      return reply({ ok: true, updatedAt });
    }
    return reply({ error: 'Method not allowed' }, 405);
  },
};

// Compare passphrases without leaking how much of them matched.
async function samePass(a, b) {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([crypto.subtle.digest('SHA-256', enc.encode(a)), crypto.subtle.digest('SHA-256', enc.encode(String(b)))]);
  const x = new Uint8Array(ha), y = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}
