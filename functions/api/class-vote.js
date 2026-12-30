// Community vote: which class joins in the first update.
const PICKS = ['lunch-lady', 'hoarder'];
const MAX_PER_CONNECTION = 6; // A household or phone network can share one address.

const reply = (status, data, cookie) => {
  const headers = { 'Cache-Control': 'no-store' };
  if (cookie) headers['Set-Cookie'] = cookie;
  return Response.json(data, { status, headers });
};

const voterFrom = request => {
  const found = /(?:^|;\s*)__Host-class-vote=([0-9a-f-]{36})(?:;|$)/.exec(request.headers.get('Cookie') || '');
  return found ? found[1] : null;
};

const setup = db => db.batch([
  db.prepare(`CREATE TABLE IF NOT EXISTS class_votes (
    voter TEXT PRIMARY KEY NOT NULL,
    pick TEXT NOT NULL,
    connection TEXT NOT NULL,
    voted_at TEXT NOT NULL DEFAULT (datetime('now')))`),
  db.prepare('CREATE INDEX IF NOT EXISTS class_votes_connection ON class_votes (connection)'),
  db.prepare('CREATE TABLE IF NOT EXISTS class_vote_salt (id INTEGER PRIMARY KEY CHECK (id = 1), salt TEXT NOT NULL)'),
  db.prepare('INSERT INTO class_vote_salt (id, salt) VALUES (1, ?) ON CONFLICT(id) DO NOTHING').bind(crypto.randomUUID() + crypto.randomUUID()),
]);

// Addresses are never stored, only a salted one-way code.
const connectionCode = async (db, request) => {
  const { salt } = await db.prepare('SELECT salt FROM class_vote_salt WHERE id = 1').first();
  const bytes = new TextEncoder().encode(salt + (request.headers.get('CF-Connecting-IP') || 'unknown'));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('');
};

const tally = async (db, voter) => {
  const { results } = await db.prepare('SELECT pick, COUNT(*) AS n FROM class_votes GROUP BY pick').all();
  const votes = Object.fromEntries(PICKS.map(p => [p, 0]));
  for (const row of results) if (row.pick in votes) votes[row.pick] = row.n;
  const mine = voter && await db.prepare('SELECT pick FROM class_votes WHERE voter = ?').bind(voter).first();
  return { ok: true, votes, pick: mine ? mine.pick : null };
};

export async function onRequestGet({ request, env }) {
  if (!env.DB) return reply(503, { ok: false });
  try {
    await setup(env.DB);
    return reply(200, await tally(env.DB, voterFrom(request)));
  } catch {
    return reply(503, { ok: false });
  }
}

export async function onRequestPost({ request, env }) {
  if (request.headers.get('Origin') !== new URL(request.url).origin) return reply(403, { ok: false });
  if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') return reply(415, { ok: false });
  if (!env.DB) return reply(503, { ok: false });
  if (Number(request.headers.get('Content-Length') || 0) > 200) return reply(413, { ok: false });

  let pick;
  try {
    const raw = await request.text();
    if (raw.length > 200) return reply(413, { ok: false });
    pick = JSON.parse(raw)?.pick;
  } catch {
    return reply(400, { ok: false });
  }
  if (!PICKS.includes(pick)) return reply(400, { ok: false });

  try {
    await setup(env.DB);
    const known = voterFrom(request);
    if (known) {
      const changed = await env.DB.prepare('UPDATE class_votes SET pick = ? WHERE voter = ?').bind(pick, known).run();
      if (changed.meta.changes) return reply(200, await tally(env.DB, known));
    }
    const voter = crypto.randomUUID();
    const connection = await connectionCode(env.DB, request);
    const added = await env.DB.prepare(`INSERT INTO class_votes (voter, pick, connection)
      SELECT ?, ?, ? WHERE (SELECT COUNT(*) FROM class_votes WHERE connection = ?) < ?`)
      .bind(voter, pick, connection, connection, MAX_PER_CONNECTION).run();
    if (!added.meta.changes) return reply(429, { ok: false });
    return reply(200, await tally(env.DB, voter),
      `__Host-class-vote=${voter}; Path=/; Max-Age=31536000; Secure; HttpOnly; SameSite=Lax`);
  } catch {
    return reply(503, { ok: false });
  }
}
