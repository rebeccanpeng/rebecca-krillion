import { SEED_PACK } from './pack.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });

const enc = new TextEncoder();

function fail(message, status = 400) {
  const error = new Error(message);
  error.expose = true;
  error.status = status;
  throw error;
}

const DEFAULT_CATEGORIES = [
  { id: 'plankton', name: 'Plankton', points: 10, color: '#afbdcb' },
  { id: 'too-clever', name: 'Too Clever', points: 15, color: '#ffb16b' },
  { id: 'schooler', name: 'Schooler', points: 30, color: '#79cfdf' },
  { id: 'rare', name: 'Rare', points: 60, color: '#6af0bb' },
  { id: 'deep-cut', name: 'Deep Cut', points: 85, color: '#c49aff' },
  { id: 'krillion', name: 'One in a Krillion', points: 100, color: '#ff5896' }
];

function normalize(s) {
  return String(s).normalize('NFKC').toLowerCase().trim().replace(/\s+/g, ' ');
}

function migrate(input) {
  const p = JSON.parse(JSON.stringify(input));
  if (!p || p.format !== 'deep-dive' || ![1, 2].includes(p.version)) {
    fail('This is not a supported Deep Dive pack.');
  }
  if (p.version === 1) {
    p.categories = JSON.parse(JSON.stringify(DEFAULT_CATEGORIES));
    if (!Array.isArray(p.questions)) fail('Questions must be a list.');
    for (const q of p.questions) {
      if (!Array.isArray(q.answers)) fail('Answers must be a list.');
      for (const a of q.answers) {
        if (!Number.isInteger(a.points) || a.points < 0 || a.points > 100) fail('Invalid points in the older pack.');
        let cat = p.categories.find((c) => c.points === a.points);
        if (!cat) {
          cat = { id: 'legacy-' + a.points, name: a.points + ' points', points: a.points, color: '#9bacc5' };
          p.categories.push(cat);
        }
        a.category = cat.id;
        delete a.points;
      }
    }
    p.version = 2;
  }
  return p;
}

// Mirrors the validation in the game's workshop. Returns a clean v2 pack.
function cleanPack(input) {
  const p = migrate(input);
  if (typeof p.title !== 'string' || !p.title.trim() || p.title.length > 120) fail('Add a title (up to 120 characters).');
  if (typeof p.description !== 'string' || p.description.length > 2000) fail('Keep the description under 2,000 characters.');
  if (!Number.isInteger(p.seconds) || p.seconds < 5 || p.seconds > 180) fail('Set a whole-number time limit from 5 to 180 seconds.');
  if (!Array.isArray(p.categories) || p.categories.length < 1 || p.categories.length > 50) fail('Include 1–50 scoring categories.');
  const ids = new Set();
  const names = new Set();
  const categories = p.categories.map((c) => {
    if (typeof c.id !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(c.id) || ids.has(c.id)) fail('Category IDs must be unique.');
    if (typeof c.name !== 'string' || !c.name.trim() || c.name.length > 60 || names.has(normalize(c.name))) {
      fail('Give each category a unique name, up to 60 characters.');
    }
    if (!Number.isInteger(c.points) || c.points < 0 || c.points > 10000) fail('Category points must be whole numbers from 0 to 10,000.');
    ids.add(c.id);
    names.add(normalize(c.name));
    return { id: c.id, name: c.name.trim(), points: c.points, color: /^#[0-9a-f]{6}$/i.test(c.color) ? c.color : '#8dc8e5' };
  });
  if (!Array.isArray(p.questions) || p.questions.length < 1 || p.questions.length > 100) fail('Include 1–100 questions.');
  const questions = p.questions.map((q, i) => {
    if (typeof q.prompt !== 'string' || !q.prompt.trim() || q.prompt.length > 500) fail(`Question ${i + 1}: add a prompt under 500 characters.`);
    if (!Array.isArray(q.answers) || q.answers.length < 1 || q.answers.length > 1000) fail(`Question ${i + 1}: include 1–1,000 answers.`);
    const seen = new Set();
    const answers = q.answers.map((a) => {
      if (typeof a.text !== 'string' || !a.text.trim() || a.text.length > 150) fail(`Question ${i + 1}: each answer needs a name under 150 characters.`);
      if (!ids.has(a.category)) fail(`Question ${i + 1}: choose a category for every answer.`);
      if (!Array.isArray(a.aliases) || a.aliases.length > 30 || a.aliases.some((s) => typeof s !== 'string' || !s.trim() || s.length > 150)) {
        fail(`Question ${i + 1}: invalid alternate spellings.`);
      }
      for (const s of new Set([a.text, ...a.aliases].map(normalize))) {
        if (seen.has(s)) fail(`Question ${i + 1}: “${s}” belongs to more than one answer.`);
        seen.add(s);
      }
      return { text: a.text.trim(), category: a.category, aliases: a.aliases.map((s) => s.trim()) };
    });
    return { prompt: q.prompt.trim(), answers };
  });
  return { format: 'deep-dive', version: 2, title: p.title.trim(), description: p.description, seconds: p.seconds, categories, questions };
}

async function readJson(request) {
  const text = await request.text();
  if (text.length > 400000) fail('Request is too large.', 413);
  try {
    const value = JSON.parse(text || '{}');
    if (!value || typeof value !== 'object') fail('Invalid request body.');
    return value;
  } catch (error) {
    if (error.expose) throw error;
    fail('Invalid JSON body.');
  }
}

// ---------------------------------------------------------------------------
// Database
// ---------------------------------------------------------------------------

const readyCache = new WeakMap();

function ready(env) {
  const db = env.DB;
  if (!db) return Promise.reject(new Error('No database is connected.'));
  if (!readyCache.has(db)) {
    const promise = initDb(env).catch((error) => {
      readyCache.delete(db);
      throw error;
    });
    readyCache.set(db, promise);
  }
  return readyCache.get(db);
}

async function initDb(env) {
  const db = env.DB;
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS categories (id TEXT PRIMARY KEY, name TEXT NOT NULL, points INTEGER NOT NULL, color TEXT NOT NULL, position INTEGER NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS questions (id INTEGER PRIMARY KEY, prompt TEXT NOT NULL, position INTEGER NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS answers (id INTEGER PRIMARY KEY AUTOINCREMENT, question_id INTEGER NOT NULL, text TEXT NOT NULL, category_id TEXT NOT NULL, aliases TEXT NOT NULL, position INTEGER NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS runs (id INTEGER PRIMARY KEY AUTOINCREMENT, player_name TEXT NOT NULL, score INTEGER NOT NULL, max_score INTEGER NOT NULL, correct_count INTEGER NOT NULL, question_count INTEGER NOT NULL, created_at TEXT NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS run_answers (id INTEGER PRIMARY KEY AUTOINCREMENT, run_id INTEGER NOT NULL, position INTEGER NOT NULL, prompt TEXT NOT NULL, raw_answer TEXT, matched_answer TEXT, category_id TEXT, category_name TEXT, points INTEGER NOT NULL, corrected INTEGER NOT NULL DEFAULT 0, attempts INTEGER NOT NULL DEFAULT 0)'),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_answers_question ON answers (question_id, position)'),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_run_answers_run ON run_answers (run_id, position)'),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_runs_score ON runs (score DESC)')
  ]);
  const seeded = await db.prepare("SELECT value FROM meta WHERE key = 'seeded'").first();
  if (!seeded) {
    const statements = packStatements(db, cleanPack(SEED_PACK));
    statements.push(db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('seeded', '1')"));
    await db.batch(statements);
  }
}

function packStatements(db, pack) {
  const statements = [
    db.prepare('DELETE FROM answers'),
    db.prepare('DELETE FROM questions'),
    db.prepare('DELETE FROM categories')
  ];
  pack.categories.forEach((c, i) => {
    statements.push(
      db.prepare('INSERT INTO categories (id, name, points, color, position) VALUES (?, ?, ?, ?, ?)').bind(c.id, c.name, c.points, c.color, i)
    );
  });
  pack.questions.forEach((q, qi) => {
    const questionId = qi + 1;
    statements.push(db.prepare('INSERT INTO questions (id, prompt, position) VALUES (?, ?, ?)').bind(questionId, q.prompt, qi));
    q.answers.forEach((a, ai) => {
      statements.push(
        db
          .prepare('INSERT INTO answers (question_id, text, category_id, aliases, position) VALUES (?, ?, ?, ?, ?)')
          .bind(questionId, a.text, a.category, JSON.stringify(a.aliases), ai)
      );
    });
  });
  statements.push(db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('title', ?)").bind(pack.title));
  statements.push(db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('description', ?)").bind(pack.description));
  statements.push(db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('seconds', ?)").bind(String(pack.seconds)));
  return statements;
}

async function loadPack(env) {
  const db = env.DB;
  const [categories, questions, answers, metaRows] = await db.batch([
    db.prepare('SELECT id, name, points, color FROM categories ORDER BY position'),
    db.prepare('SELECT id, prompt FROM questions ORDER BY position'),
    db.prepare('SELECT question_id, text, category_id, aliases FROM answers ORDER BY question_id, position'),
    db.prepare("SELECT key, value FROM meta WHERE key IN ('title', 'description', 'seconds')")
  ]);
  const meta = Object.fromEntries(metaRows.results.map((r) => [r.key, r.value]));
  const answersByQuestion = new Map();
  for (const a of answers.results) {
    if (!answersByQuestion.has(a.question_id)) answersByQuestion.set(a.question_id, []);
    let aliases = [];
    try {
      aliases = JSON.parse(a.aliases);
    } catch {
      aliases = [];
    }
    answersByQuestion.get(a.question_id).push({ text: a.text, category: a.category_id, aliases: Array.isArray(aliases) ? aliases : [] });
  }
  return {
    format: 'deep-dive',
    version: 2,
    title: meta.title || '',
    description: meta.description || '',
    seconds: Number(meta.seconds) || 24,
    categories: categories.results.map((c) => ({ id: c.id, name: c.name, points: c.points, color: c.color })),
    questions: questions.results.map((q) => ({ prompt: q.prompt, answers: answersByQuestion.get(q.id) || [] }))
  };
}

function percentageOf(score, maxScore) {
  return maxScore > 0 ? Math.round((score / maxScore) * 1000) / 10 : 0;
}

async function listRuns(env) {
  const db = env.DB;
  const [runs, answers] = await db.batch([
    db.prepare('SELECT * FROM runs ORDER BY created_at DESC, id DESC LIMIT 200'),
    db.prepare(
      'SELECT * FROM run_answers WHERE run_id IN (SELECT id FROM (SELECT id FROM runs ORDER BY created_at DESC, id DESC LIMIT 200)) ORDER BY run_id DESC, position ASC'
    )
  ]);
  const byRun = new Map();
  for (const a of answers.results) {
    if (!byRun.has(a.run_id)) byRun.set(a.run_id, []);
    byRun.get(a.run_id).push({
      position: a.position,
      prompt: a.prompt,
      raw: a.raw_answer || '',
      matchedAnswer: a.matched_answer || null,
      categoryName: a.category_name || null,
      points: a.points,
      corrected: !!a.corrected,
      attempts: a.attempts
    });
  }
  return runs.results.map((r) => ({
    id: r.id,
    name: r.player_name,
    score: r.score,
    depth: r.score * 10,
    maxScore: r.max_score,
    percentage: percentageOf(r.score, r.max_score),
    correctCount: r.correct_count,
    questionCount: r.question_count,
    createdAt: r.created_at,
    answers: byRun.get(r.id) || []
  }));
}

// ---------------------------------------------------------------------------
// Password and session helpers
// ---------------------------------------------------------------------------

function hex(buffer) {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function unhex(value) {
  const out = new Uint8Array(value.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(value.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function b64url(buffer) {
  let s = '';
  for (const b of new Uint8Array(buffer)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function hashPassword(password, salt) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, key, 256);
  return hex(bits);
}

function safeEqual(a, b) {
  const x = enc.encode(String(a));
  const y = enc.encode(String(b));
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

async function sign(data, secret) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
}

async function getSessionSecret(env) {
  const row = await env.DB.prepare("SELECT value FROM meta WHERE key = 'session_secret'").first();
  return row ? row.value : null;
}

async function makeToken(env) {
  const secret = await getSessionSecret(env);
  if (!secret) fail('Admin account is not ready.', 400);
  const expires = String(Date.now() + 7 * 24 * 60 * 60 * 1000);
  return expires + '.' + (await sign('admin:' + expires, secret));
}

async function isAdmin(request, env) {
  const header = request.headers.get('authorization') || '';
  if (!header.startsWith('Bearer ')) return false;
  const token = header.slice(7);
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [expires, signature] = parts;
  if (!/^\d+$/.test(expires) || Number(expires) < Date.now()) return false;
  const secret = await getSessionSecret(env);
  if (!secret) return false;
  return safeEqual(signature, await sign('admin:' + expires, secret));
}

// ---------------------------------------------------------------------------
// API handlers
// ---------------------------------------------------------------------------

async function handleSetup(request, env) {
  const body = await readJson(request);
  const password = typeof body.password === 'string' ? body.password : '';
  if (password.length < 6 || password.length > 200) fail('Use a password from 6 to 200 characters.');
  const existing = await env.DB.prepare("SELECT value FROM meta WHERE key = 'admin_pw_hash'").first();
  if (existing) fail('The admin password is already set. Log in instead.', 409);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await hashPassword(password, salt);
  const secret = hex(crypto.getRandomValues(new Uint8Array(32)));
  await env.DB.batch([
    env.DB.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('admin_pw_hash', ?)").bind(hash),
    env.DB.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('admin_pw_salt', ?)").bind(hex(salt)),
    env.DB.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('session_secret', ?)").bind(secret)
  ]);
  return json({ token: await makeToken(env) });
}

async function handleLogin(request, env) {
  const body = await readJson(request);
  const password = typeof body.password === 'string' ? body.password : '';
  const rows = await env.DB.prepare("SELECT key, value FROM meta WHERE key IN ('admin_pw_hash', 'admin_pw_salt')").all();
  const meta = Object.fromEntries(rows.results.map((r) => [r.key, r.value]));
  if (!meta.admin_pw_hash || !meta.admin_pw_salt) fail('The admin password is not set up yet.', 400);
  const hash = await hashPassword(password, unhex(meta.admin_pw_salt));
  if (!safeEqual(hash, meta.admin_pw_hash)) fail('Wrong password.', 401);
  if (!(await getSessionSecret(env))) {
    const secret = hex(crypto.getRandomValues(new Uint8Array(32)));
    await env.DB.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('session_secret', ?)").bind(secret).run();
  }
  return json({ token: await makeToken(env) });
}

async function handleSavePack(request, env) {
  const body = await readJson(request);
  let pack;
  try {
    pack = cleanPack(body.pack || body);
  } catch (error) {
    if (error.expose) return json({ error: error.message }, 400);
    throw error;
  }
  await env.DB.batch(packStatements(env.DB, pack));
  return json(pack);
}

async function handleSaveRun(request, env) {
  const body = await readJson(request);
  const name =
    typeof body.name === 'string'
      ? body.name.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 40)
      : '';
  if (!name) fail('Enter your name before playing.');
  if (!Array.isArray(body.answers)) fail('Answers must be a list.');
  if (body.answers.length > 200) fail('Too many answers.');

  const pack = await loadPack(env);
  const categories = new Map(pack.categories.map((c) => [c.id, c]));
  const results = [];
  let score = 0;
  let maxScore = 0;
  let correctCount = 0;

  pack.questions.forEach((q, i) => {
    const best = q.answers.reduce((m, a) => Math.max(m, categories.get(a.category)?.points || 0), 0);
    maxScore += best;
    const given = body.answers[i] && typeof body.answers[i] === 'object' ? body.answers[i] : {};
    const raw = typeof given.raw === 'string' ? given.raw.slice(0, 150) : '';
    const matched = typeof given.answer === 'string' ? q.answers.find((a) => a.text === given.answer) : null;
    const category = matched ? categories.get(matched.category) : null;
    const points = matched ? category?.points || 0 : 0;
    if (matched) correctCount++;
    score += points;
    results.push({
      position: i,
      prompt: q.prompt,
      raw,
      matchedAnswer: matched ? matched.text : null,
      categoryId: matched ? matched.category : null,
      categoryName: category ? category.name : null,
      points,
      corrected: given.corrected ? 1 : 0,
      attempts: Number.isInteger(given.attempts) && given.attempts >= 0 && given.attempts < 100000 ? given.attempts : 0
    });
  });

  const createdAt = new Date().toISOString();
  const inserted = await env.DB
    .prepare('INSERT INTO runs (player_name, score, max_score, correct_count, question_count, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(name, score, maxScore, correctCount, pack.questions.length, createdAt)
    .run();
  const runId = inserted.meta.last_row_id;
  if (results.length) {
    await env.DB.batch(
      results.map((r) =>
        env.DB
          .prepare(
            'INSERT INTO run_answers (run_id, position, prompt, raw_answer, matched_answer, category_id, category_name, points, corrected, attempts) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
          )
          .bind(runId, r.position, r.prompt, r.raw, r.matchedAnswer, r.categoryId, r.categoryName, r.points, r.corrected, r.attempts)
      )
    );
  }
  return json({ id: runId, name, score, maxScore, percentage: percentageOf(score, maxScore), correctCount, questionCount: pack.questions.length, depth: score * 10, createdAt });
}

async function leaderboard(env) {
  const db = env.DB;
  const [best, count] = await db.batch([
    db.prepare(
      'SELECT id, player_name, score, max_score, correct_count, question_count, created_at, CASE WHEN max_score > 0 THEN score * 100.0 / max_score ELSE 0 END AS percentage FROM (SELECT r.*, ROW_NUMBER() OVER (PARTITION BY r.player_name ORDER BY CASE WHEN r.max_score > 0 THEN r.score * 1.0 / r.max_score ELSE 0 END DESC, r.score DESC, r.created_at ASC, r.id ASC) AS rn FROM runs r) WHERE rn = 1 ORDER BY percentage DESC, score DESC, created_at ASC, id ASC LIMIT 50'
    ),
    db.prepare('SELECT COUNT(DISTINCT player_name) AS n FROM runs')
  ]);
  return {
    players: count.results[0]?.n || 0,
    entries: best.results.map((r, i) => ({
      rank: i + 1,
      id: r.id,
      name: r.player_name,
      score: r.score,
      depth: r.score * 10,
      maxScore: r.max_score,
      percentage: percentageOf(r.score, r.max_score),
      correctCount: r.correct_count,
      questionCount: r.question_count,
      createdAt: r.created_at
    }))
  };
}

async function handleApi(request, env, url) {
  await ready(env);
  const path = url.pathname;
  const method = request.method;

  if (path === '/api/game' && method === 'GET') return json(await loadPack(env));
  if (path === '/api/leaderboard' && method === 'GET') return json(await leaderboard(env));
  if (path === '/api/runs' && method === 'POST') return handleSaveRun(request, env);

  if (path === '/api/admin/status' && method === 'GET') {
    const row = await env.DB.prepare("SELECT value FROM meta WHERE key = 'admin_pw_hash'").first();
    return json({ setup: !row });
  }
  if (path === '/api/admin/setup' && method === 'POST') return handleSetup(request, env);
  if (path === '/api/admin/login' && method === 'POST') return handleLogin(request, env);

  if (path.startsWith('/api/admin/')) {
    if (!(await isAdmin(request, env))) return json({ error: 'Please log in as admin.' }, 401);
    if (path === '/api/admin/game' && method === 'GET') return json(await loadPack(env));
    if (path === '/api/admin/game' && method === 'PUT') return handleSavePack(request, env);
    if (path === '/api/admin/runs' && method === 'GET') return json({ runs: await listRuns(env) });
    const match = path.match(/^\/api\/admin\/runs\/(\d+)$/);
    if (match && method === 'DELETE') {
      const id = Number(match[1]);
      await env.DB.batch([
        env.DB.prepare('DELETE FROM run_answers WHERE run_id = ?').bind(id),
        env.DB.prepare('DELETE FROM runs WHERE id = ?').bind(id)
      ]);
      return json({ ok: true });
    }
  }

  return json({ error: 'Not found.' }, 404);
}

// ---------------------------------------------------------------------------
// Worker entry
// ---------------------------------------------------------------------------

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith('/api/')) return await handleApi(request, env, url);
      if (url.pathname === '/admin' || url.pathname === '/admin/') {
        const adminUrl = new URL(request.url);
        adminUrl.pathname = '/index.html';
        return env.ASSETS.fetch(new Request(adminUrl.toString(), { method: 'GET', headers: request.headers }));
      }
      return env.ASSETS.fetch(request);
    } catch (error) {
      if (error && error.expose) return json({ error: error.message }, error.status || 400);
      console.error('Server error', error);
      return json({ error: 'Server error. Please try again.' }, 500);
    }
  }
};
