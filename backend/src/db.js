import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/**
 * Open (or create) the SQLite database, enable foreign keys, and initialize schema.
 * @param {string} dbPath - File path or ':memory:'
 * @returns {DatabaseSync}
 */
export function createDatabase(dbPath) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }

  initSchema(db);
  return db;
}

/**
 * Initialize all relational tables and indexes if they do not exist.
 * @param {DatabaseSync} db
 */
export function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'organizer', 'admin')),
      college TEXT NOT NULL DEFAULT '',
      department TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      rules TEXT NOT NULL DEFAULT '',
      day_number INTEGER NOT NULL CHECK (day_number >= 1),
      date_label TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      venue TEXT NOT NULL,
      is_team_event INTEGER NOT NULL DEFAULT 0 CHECK (is_team_event IN (0, 1)),
      min_team_size INTEGER NOT NULL DEFAULT 1 CHECK (min_team_size >= 1),
      max_team_size INTEGER NOT NULL DEFAULT 1 CHECK (max_team_size >= min_team_size),
      capacity INTEGER NOT NULL CHECK (capacity >= 1),
      fee INTEGER NOT NULL DEFAULT 0 CHECK (fee >= 0),
      prize_pool TEXT NOT NULL DEFAULT '',
      coordinator_name TEXT NOT NULL DEFAULT '',
      coordinator_contact TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed', 'completed', 'draft')),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS registrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      pass_code TEXT NOT NULL UNIQUE,
      team_name TEXT NOT NULL DEFAULT '',
      team_members_json TEXT NOT NULL DEFAULT '[]',
      payment_status TEXT NOT NULL DEFAULT 'confirmed' CHECK (payment_status IN ('confirmed', 'pending', 'waived')),
      checked_in INTEGER NOT NULL DEFAULT 0 CHECK (checked_in IN (0, 1)),
      checked_in_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(event_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT 'info' CHECK (priority IN ('info', 'important', 'urgent')),
      author_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      position INTEGER NOT NULL CHECK (position IN (1, 2, 3)),
      participant_or_team TEXT NOT NULL,
      college TEXT NOT NULL DEFAULT '',
      score TEXT NOT NULL DEFAULT '',
      prize_note TEXT NOT NULL DEFAULT '',
      published_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      UNIQUE(event_id, position)
    );

    CREATE INDEX IF NOT EXISTS idx_events_day ON events(day_number);
    CREATE INDEX IF NOT EXISTS idx_events_category ON events(category);
    CREATE INDEX IF NOT EXISTS idx_registrations_event ON registrations(event_id);
    CREATE INDEX IF NOT EXISTS idx_registrations_user ON registrations(user_id);
    CREATE INDEX IF NOT EXISTS idx_results_event ON results(event_id);
  `);
}
