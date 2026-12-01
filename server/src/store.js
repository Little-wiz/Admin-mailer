// Data store with two interchangeable backends, chosen at runtime:
//   - DATABASE_URL set   → PostgreSQL (durable; survives restarts/redeploys).
//                          Use this in production (e.g. a free Neon/Supabase DB)
//                          so data isn't lost when the host's disk is ephemeral.
//   - DATABASE_URL unset → a local JSON file (server/data/db.json). Zero setup,
//                          great for local development.
//
// All exported data functions are async so the two backends share one interface.
// This is the ONLY file that touches storage.

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const USE_PG = Boolean(process.env.DATABASE_URL);

export function id() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/* ------------------------------------------------------------------ *
 * PostgreSQL backend                                                  *
 * ------------------------------------------------------------------ */

let pool = null;
async function getPool() {
  if (!pool) {
    const pg = (await import('pg')).default; // lazy — pg isn't loaded in JSON mode
    const local = /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL || '');
    pool = new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      // Managed Postgres (Neon/Supabase/Render) requires SSL; local usually doesn't.
      ssl: local ? false : { rejectUnauthorized: false },
      // Serverless Postgres (Neon) closes idle connections; keep the pool small,
      // retire idle clients before the server does, and keep sockets alive.
      max: 5,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000,
      keepAlive: true,
    });
    // CRITICAL: without an 'error' listener, an idle-client error (e.g. Neon
    // dropping a connection) is thrown and crashes the whole process.
    pool.on('error', (err) => console.error('[pg pool error]', err.message));
  }
  return pool;
}
async function q(text, params) {
  const p = await getPool();
  return p.query(text, params);
}

/* ------------------------------------------------------------------ *
 * JSON-file backend                                                   *
 * ------------------------------------------------------------------ */

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, '..', 'data');
const DB_PATH = join(DATA_DIR, 'db.json');
const EMPTY = { users: [], templates: [], logs: [] };

function ensureFile() {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  if (!existsSync(DB_PATH)) writeFileSync(DB_PATH, JSON.stringify(EMPTY, null, 2));
}
function readDb() {
  ensureFile();
  try {
    return JSON.parse(readFileSync(DB_PATH, 'utf8'));
  } catch {
    return structuredClone(EMPTY);
  }
}
function writeDb(db) {
  ensureFile();
  writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}

/* ------------------------------------------------------------------ *
 * Schema init (call once at startup)                                  *
 * ------------------------------------------------------------------ */

export async function initStore() {
  if (!USE_PG) {
    ensureFile();
    return 'json';
  }
  await q(`CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, email TEXT, doc JSONB NOT NULL)`);
  await q(`CREATE INDEX IF NOT EXISTS users_email_idx ON users (LOWER(email))`);
  await q(`CREATE TABLE IF NOT EXISTS templates (
    id TEXT PRIMARY KEY, user_id TEXT, updated_at BIGINT, doc JSONB NOT NULL)`);
  await q(`CREATE INDEX IF NOT EXISTS templates_user_idx ON templates (user_id)`);
  await q(`CREATE TABLE IF NOT EXISTS logs (
    id TEXT PRIMARY KEY, user_id TEXT, at BIGINT, doc JSONB NOT NULL)`);
  await q(`CREATE INDEX IF NOT EXISTS logs_user_idx ON logs (user_id)`);
  return 'postgres';
}

/* ------------------------------------------------------------------ *
 * Users                                                               *
 * ------------------------------------------------------------------ */

export async function findUserByEmail(email) {
  if (USE_PG) {
    const r = await q('SELECT doc FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1', [email]);
    return r.rows[0]?.doc || null;
  }
  const db = readDb();
  return db.users.find((u) => u.email.toLowerCase() === email.toLowerCase()) || null;
}

export async function findUserById(userId) {
  if (USE_PG) {
    const r = await q('SELECT doc FROM users WHERE id = $1', [userId]);
    return r.rows[0]?.doc || null;
  }
  const db = readDb();
  return db.users.find((u) => u.id === userId) || null;
}

export async function createUser(user) {
  if (USE_PG) {
    await q('INSERT INTO users (id, email, doc) VALUES ($1, $2, $3::jsonb)', [
      user.id,
      user.email,
      JSON.stringify(user),
    ]);
    return user;
  }
  const db = readDb();
  db.users.push(user);
  writeDb(db);
  return user;
}

export async function updateUser(userId, patch) {
  if (USE_PG) {
    // Shallow top-level merge, matching the JSON backend. Routes send complete
    // nested objects (gmail/smtp/resend/imap), so replacing them wholesale is right.
    const r = await q(
      'UPDATE users SET doc = doc || $2::jsonb WHERE id = $1 RETURNING doc',
      [userId, JSON.stringify(patch)]
    );
    return r.rows[0]?.doc || null;
  }
  const db = readDb();
  const i = db.users.findIndex((u) => u.id === userId);
  if (i === -1) return null;
  db.users[i] = { ...db.users[i], ...patch };
  writeDb(db);
  return db.users[i];
}

/* ------------------------------------------------------------------ *
 * Templates / drafts                                                  *
 * ------------------------------------------------------------------ */

export async function listTemplates(userId) {
  if (USE_PG) {
    const r = await q(
      'SELECT doc FROM templates WHERE user_id = $1 ORDER BY updated_at DESC',
      [userId]
    );
    return r.rows.map((row) => row.doc);
  }
  const db = readDb();
  return db.templates.filter((t) => t.userId === userId).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getTemplate(userId, templateId) {
  if (USE_PG) {
    const r = await q('SELECT doc FROM templates WHERE id = $1 AND user_id = $2', [
      templateId,
      userId,
    ]);
    return r.rows[0]?.doc || null;
  }
  const db = readDb();
  return db.templates.find((t) => t.id === templateId && t.userId === userId) || null;
}

export async function saveTemplate(template) {
  if (USE_PG) {
    await q(
      `INSERT INTO templates (id, user_id, updated_at, doc)
       VALUES ($1, $2, $3, $4::jsonb)
       ON CONFLICT (id) DO UPDATE SET user_id = EXCLUDED.user_id,
         updated_at = EXCLUDED.updated_at, doc = EXCLUDED.doc`,
      [template.id, template.userId, template.updatedAt || Date.now(), JSON.stringify(template)]
    );
    return template;
  }
  const db = readDb();
  const i = db.templates.findIndex((t) => t.id === template.id);
  if (i === -1) db.templates.push(template);
  else db.templates[i] = template;
  writeDb(db);
  return template;
}

export async function deleteTemplate(userId, templateId) {
  if (USE_PG) {
    const r = await q('DELETE FROM templates WHERE id = $1 AND user_id = $2', [templateId, userId]);
    return r.rowCount > 0;
  }
  const db = readDb();
  const before = db.templates.length;
  db.templates = db.templates.filter((t) => !(t.id === templateId && t.userId === userId));
  writeDb(db);
  return db.templates.length < before;
}

/* ------------------------------------------------------------------ *
 * Logs (outgoing send history)                                        *
 * ------------------------------------------------------------------ */

export async function addLog(entry) {
  if (USE_PG) {
    await q('INSERT INTO logs (id, user_id, at, doc) VALUES ($1, $2, $3, $4::jsonb)', [
      entry.id,
      entry.userId,
      entry.at || Date.now(),
      JSON.stringify(entry),
    ]);
    // Keep at most the newest 1000 rows per user.
    await q(
      `DELETE FROM logs WHERE user_id = $1 AND id NOT IN (
         SELECT id FROM logs WHERE user_id = $1 ORDER BY at DESC LIMIT 1000)`,
      [entry.userId]
    );
    return entry;
  }
  const db = readDb();
  if (!db.logs) db.logs = [];
  db.logs.push(entry);
  if (db.logs.length > 1000) db.logs = db.logs.slice(-1000);
  writeDb(db);
  return entry;
}

export async function listLogs(userId) {
  if (USE_PG) {
    const r = await q('SELECT doc FROM logs WHERE user_id = $1 ORDER BY at DESC', [userId]);
    return r.rows.map((row) => row.doc);
  }
  const db = readDb();
  return (db.logs || []).filter((l) => l.userId === userId).sort((a, b) => b.at - a.at);
}
