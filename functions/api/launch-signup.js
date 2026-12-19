const result = (status, data) => Response.json(data, {
  status,
  headers: { 'Cache-Control': 'no-store' },
});

export async function onRequestGet({ env }) {
  if (!env.DB) return result(503, { ready: false });
  try {
    await env.DB.prepare('SELECT 1 FROM launch_subscribers LIMIT 1').first();
    return result(200, { ready: true });
  } catch {
    return result(503, { ready: false });
  }
}

export async function onRequestPost({ request, env }) {
  if (request.headers.get('Origin') !== new URL(request.url).origin) {
    return result(403, { ok: false });
  }
  if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') {
    return result(415, { ok: false });
  }
  if (!env.DB) return result(503, { ok: false });
  if (!request.body) return result(400, { ok: false });

  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let raw = '';
  let size = 0;
  let values;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 2048) {
        await reader.cancel();
        return result(413, { ok: false });
      }
      raw += decoder.decode(value, { stream: true });
    }
    values = JSON.parse(raw + decoder.decode());
  } catch {
    return result(400, { ok: false });
  }

  const email = typeof values?.email === 'string' ? values.email.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)) {
    return result(400, { ok: false });
  }
  if (values.website) return result(400, { ok: false });
  try {
    await env.DB.prepare('INSERT INTO launch_subscribers (email) VALUES (?) ON CONFLICT(email) DO NOTHING')
      .bind(email).run();
    return result(200, { ok: true });
  } catch {
    return result(503, { ok: false });
  }
}
