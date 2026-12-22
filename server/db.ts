import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export interface KnowledgePoint {
  id: number;
  seed_key: string;
  chapter: string;
  section: string;
  parent_topic: string;
  title: string;
  node_type: 'branch' | 'leaf';
  summary: string;
  key_terms: string[];
  mnemonics: string;
  pitfalls: string;
  exam_history: string;
  importance: number;
  weight: number;
  exam_hits: number;
  exam_refs: string[];
  source_book: string;
  page_ref: string;
}

export interface Question {
  id: number;
  seed_key: string;
  type: 'cloze' | 'recitation';
  chapter: string;
  section: string;
  topic: string;
  prompt: string;
  blanks: string[];
  answer_points: string[];
  full_answer: string;
  hint: string;
  explanation: string;
  importance: number;
  weight: number;
  exam_hits: number;
  exam_refs: string[];
  source: 'bank' | 'ai';
  source_book: string;
  page_ref: string;
  created_by: number | null;
  created_at: string;
}

export const CHAPTER_ORDER = [
  '导论',
  '第一章 世界的物质性及发展规律',
  '第二章 实践与认识及其发展规律',
  '第三章 人类社会及其发展规律',
  '第四章 资本主义的本质及规律',
  '第五章 资本主义的发展及其趋势',
  '第六章 社会主义的发展及其规律',
  '第七章 共产主义崇高理想及其最终实现',
  '论述与材料分析专题',
];

const dbPath = path.resolve(process.env.DB_PATH || 'data/app.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 5000;
`);

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, key] = stored.split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
      invite_code_used TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

    CREATE TABLE IF NOT EXISTS invite_codes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      note TEXT NOT NULL DEFAULT '',
      max_uses INTEGER NOT NULL DEFAULT 1,
      used_count INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      expires_at TEXT,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS knowledge_points (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      seed_key TEXT NOT NULL UNIQUE,
      chapter TEXT NOT NULL,
      section TEXT NOT NULL DEFAULT '',
      parent_topic TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      node_type TEXT NOT NULL DEFAULT 'leaf',
      summary TEXT NOT NULL,
      key_terms_json TEXT NOT NULL DEFAULT '[]',
      mnemonics TEXT NOT NULL DEFAULT '',
      pitfalls TEXT NOT NULL DEFAULT '',
      exam_history TEXT NOT NULL DEFAULT '',
      importance INTEGER NOT NULL DEFAULT 2,
      weight INTEGER NOT NULL DEFAULT 0,
      exam_hits INTEGER NOT NULL DEFAULT 0,
      source_book TEXT NOT NULL DEFAULT '',
      page_ref TEXT NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS idx_kp_chapter ON knowledge_points(chapter);
    CREATE INDEX IF NOT EXISTS idx_kp_importance ON knowledge_points(importance);

    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      seed_key TEXT NOT NULL UNIQUE,
      type TEXT NOT NULL CHECK (type IN ('cloze', 'recitation')),
      chapter TEXT NOT NULL,
      section TEXT NOT NULL DEFAULT '',
      topic TEXT NOT NULL DEFAULT '',
      prompt TEXT NOT NULL,
      blanks_json TEXT NOT NULL DEFAULT '[]',
      answer_points_json TEXT NOT NULL DEFAULT '[]',
      full_answer TEXT NOT NULL,
      hint TEXT NOT NULL DEFAULT '',
      explanation TEXT NOT NULL DEFAULT '',
      importance INTEGER NOT NULL DEFAULT 2,
      weight INTEGER NOT NULL DEFAULT 0,
      exam_hits INTEGER NOT NULL DEFAULT 0,
      source TEXT NOT NULL DEFAULT 'bank' CHECK (source IN ('bank', 'ai')),
      source_book TEXT NOT NULL DEFAULT '',
      page_ref TEXT NOT NULL DEFAULT '',
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_q_chapter_type ON questions(chapter, type);
    CREATE INDEX IF NOT EXISTS idx_q_importance ON questions(importance);
    CREATE INDEX IF NOT EXISTS idx_q_source ON questions(source);

    CREATE TABLE IF NOT EXISTS user_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      question_id INTEGER REFERENCES questions(id) ON DELETE SET NULL,
      question_type TEXT NOT NULL,
      chapter TEXT NOT NULL,
      prompt_snapshot TEXT NOT NULL,
      user_answer_json TEXT NOT NULL,
      is_correct INTEGER NOT NULL,
      score INTEGER NOT NULL DEFAULT 0,
      ai_feedback TEXT NOT NULL DEFAULT '',
      mode TEXT NOT NULL DEFAULT 'bank' CHECK (mode IN ('bank', 'ai')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_attempts_user ON user_attempts(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS user_question_stats (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
      attempts INTEGER NOT NULL DEFAULT 0,
      correct_count INTEGER NOT NULL DEFAULT 0,
      wrong_count INTEGER NOT NULL DEFAULT 0,
      mastery INTEGER NOT NULL DEFAULT 0,
      is_bookmarked INTEGER NOT NULL DEFAULT 0,
      next_review_at TEXT,
      last_attempted_at TEXT,
      PRIMARY KEY (user_id, question_id)
    );
    CREATE INDEX IF NOT EXISTS idx_uqs_user_mastery ON user_question_stats(user_id, mastery);
    CREATE INDEX IF NOT EXISTS idx_uqs_user_wrong ON user_question_stats(user_id, wrong_count);

    CREATE TABLE IF NOT EXISTS ai_settings (
      scope TEXT PRIMARY KEY,
      provider_type TEXT NOT NULL DEFAULT 'openai_compat' CHECK (provider_type IN ('openai_compat', 'gemini')),
      base_url TEXT NOT NULL DEFAULT 'https://api.deepseek.com/v1',
      api_key TEXT NOT NULL DEFAULT '',
      model TEXT NOT NULL DEFAULT 'deepseek-chat',
      cache_mode TEXT NOT NULL DEFAULT 'chapter_rag' CHECK (cache_mode IN ('chapter_rag', 'prefix_cache', 'gemini_context_cache')),
      gemini_cache_name TEXT NOT NULL DEFAULT '',
      gemini_cache_expires_at TEXT NOT NULL DEFAULT '',
      gemini_cache_scope TEXT NOT NULL DEFAULT 'all',
      gemini_cache_tokens INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  ensureColumn('users', 'wrong_clear_threshold', 'INTEGER NOT NULL DEFAULT 2');
  const addedWrongBook = ensureColumn('user_question_stats', 'in_wrong_book', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('user_question_stats', 'consecutive_correct', 'INTEGER NOT NULL DEFAULT 0');
  if (addedWrongBook) {
    db.exec(`UPDATE user_question_stats SET in_wrong_book = 1 WHERE wrong_count > 0`);
  }
  ensureColumn('knowledge_points', 'parent_topic', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('knowledge_points', 'node_type', "TEXT NOT NULL DEFAULT 'leaf'");
  ensureColumn('knowledge_points', 'weight', 'REAL NOT NULL DEFAULT 0');
  ensureColumn('knowledge_points', 'exam_hits', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('knowledge_points', 'exam_refs_json', "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn('knowledge_points', 'updated_at', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('knowledge_points', 'is_user_edited', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('questions', 'weight', 'REAL NOT NULL DEFAULT 0');
  ensureColumn('questions', 'exam_hits', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('questions', 'exam_refs_json', "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn('questions', 'updated_at', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('questions', 'is_user_edited', 'INTEGER NOT NULL DEFAULT 0');
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_kp_weight ON knowledge_points(weight DESC);
    CREATE INDEX IF NOT EXISTS idx_q_weight ON questions(weight DESC);
    CREATE INDEX IF NOT EXISTS idx_uqs_question ON user_question_stats(question_id);
    CREATE INDEX IF NOT EXISTS idx_uqs_user_wrongbook ON user_question_stats(user_id, in_wrong_book);
    CREATE TABLE IF NOT EXISTS question_feedback (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
      delta REAL NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, question_id)
    );
    CREATE INDEX IF NOT EXISTS idx_qf_question ON question_feedback(question_id);
  `);

  bootstrapAdminAndInvite();
}

function ensureColumn(table: string, col: string, ddl: string): boolean {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === col)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${ddl}`);
    return true;
  }
  return false;
}

function bootstrapAdminAndInvite(): void {
  const adminRow = db.prepare(`SELECT id FROM users WHERE role = 'admin' LIMIT 1`).get() as { id: number } | undefined;
  let adminId = adminRow?.id;

  if (!adminId) {
    const username = process.env.ADMIN_USERNAME || 'admin';
    const password = process.env.ADMIN_PASSWORD || 'jlu2026admin';
    const displayName = process.env.ADMIN_DISPLAY_NAME || '系统管理员';
    const res = db
      .prepare(`INSERT INTO users (username, display_name, password_hash, role, invite_code_used) VALUES (?, ?, ?, 'admin', 'SYSTEM_INIT')`)
      .run(username, displayName, hashPassword(password));
    adminId = Number(res.lastInsertRowid);
    console.log(`[init] Created default admin account: username="${username}"`);
  }

  const inviteCount = (db.prepare(`SELECT COUNT(*) as c FROM invite_codes`).get() as { c: number }).c;
  if (inviteCount === 0) {
    const initialCode = (process.env.INITIAL_INVITE_CODE || 'JLU-MARX-2026').trim();
    db.prepare(`INSERT INTO invite_codes (code, note, max_uses, used_count, is_active, created_by) VALUES (?, ?, ?, 0, 1, ?)`)
      .run(initialCode, '初始邀请码（可在管理后台修改或停用）', 500, adminId);
    console.log(`[init] Created initial invite code: ${initialCode}`);
  }
}

export function seedDataFiles(): { knowledgeCount: number; questionCount: number } {
  const kpFile = path.resolve('data/knowledge.json');
  const qFile = path.resolve('data/questions.json');

  let knowledgeCount = 0;
  let questionCount = 0;

  if (fs.existsSync(kpFile)) {
    const raw = JSON.parse(fs.readFileSync(kpFile, 'utf-8')) as Array<Record<string, unknown>>;
    const upsertKp = db.prepare(`
      INSERT INTO knowledge_points (
        seed_key, chapter, section, parent_topic, title, node_type, summary, key_terms_json,
        mnemonics, pitfalls, exam_history, importance, weight, exam_hits, exam_refs_json, source_book, page_ref
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(seed_key) DO UPDATE SET
        chapter=CASE WHEN knowledge_points.is_user_edited = 1 THEN knowledge_points.chapter ELSE excluded.chapter END,
        section=CASE WHEN knowledge_points.is_user_edited = 1 THEN knowledge_points.section ELSE excluded.section END,
        parent_topic=CASE WHEN knowledge_points.is_user_edited = 1 THEN knowledge_points.parent_topic ELSE excluded.parent_topic END,
        title=CASE WHEN knowledge_points.is_user_edited = 1 THEN knowledge_points.title ELSE excluded.title END,
        node_type=CASE WHEN knowledge_points.is_user_edited = 1 THEN knowledge_points.node_type ELSE excluded.node_type END,
        summary=CASE WHEN knowledge_points.is_user_edited = 1 THEN knowledge_points.summary ELSE excluded.summary END,
        key_terms_json=CASE WHEN knowledge_points.is_user_edited = 1 THEN knowledge_points.key_terms_json ELSE excluded.key_terms_json END,
        mnemonics=CASE WHEN knowledge_points.is_user_edited = 1 THEN knowledge_points.mnemonics ELSE excluded.mnemonics END,
        pitfalls=CASE WHEN knowledge_points.is_user_edited = 1 THEN knowledge_points.pitfalls ELSE excluded.pitfalls END,
        exam_history=CASE WHEN knowledge_points.is_user_edited = 1 THEN knowledge_points.exam_history ELSE excluded.exam_history END,
        importance=CASE WHEN knowledge_points.is_user_edited = 1 THEN knowledge_points.importance ELSE excluded.importance END,
        weight=MAX(knowledge_points.weight, excluded.weight),
        exam_hits=MAX(knowledge_points.exam_hits, excluded.exam_hits),
        exam_refs_json=CASE WHEN excluded.exam_refs_json != '[]' THEN excluded.exam_refs_json ELSE knowledge_points.exam_refs_json END,
        source_book=CASE WHEN knowledge_points.is_user_edited = 1 THEN knowledge_points.source_book ELSE excluded.source_book END,
        page_ref=CASE WHEN knowledge_points.is_user_edited = 1 THEN knowledge_points.page_ref ELSE excluded.page_ref END
    `);

    db.exec('BEGIN');
    try {
      const validKeys = new Set<string>();
      for (const item of raw) {
        const seedKey = String(item.seed_key || '');
        if (!seedKey) continue;
        validKeys.add(seedKey);
        upsertKp.run(
          seedKey,
          String(item.chapter || '导论'),
          String(item.section || ''),
          String(item.parent_topic || ''),
          String(item.title || ''),
          item.node_type === 'branch' ? 'branch' : 'leaf',
          String(item.summary || ''),
          JSON.stringify(Array.isArray(item.key_terms) ? item.key_terms : []),
          String(item.mnemonics || ''),
          String(item.pitfalls || ''),
          String(item.exam_history || ''),
          Number(item.importance || 2),
          Number(item.weight || 0),
          Number(item.exam_hits || 0),
          JSON.stringify(Array.isArray(item.exam_refs) ? item.exam_refs : []),
          String(item.source_book || ''),
          String(item.page_ref || ''),
        );
        knowledgeCount++;
      }
      // Remove superseded coarse Pass-1 knowledge nodes not present in current seed (preserve user-edited rows)
      const existingKp = db.prepare(`SELECT id, seed_key, is_user_edited FROM knowledge_points`).all() as Array<{
        id: number;
        seed_key: string;
        is_user_edited: number;
      }>;
      const delKp = db.prepare(`DELETE FROM knowledge_points WHERE id = ?`);
      for (const row of existingKp) {
        if (!validKeys.has(row.seed_key) && row.is_user_edited !== 1) {
          delKp.run(row.id);
        }
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  if (fs.existsSync(qFile)) {
    const raw = JSON.parse(fs.readFileSync(qFile, 'utf-8')) as Array<Record<string, unknown>>;
    const upsertQ = db.prepare(`
      INSERT INTO questions (
        seed_key, type, chapter, section, topic, prompt, blanks_json,
        answer_points_json, full_answer, hint, explanation, importance,
        weight, exam_hits, exam_refs_json, source, source_book, page_ref
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'bank', ?, ?)
      ON CONFLICT(seed_key) DO UPDATE SET
        type=CASE WHEN questions.is_user_edited = 1 THEN questions.type ELSE excluded.type END,
        chapter=CASE WHEN questions.is_user_edited = 1 THEN questions.chapter ELSE excluded.chapter END,
        section=CASE WHEN questions.is_user_edited = 1 THEN questions.section ELSE excluded.section END,
        topic=CASE WHEN questions.is_user_edited = 1 THEN questions.topic ELSE excluded.topic END,
        prompt=CASE WHEN questions.is_user_edited = 1 THEN questions.prompt ELSE excluded.prompt END,
        blanks_json=CASE WHEN questions.is_user_edited = 1 THEN questions.blanks_json ELSE excluded.blanks_json END,
        answer_points_json=CASE WHEN questions.is_user_edited = 1 THEN questions.answer_points_json ELSE excluded.answer_points_json END,
        full_answer=CASE WHEN questions.is_user_edited = 1 THEN questions.full_answer ELSE excluded.full_answer END,
        hint=CASE WHEN questions.is_user_edited = 1 THEN questions.hint ELSE excluded.hint END,
        explanation=CASE WHEN questions.is_user_edited = 1 THEN questions.explanation ELSE excluded.explanation END,
        importance=CASE WHEN questions.is_user_edited = 1 THEN questions.importance ELSE excluded.importance END,
        weight=CASE WHEN questions.is_user_edited = 1 OR EXISTS (SELECT 1 FROM question_feedback f WHERE f.question_id = questions.id) THEN questions.weight ELSE MAX(questions.weight, excluded.weight) END,
        exam_hits=MAX(questions.exam_hits, excluded.exam_hits),
        exam_refs_json=CASE WHEN excluded.exam_refs_json != '[]' THEN excluded.exam_refs_json ELSE questions.exam_refs_json END,
        source_book=CASE WHEN questions.is_user_edited = 1 THEN questions.source_book ELSE excluded.source_book END,
        page_ref=CASE WHEN questions.is_user_edited = 1 THEN questions.page_ref ELSE excluded.page_ref END
    `);

    db.exec('BEGIN');
    try {
      for (const item of raw) {
        const seedKey = String(item.seed_key || '');
        const type = item.type === 'recitation' ? 'recitation' : 'cloze';
        if (!seedKey || !item.prompt) continue;
        upsertQ.run(
          seedKey,
          type,
          String(item.chapter || '导论'),
          String(item.section || ''),
          String(item.topic || ''),
          String(item.prompt || ''),
          JSON.stringify(Array.isArray(item.blanks) ? item.blanks : []),
          JSON.stringify(Array.isArray(item.answer_points) ? item.answer_points : []),
          String(item.full_answer || ''),
          String(item.hint || ''),
          String(item.explanation || ''),
          Number(item.importance || 2),
          Number(item.weight || 0),
          Number(item.exam_hits || 0),
          JSON.stringify(Array.isArray(item.exam_refs) ? item.exam_refs : []),
          String(item.source_book || ''),
          String(item.page_ref || ''),
        );
        questionCount++;
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  return { knowledgeCount, questionCount };
}

export function mapQuestionRow(row: Record<string, unknown>): Question {
  return {
    id: Number(row.id),
    seed_key: String(row.seed_key || ''),
    type: row.type === 'recitation' ? 'recitation' : 'cloze',
    chapter: String(row.chapter || ''),
    section: String(row.section || ''),
    topic: String(row.topic || ''),
    prompt: String(row.prompt || ''),
    blanks: safeJsonArray(row.blanks_json),
    answer_points: safeJsonArray(row.answer_points_json),
    full_answer: String(row.full_answer || ''),
    hint: String(row.hint || ''),
    explanation: String(row.explanation || ''),
    importance: Number(row.importance || 2),
    weight: Number(row.weight || 0),
    exam_hits: Number(row.exam_hits || 0),
    exam_refs: safeJsonArray(row.exam_refs_json),
    source: row.source === 'ai' ? 'ai' : 'bank',
    source_book: String(row.source_book || ''),
    page_ref: String(row.page_ref || ''),
    created_by: row.created_by == null ? null : Number(row.created_by),
    created_at: String(row.created_at || ''),
  };
}

export function mapKnowledgeRow(row: Record<string, unknown>): KnowledgePoint {
  return {
    id: Number(row.id),
    seed_key: String(row.seed_key || ''),
    chapter: String(row.chapter || ''),
    section: String(row.section || ''),
    parent_topic: String(row.parent_topic || ''),
    title: String(row.title || ''),
    node_type: row.node_type === 'branch' ? 'branch' : 'leaf',
    summary: String(row.summary || ''),
    key_terms: safeJsonArray(row.key_terms_json),
    mnemonics: String(row.mnemonics || ''),
    pitfalls: String(row.pitfalls || ''),
    exam_history: String(row.exam_history || ''),
    importance: Number(row.importance || 2),
    weight: Number(row.weight || 0),
    exam_hits: Number(row.exam_hits || 0),
    exam_refs: safeJsonArray(row.exam_refs_json),
    source_book: String(row.source_book || ''),
    page_ref: String(row.page_ref || ''),
  };
}

function safeJsonArray(val: unknown): string[] {
  if (typeof val !== 'string') return [];
  try {
    const parsed = JSON.parse(val);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}
