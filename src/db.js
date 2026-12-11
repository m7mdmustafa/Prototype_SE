import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATALOG } from './catalog.js';

const here = dirname(fileURLToPath(import.meta.url));

export const DEFAULT_DB_PATH = resolve(here, '..', 'data', 'nutriquest.db');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS profile (
  id                 INTEGER PRIMARY KEY CHECK (id = 1),
  display_name       TEXT    NOT NULL,
  dietary_pattern    TEXT    NOT NULL,
  allergies          TEXT    NOT NULL DEFAULT '[]',
  dislikes           TEXT    NOT NULL DEFAULT '[]',
  goals              TEXT    NOT NULL DEFAULT '[]',
  daily_meal_goal    INTEGER NOT NULL DEFAULT 3,
  daily_veg_goal     INTEGER NOT NULL DEFAULT 5,
  onboarding_complete INTEGER NOT NULL DEFAULT 0,
  created_at         TEXT    NOT NULL,
  updated_at         TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS food (
  id            TEXT PRIMARY KEY,
  name          TEXT    NOT NULL,
  emoji         TEXT    NOT NULL DEFAULT '🍽️',
  slots         TEXT    NOT NULL,
  category      TEXT    NOT NULL,
  kcal          INTEGER NOT NULL,
  protein_g     REAL    NOT NULL,
  carbs_g       REAL    NOT NULL,
  fat_g         REAL    NOT NULL,
  fibre_g       REAL    NOT NULL,
  veg_portions  INTEGER NOT NULL DEFAULT 0,
  tags          TEXT    NOT NULL DEFAULT '[]',
  allergens     TEXT    NOT NULL DEFAULT '[]',
  prep_minutes  INTEGER NOT NULL DEFAULT 15,
  dietary       TEXT    NOT NULL DEFAULT 'omnivore'
);

CREATE TABLE IF NOT EXISTS log_entry (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_id   INTEGER NOT NULL DEFAULT 1 REFERENCES profile(id) ON DELETE CASCADE,
  log_date     TEXT    NOT NULL,
  slot         TEXT    NOT NULL,
  food_id      TEXT             REFERENCES food(id),
  name         TEXT    NOT NULL,
  portion      TEXT    NOT NULL DEFAULT 'medium',
  kcal         INTEGER NOT NULL DEFAULT 0,
  protein_g    REAL    NOT NULL DEFAULT 0,
  carbs_g      REAL    NOT NULL DEFAULT 0,
  fat_g        REAL    NOT NULL DEFAULT 0,
  fibre_g      REAL    NOT NULL DEFAULT 0,
  veg_portions INTEGER NOT NULL DEFAULT 0,
  source       TEXT    NOT NULL DEFAULT 'catalog',
  created_at   TEXT    NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_log_date ON log_entry (log_date);
CREATE INDEX IF NOT EXISTS idx_log_food ON log_entry (food_id);

CREATE TABLE IF NOT EXISTS suggestion_dismissal (
  log_date   TEXT NOT NULL,
  slot       TEXT NOT NULL,
  food_id    TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (log_date, slot, food_id)
);

CREATE TABLE IF NOT EXISTS quest (
  code          TEXT    NOT NULL,
  period        TEXT    NOT NULL,
  period_start  TEXT    NOT NULL,
  title         TEXT    NOT NULL,
  description   TEXT    NOT NULL,
  metric        TEXT    NOT NULL,
  unit          TEXT    NOT NULL,
  target        INTEGER NOT NULL,
  xp_reward     INTEGER NOT NULL,
  claimed_at    TEXT,
  PRIMARY KEY (code, period_start)
);

CREATE TABLE IF NOT EXISTS badge (
  code        TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  description TEXT NOT NULL,
  icon        TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS badge_award (
  code       TEXT PRIMARY KEY REFERENCES badge(code),
  earned_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS xp_event (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  code       TEXT NOT NULL UNIQUE,
  amount     INTEGER NOT NULL,
  reason     TEXT NOT NULL,
  created_at TEXT NOT NULL
);
`;

export function openDb(path = DEFAULT_DB_PATH) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA foreign_keys = ON');
  db.exec(SCHEMA);
  seedCatalog(db);
  seedBadges(db);
  return db;
}

export function seedCatalog(db) {
  const insert = db.prepare(`
    INSERT INTO food (id, name, emoji, slots, category, kcal, protein_g, carbs_g, fat_g,
                      fibre_g, veg_portions, tags, allergens, prep_minutes, dietary)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name, emoji = excluded.emoji, slots = excluded.slots,
      category = excluded.category, kcal = excluded.kcal, protein_g = excluded.protein_g,
      carbs_g = excluded.carbs_g, fat_g = excluded.fat_g, fibre_g = excluded.fibre_g,
      veg_portions = excluded.veg_portions, tags = excluded.tags,
      allergens = excluded.allergens, prep_minutes = excluded.prep_minutes,
      dietary = excluded.dietary
  `);
  for (const f of CATALOG) {
    insert.run(f.id, f.name, f.emoji, JSON.stringify(f.slots), f.category, f.kcal,
      f.protein, f.carbs, f.fat, f.fibre, f.veg, JSON.stringify(f.tags),
      JSON.stringify(f.allergens), f.prep, f.dietary);
  }
}

export function seedBadges(db) {
  const rows = [
    ['first-quest', 'First Quest Cleared', 'Log your very first meal.', '🏁'],
    ['veg-voyager', 'Veg Voyager', 'Complete the weekly 5-portion veg quest.', '🥦'],
    ['three-in-a-row', 'Three in a Row', 'Keep a 3-day meal logging streak.', '🔥'],
    ['explorer', 'Flavour Explorer', 'Log 5 different meals.', '🧭'],
    ['level-4', 'Forager', 'Reach Level 4.', '🌿'],
    ['planner-picker', 'Planner Picker', 'Cook a meal the planner suggested.', '✨']
  ];
  const upsert = db.prepare(`
    INSERT INTO badge (code, name, description, icon) VALUES (?, ?, ?, ?)
    ON CONFLICT(code) DO UPDATE SET name = excluded.name,
      description = excluded.description, icon = excluded.icon
  `);
  for (const row of rows) upsert.run(...row);
}

export function createProfileRow(db, values = {}) {
  const now = new Date().toISOString();
  const name = values.displayName ?? 'Demo Student';
  const existing = db.prepare('SELECT id FROM profile WHERE id = 1').get();
  if (existing) return;
  db.prepare(`
    INSERT INTO profile (id, display_name, dietary_pattern, allergies, dislikes, goals,
      daily_meal_goal, daily_veg_goal, onboarding_complete, created_at, updated_at)
    VALUES (1, ?, ?, '[]', '[]', '["more-veg"]', 3, 5, 0, ?, ?)
  `).run(name, 'omnivore', now, now);
}

/** Clears logged activity and rewards but keeps the profile preferences. */
export function resetDemoData(db) {
  db.exec(`
    DELETE FROM log_entry;
    DELETE FROM suggestion_dismissal;
    DELETE FROM quest;
    DELETE FROM badge_award;
    DELETE FROM xp_event;
  `);
  createProfileRow(db, {});
}
