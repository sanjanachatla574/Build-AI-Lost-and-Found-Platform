import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const dbPath = path.resolve(process.cwd(), process.env.DB_PATH || './data/findit.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export const RECOVERY_STATUSES = [
  'Report Submitted',
  'Searching for Match',
  'Potential Match Found',
  'Verification Pending',
  'Ownership Verified',
  'Ready for Collection',
  'Successfully Recovered',
];

export const ITEM_CATEGORIES = [
  'Electronics',
  'Wallets & Bags',
  'Keys & Access Cards',
  'Jewelry & Watches',
  'Documents & IDs',
  'Eyewear & Accessories',
  'Clothing',
  'Pets & Collars',
  'Sports & Gear',
  'Other',
];

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, originalHash] = stored.split(':');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  const a = Buffer.from(originalHash, 'hex');
  const b = Buffer.from(hash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function initializeDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      phone TEXT DEFAULT '',
      role TEXT NOT NULL DEFAULT 'user',
      user_type TEXT NOT NULL DEFAULT 'both',
      location_city TEXT DEFAULT '',
      bio TEXT DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      reset_token TEXT DEFAULT NULL,
      reset_token_expires TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS lost_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      photo_url TEXT DEFAULT '',
      image_features_json TEXT DEFAULT '{}',
      embedding_json TEXT DEFAULT '[]',
      lost_date TEXT NOT NULL,
      lost_time TEXT DEFAULT '',
      location_name TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      unique_identifiers TEXT NOT NULL DEFAULT '',
      contact_info TEXT NOT NULL DEFAULT '',
      reward_offered TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Report Submitted',
      is_flagged INTEGER NOT NULL DEFAULT 0,
      flag_reason TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS found_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      photo_url TEXT DEFAULT '',
      image_features_json TEXT DEFAULT '{}',
      embedding_json TEXT DEFAULT '[]',
      found_date TEXT NOT NULL,
      found_time TEXT DEFAULT '',
      location_name TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      identifying_details TEXT NOT NULL DEFAULT '',
      contact_info TEXT NOT NULL DEFAULT '',
      custody_note TEXT DEFAULT 'With Finder',
      status TEXT NOT NULL DEFAULT 'Report Submitted',
      is_flagged INTEGER NOT NULL DEFAULT 0,
      flag_reason TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS potential_matches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lost_item_id INTEGER NOT NULL,
      found_item_id INTEGER NOT NULL,
      image_score REAL NOT NULL DEFAULT 0,
      description_score REAL NOT NULL DEFAULT 0,
      category_score REAL NOT NULL DEFAULT 0,
      time_score REAL NOT NULL DEFAULT 0,
      location_score REAL NOT NULL DEFAULT 0,
      distance_km REAL NOT NULL DEFAULT 0,
      overall_confidence REAL NOT NULL DEFAULT 0,
      ai_mode TEXT NOT NULL DEFAULT 'demo_heuristic',
      ai_explanation TEXT DEFAULT '',
      visual_comparison_json TEXT DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'pending_review',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(lost_item_id, found_item_id),
      FOREIGN KEY (lost_item_id) REFERENCES lost_items(id) ON DELETE CASCADE,
      FOREIGN KEY (found_item_id) REFERENCES found_items(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ownership_claims (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      match_id INTEGER NOT NULL,
      lost_item_id INTEGER NOT NULL,
      found_item_id INTEGER NOT NULL,
      claimant_id INTEGER NOT NULL,
      finder_id INTEGER NOT NULL,
      verification_questions_json TEXT NOT NULL DEFAULT '[]',
      claimant_answers_json TEXT NOT NULL DEFAULT '[]',
      claimant_extra_details TEXT DEFAULT '',
      answer_match_score REAL DEFAULT 0,
      finder_confirmation TEXT NOT NULL DEFAULT 'pending',
      finder_notes TEXT DEFAULT '',
      admin_approval TEXT NOT NULL DEFAULT 'not_required',
      admin_notes TEXT DEFAULT '',
      is_suspicious INTEGER NOT NULL DEFAULT 0,
      suspicious_reason TEXT DEFAULT '',
      dispute_status TEXT NOT NULL DEFAULT 'none',
      status TEXT NOT NULL DEFAULT 'awaiting_answers',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (match_id) REFERENCES potential_matches(id) ON DELETE CASCADE,
      FOREIGN KEY (lost_item_id) REFERENCES lost_items(id) ON DELETE CASCADE,
      FOREIGN KEY (found_item_id) REFERENCES found_items(id) ON DELETE CASCADE,
      FOREIGN KEY (claimant_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (finder_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      link TEXT DEFAULT '/notifications',
      email_sent INTEGER NOT NULL DEFAULT 0,
      email_preview TEXT DEFAULT '',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS recovery_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lost_item_id INTEGER NOT NULL,
      found_item_id INTEGER,
      match_id INTEGER,
      claim_id INTEGER,
      current_status TEXT NOT NULL DEFAULT 'Report Submitted',
      status_history_json TEXT NOT NULL DEFAULT '[]',
      collection_method TEXT DEFAULT 'Safe Public Meetup',
      collection_location TEXT DEFAULT '',
      collection_time TEXT DEFAULT '',
      handover_code TEXT DEFAULT '',
      finder_confirmed_handover INTEGER NOT NULL DEFAULT 0,
      owner_confirmed_receipt INTEGER NOT NULL DEFAULT 0,
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (lost_item_id) REFERENCES lost_items(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS agent_activities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entity_type TEXT NOT NULL,
      entity_id INTEGER NOT NULL,
      step_number INTEGER NOT NULL,
      step_name TEXT NOT NULL,
      action_summary TEXT NOT NULL,
      ai_mode TEXT NOT NULL DEFAULT 'demo_heuristic',
      requires_human_approval INTEGER NOT NULL DEFAULT 0,
      approved_by INTEGER DEFAULT NULL,
      status TEXT NOT NULL DEFAULT 'completed',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}
