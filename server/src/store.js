// Tiny JSON-file data store. Keeps dependencies light and works out of the box
// on Windows (no native modules to compile). For production you'd swap this for
// Postgres/SQLite, but the interface below is all the app relies on.

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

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

export function id() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// ---- Users -----------------------------------------------------------------

export function findUserByEmail(email) {
  const db = readDb();
  return db.users.find((u) => u.email.toLowerCase() === email.toLowerCase()) || null;
}

export function findUserById(userId) {
  const db = readDb();
  return db.users.find((u) => u.id === userId) || null;
}

export function createUser(user) {
  const db = readDb();
  db.users.push(user);
  writeDb(db);
  return user;
}

export function updateUser(userId, patch) {
  const db = readDb();
  const i = db.users.findIndex((u) => u.id === userId);
  if (i === -1) return null;
  db.users[i] = { ...db.users[i], ...patch };
  writeDb(db);
  return db.users[i];
}

// ---- Templates / drafts ----------------------------------------------------

export function listTemplates(userId) {
  const db = readDb();
  return db.templates
    .filter((t) => t.userId === userId)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getTemplate(userId, templateId) {
  const db = readDb();
  return db.templates.find((t) => t.id === templateId && t.userId === userId) || null;
}

export function saveTemplate(template) {
  const db = readDb();
  const i = db.templates.findIndex((t) => t.id === template.id);
  if (i === -1) db.templates.push(template);
  else db.templates[i] = template;
  writeDb(db);
  return template;
}

export function deleteTemplate(userId, templateId) {
  const db = readDb();
  const before = db.templates.length;
  db.templates = db.templates.filter(
    (t) => !(t.id === templateId && t.userId === userId)
  );
  writeDb(db);
  return db.templates.length < before;
}

// ---- Logs (outgoing send history) -----------------------------------------

export function addLog(entry) {
  const db = readDb();
  if (!db.logs) db.logs = [];
  db.logs.push(entry);
  // Keep the file from growing without bound — retain the most recent 1000.
  if (db.logs.length > 1000) db.logs = db.logs.slice(-1000);
  writeDb(db);
  return entry;
}

export function listLogs(userId) {
  const db = readDb();
  return (db.logs || [])
    .filter((l) => l.userId === userId)
    .sort((a, b) => b.at - a.at);
}
