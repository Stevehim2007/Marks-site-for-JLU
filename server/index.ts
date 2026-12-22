import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  CHAPTER_ORDER,
  db,
  hashPassword,
  initSchema,
  mapKnowledgeRow,
  mapQuestionRow,
  seedDataFiles,
  verifyPassword,
} from './db.js';
import {
  clearSession,
  createSession,
  getUserFromContext,
  requireAdmin,
  requireAuth,
  type AuthUser,
} from './auth.js';
import {
  createGeminiContextCache,
  deleteGeminiContextCache,
  generateAiQuestions,
  getAiConfigByScope,
  getEffectiveAiConfig,
  getKnowledgeCorpusStats,
  gradeRecitationWithAi,
  maskApiKey,
  renewGeminiContextCache,
  saveAiConfig,
  testAiConnection,
  type AiConfig,
} from './ai.js';

type Variables = { user: AuthUser };

initSchema();
const seeded = seedDataFiles();
console.log(`[db] Seeded knowledge=${seeded.knowledgeCount}, questions=${seeded.questionCount}`);

const app = new Hono<{ Variables: Variables }>();

// -------------------- Health & Meta --------------------
app.get('/api/health', (c) => {
  const qCount = (db.prepare(`SELECT COUNT(*) as c FROM questions`).get() as { c: number }).c;
  const kpCount = (db.prepare(`SELECT COUNT(*) as c FROM knowledge_points`).get() as { c: number }).c;
  return c.json({ ok: true, questions: qCount, knowledgePoints: kpCount });
});

// -------------------- Auth --------------------
app.post('/api/auth/register', async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as {
    username?: string;
    password?: string;
    displayName?: string;
    inviteCode?: string;
  };

  const username = String(body.username || '').trim();
  const password = String(body.password || '');
  const displayName = String(body.displayName || username).trim();
  const inviteCode = String(body.inviteCode || '').trim().toUpperCase();

  if (!/^[a-zA-Z0-9_\u4e00-\u9fa5]{2,24}$/.test(username)) {
    return c.json({ error: '用户名需为 2~24 位字母、数字、下划线或中文' }, 400);
  }
  if (password.length < 6) {
    return c.json({ error: '密码长度至少为 6 位' }, 400);
  }
  if (!inviteCode) {
    return c.json({ error: '注册必须填写有效邀请码' }, 400);
  }

  const existing = db.prepare(`SELECT id FROM users WHERE username = ?`).get(username);
  if (existing) {
    return c.json({ error: '该用户名已被注册' }, 409);
  }

  const invite = db
    .prepare(`SELECT * FROM invite_codes WHERE UPPER(code) = ? LIMIT 1`)
    .get(inviteCode) as
    | { id: number; code: string; max_uses: number; used_count: number; is_active: number; expires_at: string | null }
    | undefined;

  if (!invite || invite.is_active !== 1) {
    return c.json({ error: '邀请码无效或已停用' }, 400);
  }
  if (invite.expires_at && new Date(invite.expires_at).getTime() < Date.now()) {
    return c.json({ error: '该邀请码已过期' }, 400);
  }
  if (invite.max_uses > 0 && invite.used_count >= invite.max_uses) {
    return c.json({ error: '该邀请码已达到最大使用次数' }, 400);
  }

  db.exec('BEGIN');
  try {
    const res = db
      .prepare(`INSERT INTO users (username, display_name, password_hash, role, invite_code_used) VALUES (?, ?, ?, 'user', ?)`)
      .run(username, displayName, hashPassword(password), invite.code);
    const userId = Number(res.lastInsertRowid);
    db.prepare(`UPDATE invite_codes SET used_count = used_count + 1 WHERE id = ?`).run(invite.id);
    db.exec('COMMIT');

    createSession(c, userId);
    const user = db
      .prepare(`SELECT id, username, display_name, role, invite_code_used, created_at FROM users WHERE id = ?`)
      .get(userId);
    return c.json({ user }, 201);
  } catch (err) {
    db.exec('ROLLBACK');
    return c.json({ error: err instanceof Error ? err.message : '注册失败' }, 500);
  }
});

app.post('/api/auth/login', async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as { username?: string; password?: string };
  const username = String(body.username || '').trim();
  const password = String(body.password || '');

  const row = db
    .prepare(`SELECT id, username, display_name, password_hash, role, invite_code_used, created_at FROM users WHERE username = ? LIMIT 1`)
    .get(username) as (AuthUser & { password_hash: string }) | undefined;

  if (!row || !verifyPassword(password, row.password_hash)) {
    return c.json({ error: '用户名或密码错误' }, 401);
  }

  createSession(c, row.id);
  return c.json({
    user: {
      id: row.id,
      username: row.username,
      display_name: row.display_name,
      role: row.role,
      invite_code_used: row.invite_code_used,
      created_at: row.created_at,
    },
  });
});

app.post('/api/auth/logout', (c) => {
  clearSession(c);
  return c.json({ ok: true });
});

app.get('/api/auth/me', (c) => {
  const user = getUserFromContext(c);
  return c.json({ user });
});

// -------------------- Meta & Chapters --------------------
app.get('/api/meta', requireAuth, (c) => {
  const qRows = db
    .prepare(`
      SELECT chapter,
        COUNT(*) as total,
        SUM(CASE WHEN type = 'cloze' THEN 1 ELSE 0 END) as cloze_count,
        SUM(CASE WHEN type = 'recitation' THEN 1 ELSE 0 END) as recitation_count,
        SUM(CASE WHEN importance >= 3 THEN 1 ELSE 0 END) as high_count
      FROM questions
      GROUP BY chapter
    `)
    .all() as Array<{
    chapter: string;
    total: number;
    cloze_count: number;
    recitation_count: number;
    high_count: number;
  }>;

  const kpRows = db
    .prepare(`SELECT chapter, COUNT(*) as kp_count FROM knowledge_points GROUP BY chapter`)
    .all() as Array<{ chapter: string; kp_count: number }>;

  const kpMap = new Map(kpRows.map((r) => [r.chapter, Number(r.kp_count)]));
  const qMap = new Map(qRows.map((r) => [r.chapter, r]));

  const allChapterNames = Array.from(
    new Set([...CHAPTER_ORDER, ...qRows.map((r) => r.chapter), ...kpRows.map((r) => r.chapter)]),
  );

  const chapters = allChapterNames
    .filter((ch) => (qMap.get(ch)?.total || 0) > 0 || (kpMap.get(ch) || 0) > 0)
    .map((ch) => {
      const q = qMap.get(ch);
      return {
        name: ch,
        totalQuestions: Number(q?.total || 0),
        clozeCount: Number(q?.cloze_count || 0),
        recitationCount: Number(q?.recitation_count || 0),
        highPriorityCount: Number(q?.high_count || 0),
        knowledgeCount: kpMap.get(ch) || 0,
      };
    });

  const totals = {
    questions: chapters.reduce((s, x) => s + x.totalQuestions, 0),
    cloze: chapters.reduce((s, x) => s + x.clozeCount, 0),
    recitation: chapters.reduce((s, x) => s + x.recitationCount, 0),
    knowledgePoints: chapters.reduce((s, x) => s + x.knowledgeCount, 0),
  };

  return c.json({ chapters, totals });
});

// -------------------- Questions: Random Draw & Browse --------------------
app.get('/api/questions/random', requireAuth, (c) => {
  const user = c.get('user');
  const chapter = c.req.query('chapter') || 'all';
  const type = c.req.query('type') || 'all';
  const priority = c.req.query('priority') || 'smart';
  const limit = Math.max(1, Math.min(20, Number(c.req.query('limit') || 1)));
  const excludeRaw = c.req.query('excludeIds') || '';
  const excludeIds = excludeRaw
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0);

  const conditions: string[] = [];
  const params: (string | number)[] = [user.id];

  if (chapter !== 'all') {
    conditions.push('q.chapter = ?');
    params.push(chapter);
  }
  if (type === 'cloze' || type === 'recitation') {
    conditions.push('q.type = ?');
    params.push(type);
  }
  if (priority === 'high') {
    conditions.push('q.importance >= 3');
  } else if (priority === 'wrong') {
    conditions.push('COALESCE(s.wrong_count, 0) > 0');
  } else if (priority === 'unmastered') {
    conditions.push('COALESCE(s.mastery, 0) < 2');
  } else if (priority === 'bookmarked') {
    conditions.push('COALESCE(s.is_bookmarked, 0) = 1');
  }
  if (excludeIds.length > 0 && excludeIds.length <= 200) {
    conditions.push(`q.id NOT IN (${excludeIds.map(() => '?').join(',')})`);
    params.push(...excludeIds);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderClause =
    priority === 'weighted'
      ? `ORDER BY
           q.weight DESC,
           q.importance DESC,
           CASE WHEN COALESCE(s.mastery, 0) < 2 THEN 0 ELSE 1 END ASC,
           RANDOM()`
      : priority === 'smart'
        ? `ORDER BY
             CASE
               WHEN COALESCE(s.wrong_count, 0) > COALESCE(s.correct_count, 0) THEN 0
               WHEN COALESCE(s.attempts, 0) = 0 THEN 1
               WHEN COALESCE(s.mastery, 0) < 2 THEN 2
               ELSE 3
             END ASC,
             q.weight DESC,
             q.importance DESC,
             RANDOM()`
        : 'ORDER BY RANDOM()';

  const sql = `
    SELECT q.*,
      COALESCE(s.attempts, 0) as user_attempts,
      COALESCE(s.correct_count, 0) as user_correct,
      COALESCE(s.wrong_count, 0) as user_wrong,
      COALESCE(s.mastery, 0) as user_mastery,
      COALESCE(s.is_bookmarked, 0) as user_bookmarked
    FROM questions q
    LEFT JOIN user_question_stats s ON s.question_id = q.id AND s.user_id = ?
    ${where}
    ${orderClause}
    LIMIT ?
  `;

  const rows = db.prepare(sql).all(...params, limit) as Record<string, unknown>[];
  const questions = rows.map((row) => ({
    ...mapQuestionRow(row),
    userStats: {
      attempts: Number(row.user_attempts || 0),
      correct: Number(row.user_correct || 0),
      wrong: Number(row.user_wrong || 0),
      mastery: Number(row.user_mastery || 0),
      bookmarked: Number(row.user_bookmarked || 0) === 1,
    },
  }));

  return c.json({ questions });
});

app.get('/api/questions', requireAuth, (c) => {
  const user = c.get('user');
  const chapter = c.req.query('chapter') || 'all';
  const type = c.req.query('type') || 'all';
  const keyword = (c.req.query('q') || '').trim();
  const filter = c.req.query('filter') || 'all'; // all | wrong | bookmarked | ai
  const page = Math.max(1, Number(c.req.query('page') || 1));
  const pageSize = Math.max(1, Math.min(50, Number(c.req.query('pageSize') || 20)));
  const offset = (page - 1) * pageSize;

  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (chapter !== 'all') {
    conditions.push('q.chapter = ?');
    params.push(chapter);
  }
  if (type === 'cloze' || type === 'recitation') {
    conditions.push('q.type = ?');
    params.push(type);
  }
  if (keyword) {
    conditions.push('(q.prompt LIKE ? OR q.topic LIKE ? OR q.full_answer LIKE ?)');
    const like = `%${keyword}%`;
    params.push(like, like, like);
  }
  if (filter === 'wrong') {
    conditions.push('COALESCE(s.wrong_count, 0) > 0');
  } else if (filter === 'bookmarked') {
    conditions.push('COALESCE(s.is_bookmarked, 0) = 1');
  } else if (filter === 'ai') {
    conditions.push("q.source = 'ai'");
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const total = (
    db
      .prepare(
        `SELECT COUNT(*) as c FROM questions q LEFT JOIN user_question_stats s ON s.question_id = q.id AND s.user_id = ? ${where}`,
      )
      .get(user.id, ...params) as { c: number }
  ).c;

  const rows = db
    .prepare(`
      SELECT q.*,
        COALESCE(s.attempts, 0) as user_attempts,
        COALESCE(s.correct_count, 0) as user_correct,
        COALESCE(s.wrong_count, 0) as user_wrong,
        COALESCE(s.mastery, 0) as user_mastery,
        COALESCE(s.is_bookmarked, 0) as user_bookmarked
      FROM questions q
      LEFT JOIN user_question_stats s ON s.question_id = q.id AND s.user_id = ?
      ${where}
      ORDER BY q.weight DESC, q.importance DESC, q.id ASC
      LIMIT ? OFFSET ?
    `)
    .all(user.id, ...params, pageSize, offset) as Record<string, unknown>[];

  return c.json({
    total,
    page,
    pageSize,
    items: rows.map((row) => ({
      ...mapQuestionRow(row),
      userStats: {
        attempts: Number(row.user_attempts || 0),
        correct: Number(row.user_correct || 0),
        wrong: Number(row.user_wrong || 0),
        mastery: Number(row.user_mastery || 0),
        bookmarked: Number(row.user_bookmarked || 0) === 1,
      },
    })),
  });
});

// -------------------- Submit Attempt & Grading --------------------
function normalizeAnswerToken(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .replace(/[《》「」『』“”"‘’'`·・，。、；：！？（）()【】\[\]\s\-—]/g, '');
}

app.post('/api/questions/:id/attempt', requireAuth, async (c) => {
  const user = c.get('user');
  const id = Number(c.req.param('id'));
  const row = db.prepare(`SELECT * FROM questions WHERE id = ?`).get(id) as Record<string, unknown> | undefined;
  if (!row) return c.json({ error: '题目不存在' }, 404);
  const question = mapQuestionRow(row);

  const body = (await c.req.json().catch(() => ({}))) as {
    answers?: string[];
    recitationText?: string;
    selfRating?: 'mastered' | 'fuzzy' | 'forgot';
    aiScore?: number;
    aiFeedback?: string;
  };

  let isCorrect = false;
  let score = 0;
  let blankResults: boolean[] = [];

  if (question.type === 'cloze') {
    const userAnswers = Array.isArray(body.answers) ? body.answers.map((x) => String(x ?? '')) : [];
    blankResults = question.blanks.map((expected, idx) => {
      const actual = userAnswers[idx] || '';
      const normActual = normalizeAnswerToken(actual);
      if (!normActual) return false;
      // Support slash-separated acceptable synonyms e.g. "唯物史观/历史唯物主义"
      const candidates = expected.split(/[\/｜|]/).map(normalizeAnswerToken).filter(Boolean);
      return candidates.some((cand) => cand === normActual);
    });
    const matched = blankResults.filter(Boolean).length;
    score = question.blanks.length > 0 ? Math.round((matched / question.blanks.length) * 100) : 0;
    isCorrect = question.blanks.length > 0 && matched === question.blanks.length;
  } else {
    if (typeof body.aiScore === 'number') {
      score = Math.max(0, Math.min(100, Math.round(body.aiScore)));
      isCorrect = score >= 60;
    } else if (body.selfRating === 'mastered') {
      score = 100;
      isCorrect = true;
    } else if (body.selfRating === 'fuzzy') {
      score = 65;
      isCorrect = true;
    } else {
      score = 20;
      isCorrect = false;
    }
  }

  db.prepare(`
    INSERT INTO user_attempts (
      user_id, question_id, question_type, chapter, prompt_snapshot,
      user_answer_json, is_correct, score, ai_feedback, mode
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'bank')
  `).run(
    user.id,
    question.id,
    question.type,
    question.chapter,
    question.prompt,
    JSON.stringify(question.type === 'cloze' ? body.answers || [] : { text: body.recitationText || '', rating: body.selfRating || '' }),
    isCorrect ? 1 : 0,
    score,
    String(body.aiFeedback || ''),
  );

  const prev = db
    .prepare(`SELECT * FROM user_question_stats WHERE user_id = ? AND question_id = ?`)
    .get(user.id, question.id) as
    | { attempts: number; correct_count: number; wrong_count: number; mastery: number }
    | undefined;

  const prevMastery = prev?.mastery ?? 0;
  let nextMastery = prevMastery;
  if (isCorrect) {
    nextMastery = score >= 85 ? Math.min(3, prevMastery + 1) : Math.max(1, prevMastery);
  } else {
    nextMastery = Math.max(0, prevMastery - 1);
  }

  const nextDays = nextMastery === 3 ? 7 : nextMastery === 2 ? 3 : nextMastery === 1 ? 1 : 0;
  const nextReviewAt = new Date(Date.now() + nextDays * 86400_000).toISOString();

  db.prepare(`
    INSERT INTO user_question_stats (
      user_id, question_id, attempts, correct_count, wrong_count, mastery, next_review_at, last_attempted_at
    ) VALUES (?, ?, 1, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(user_id, question_id) DO UPDATE SET
      attempts = attempts + 1,
      correct_count = correct_count + excluded.correct_count,
      wrong_count = wrong_count + excluded.wrong_count,
      mastery = excluded.mastery,
      next_review_at = excluded.next_review_at,
      last_attempted_at = datetime('now')
  `).run(user.id, question.id, isCorrect ? 1 : 0, isCorrect ? 0 : 1, nextMastery, nextReviewAt);

  return c.json({
    isCorrect,
    score,
    blankResults,
    mastery: nextMastery,
  });
});

app.post('/api/questions/:id/bookmark', requireAuth, (c) => {
  const user = c.get('user');
  const id = Number(c.req.param('id'));
  const exists = db.prepare(`SELECT id FROM questions WHERE id = ?`).get(id);
  if (!exists) return c.json({ error: '题目不存在' }, 404);

  const cur = db
    .prepare(`SELECT is_bookmarked FROM user_question_stats WHERE user_id = ? AND question_id = ?`)
    .get(user.id, id) as { is_bookmarked: number } | undefined;

  const nextVal = cur?.is_bookmarked === 1 ? 0 : 1;
  db.prepare(`
    INSERT INTO user_question_stats (user_id, question_id, is_bookmarked)
    VALUES (?, ?, ?)
    ON CONFLICT(user_id, question_id) DO UPDATE SET is_bookmarked = excluded.is_bookmarked
  `).run(user.id, id, nextVal);

  return c.json({ bookmarked: nextVal === 1 });
});

app.post('/api/questions/save-ai', requireAuth, async (c) => {
  const user = c.get('user');
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const type = body.type === 'recitation' ? 'recitation' : 'cloze';
  const prompt = String(body.prompt || '').trim();
  if (!prompt) return c.json({ error: '题干不能为空' }, 400);

  const seedKey = `ai_${crypto.createHash('sha1').update(`${type}:${prompt}`).digest('hex').slice(0, 16)}`;
  const existing = db.prepare(`SELECT id FROM questions WHERE seed_key = ?`).get(seedKey) as { id: number } | undefined;
  if (existing) {
    return c.json({ id: existing.id, alreadyExists: true });
  }

  const res = db
    .prepare(`
      INSERT INTO questions (
        seed_key, type, chapter, section, topic, prompt, blanks_json, answer_points_json,
        full_answer, hint, explanation, importance, source, source_book, page_ref, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ai', ?, ?, ?)
    `)
    .run(
      seedKey,
      type,
      String(body.chapter || '导论'),
      String(body.section || ''),
      String(body.topic || 'AI 精选'),
      prompt,
      JSON.stringify(Array.isArray(body.blanks) ? body.blanks.map(String) : []),
      JSON.stringify(Array.isArray(body.answer_points) ? body.answer_points.map(String) : []),
      String(body.full_answer || ''),
      String(body.hint || ''),
      String(body.explanation || ''),
      Math.max(1, Math.min(3, Number(body.importance || 2))),
      String(body.source_book || 'AI总结'),
      String(body.page_ref || 'AI生成入库'),
      user.id,
    );

  return c.json({ id: Number(res.lastInsertRowid), alreadyExists: false }, 201);
});

// -------------------- Knowledge Base --------------------
app.get('/api/knowledge', requireAuth, (c) => {
  const chapter = c.req.query('chapter') || 'all';
  const book = c.req.query('book') || 'all';
  const keyword = (c.req.query('q') || '').trim();
  const importance = Number(c.req.query('importance') || 0);

  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (chapter !== 'all') {
    conditions.push('chapter = ?');
    params.push(chapter);
  }
  if (book !== 'all') {
    conditions.push('source_book LIKE ?');
    params.push(`%${book}%`);
  }
  if (importance >= 1) {
    conditions.push('importance >= ?');
    params.push(importance);
  }
  if (keyword) {
    conditions.push('(title LIKE ? OR parent_topic LIKE ? OR section LIKE ? OR summary LIKE ? OR mnemonics LIKE ? OR pitfalls LIKE ? OR key_terms_json LIKE ?)');
    const like = `%${keyword}%`;
    params.push(like, like, like, like, like, like, like);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM knowledge_points ${where} ORDER BY weight DESC, importance DESC, id ASC LIMIT 2000`)
    .all(...params) as Record<string, unknown>[];

  return c.json({ items: rows.map(mapKnowledgeRow) });
});

// -------------------- Stats & Review --------------------
app.get('/api/stats', requireAuth, (c) => {
  const user = c.get('user');
  const overview = db
    .prepare(`
      SELECT
        COUNT(*) as total_attempts,
        SUM(CASE WHEN is_correct = 1 THEN 1 ELSE 0 END) as correct_attempts,
        ROUND(AVG(score), 1) as avg_score
      FROM user_attempts
      WHERE user_id = ?
    `)
    .get(user.id) as { total_attempts: number; correct_attempts: number | null; avg_score: number | null };

  const masteryRow = db
    .prepare(`
      SELECT
        COUNT(*) as touched,
        SUM(CASE WHEN mastery >= 2 THEN 1 ELSE 0 END) as mastered,
        SUM(CASE WHEN wrong_count > 0 THEN 1 ELSE 0 END) as wrong_total,
        SUM(CASE WHEN is_bookmarked = 1 THEN 1 ELSE 0 END) as bookmarked_total
      FROM user_question_stats
      WHERE user_id = ?
    `)
    .get(user.id) as {
    touched: number;
    mastered: number | null;
    wrong_total: number | null;
    bookmarked_total: number | null;
  };

  const chapterProgress = db
    .prepare(`
      SELECT q.chapter,
        COUNT(q.id) as total,
        SUM(CASE WHEN COALESCE(s.attempts, 0) > 0 THEN 1 ELSE 0 END) as practiced,
        SUM(CASE WHEN COALESCE(s.mastery, 0) >= 2 THEN 1 ELSE 0 END) as mastered,
        SUM(CASE WHEN COALESCE(s.wrong_count, 0) > 0 THEN 1 ELSE 0 END) as wrong
      FROM questions q
      LEFT JOIN user_question_stats s ON s.question_id = q.id AND s.user_id = ?
      GROUP BY q.chapter
    `)
    .all(user.id) as Array<{ chapter: string; total: number; practiced: number; mastered: number; wrong: number }>;

  const orderMap = new Map(CHAPTER_ORDER.map((name, i) => [name, i]));
  chapterProgress.sort((a, b) => (orderMap.get(a.chapter) ?? 99) - (orderMap.get(b.chapter) ?? 99));

  const recent = db
    .prepare(`
      SELECT id, question_id, question_type, chapter, prompt_snapshot, is_correct, score, mode, created_at
      FROM user_attempts
      WHERE user_id = ?
      ORDER BY id DESC
      LIMIT 20
    `)
    .all(user.id);

  return c.json({
    overview: {
      totalAttempts: Number(overview.total_attempts || 0),
      correctAttempts: Number(overview.correct_attempts || 0),
      accuracy:
        overview.total_attempts > 0
          ? Math.round((Number(overview.correct_attempts || 0) / overview.total_attempts) * 100)
          : 0,
      avgScore: Number(overview.avg_score || 0),
      touchedQuestions: Number(masteryRow.touched || 0),
      masteredQuestions: Number(masteryRow.mastered || 0),
      wrongQuestions: Number(masteryRow.wrong_total || 0),
      bookmarkedQuestions: Number(masteryRow.bookmarked_total || 0),
    },
    chapterProgress,
    recent,
  });
});

// -------------------- AI Settings & Persistent Memory --------------------
function serializeAiConfigForClient(cfg: AiConfig | null) {
  if (!cfg) return null;
  const cacheActive =
    cfg.provider_type === 'gemini' &&
    Boolean(cfg.gemini_cache_name) &&
    Boolean(cfg.gemini_cache_expires_at) &&
    new Date(cfg.gemini_cache_expires_at).getTime() > Date.now();
  return {
    scope: cfg.scope,
    provider_type: cfg.provider_type,
    base_url: cfg.base_url,
    has_api_key: Boolean(cfg.api_key),
    api_key_masked: maskApiKey(cfg.api_key),
    model: cfg.model,
    cache_mode: cfg.cache_mode,
    gemini_cache_name: cfg.gemini_cache_name,
    gemini_cache_expires_at: cfg.gemini_cache_expires_at,
    gemini_cache_scope: cfg.gemini_cache_scope,
    gemini_cache_tokens: cfg.gemini_cache_tokens,
    gemini_cache_active: cacheActive,
    updated_at: cfg.updated_at || '',
  };
}

app.get('/api/ai/settings', requireAuth, (c) => {
  const user = c.get('user');
  const personal = getAiConfigByScope(`user:${user.id}`);
  const global = getAiConfigByScope('global');
  const effective = getEffectiveAiConfig(user.id);
  const corpusStats = getKnowledgeCorpusStats();

  return c.json({
    personal: serializeAiConfigForClient(personal),
    global: user.role === 'admin' ? serializeAiConfigForClient(global) : global ? { has_api_key: Boolean(global.api_key), provider_type: global.provider_type, model: global.model, cache_mode: global.cache_mode, gemini_cache_active: Boolean(global.gemini_cache_name && global.gemini_cache_expires_at && new Date(global.gemini_cache_expires_at).getTime() > Date.now()) } : null,
    effectiveSource: effective.sourceScope,
    corpusStats,
  });
});

app.put('/api/ai/settings', requireAuth, async (c) => {
  const user = c.get('user');
  const body = (await c.req.json().catch(() => ({}))) as Partial<AiConfig> & { target?: 'personal' | 'global' };
  const target = body.target === 'global' ? 'global' : 'personal';

  if (target === 'global' && user.role !== 'admin') {
    return c.json({ error: '仅管理员可修改全局 AI 配置' }, 403);
  }

  const scope = target === 'global' ? 'global' : `user:${user.id}`;
  const saved = saveAiConfig(scope, {
    provider_type: body.provider_type,
    base_url: body.base_url,
    api_key: body.api_key,
    model: body.model,
    cache_mode: body.cache_mode,
  });

  return c.json({ config: serializeAiConfigForClient(saved) });
});

app.post('/api/ai/test', requireAuth, async (c) => {
  const user = c.get('user');
  const body = (await c.req.json().catch(() => ({}))) as { target?: 'personal' | 'global' };
  const cfg =
    body.target === 'global' && user.role === 'admin'
      ? getAiConfigByScope('global')
      : body.target === 'personal'
        ? getAiConfigByScope(`user:${user.id}`)
        : getEffectiveAiConfig(user.id).config;

  if (!cfg || !cfg.api_key) {
    return c.json({ error: '请先保存 API Key 后再测试连接' }, 400);
  }

  try {
    const result = await testAiConnection(cfg);
    return c.json(result);
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : '连接测试失败' }, 400);
  }
});

app.post('/api/ai/gemini-cache', requireAuth, async (c) => {
  const user = c.get('user');
  const body = (await c.req.json().catch(() => ({}))) as {
    target?: 'personal' | 'global';
    scope?: string;
    ttlSeconds?: number;
  };
  const targetScope = body.target === 'global' && user.role === 'admin' ? 'global' : `user:${user.id}`;
  const cfg = getAiConfigByScope(targetScope);
  if (!cfg || cfg.provider_type !== 'gemini' || !cfg.api_key) {
    return c.json({ error: '请先将 AI 类型设为 Gemini 原生接口并保存 API Key' }, 400);
  }

  try {
    const res = await createGeminiContextCache(cfg, body.scope || 'all', Number(body.ttlSeconds || 3600));
    return c.json({ ok: true, ...res });
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : '创建 Gemini 缓存失败' }, 400);
  }
});

app.patch('/api/ai/gemini-cache', requireAuth, async (c) => {
  const user = c.get('user');
  const body = (await c.req.json().catch(() => ({}))) as { target?: 'personal' | 'global'; ttlSeconds?: number };
  const targetScope = body.target === 'global' && user.role === 'admin' ? 'global' : `user:${user.id}`;
  const cfg = getAiConfigByScope(targetScope);
  if (!cfg) return c.json({ error: '未找到 AI 配置' }, 404);

  try {
    const res = await renewGeminiContextCache(cfg, Number(body.ttlSeconds || 3600));
    return c.json({ ok: true, ...res });
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : '续期失败' }, 400);
  }
});

app.delete('/api/ai/gemini-cache', requireAuth, async (c) => {
  const user = c.get('user');
  const target = c.req.query('target') === 'global' && user.role === 'admin' ? 'global' : `user:${user.id}`;
  const cfg = getAiConfigByScope(target);
  if (cfg) await deleteGeminiContextCache(cfg);
  return c.json({ ok: true });
});

app.post('/api/ai/generate', requireAuth, async (c) => {
  const user = c.get('user');
  const { config, sourceScope } = getEffectiveAiConfig(user.id);
  if (sourceScope === 'none') {
    return c.json({ error: '尚未配置可用的 AI 模型。请在「AI 配置」中填写您自己的 API Key，或等待管理员配置全局模型。' }, 400);
  }

  const body = (await c.req.json().catch(() => ({}))) as {
    chapter?: string;
    type?: 'cloze' | 'recitation' | 'mixed';
    count?: number;
    knowledgeId?: number;
    highPriorityOnly?: boolean;
    customFocus?: string;
  };

  try {
    const res = await generateAiQuestions(config, body);
    return c.json({ ...res, configSource: sourceScope });
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'AI 出题失败' }, 500);
  }
});

app.post('/api/ai/grade', requireAuth, async (c) => {
  const user = c.get('user');
  const { config, sourceScope } = getEffectiveAiConfig(user.id);
  if (sourceScope === 'none') {
    return c.json({ error: '尚未配置可用的 AI 模型，暂无法使用 AI 批改（您可直接对照采分点自评）' }, 400);
  }

  const body = (await c.req.json().catch(() => ({}))) as {
    prompt?: string;
    answer_points?: string[];
    full_answer?: string;
    userAnswer?: string;
  };

  if (!body.userAnswer || !body.userAnswer.trim()) {
    return c.json({ error: '请先输入您的默写内容' }, 400);
  }

  try {
    const result = await gradeRecitationWithAi(
      config,
      {
        prompt: String(body.prompt || ''),
        answer_points: Array.isArray(body.answer_points) ? body.answer_points.map(String) : [],
        full_answer: String(body.full_answer || ''),
      },
      body.userAnswer.trim(),
    );
    return c.json(result);
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'AI 批改失败' }, 500);
  }
});

// -------------------- Admin Panel (Invites, Users, Bank) --------------------
app.get('/api/admin/invites', requireAdmin, (c) => {
  const rows = db
    .prepare(`
      SELECT ic.*, u.username as creator_username
      FROM invite_codes ic
      LEFT JOIN users u ON u.id = ic.created_by
      ORDER BY ic.id DESC
    `)
    .all();
  return c.json({ invites: rows });
});

app.post('/api/admin/invites', requireAdmin, async (c) => {
  const user = c.get('user');
  const body = (await c.req.json().catch(() => ({}))) as {
    code?: string;
    note?: string;
    maxUses?: number;
    count?: number;
    expiresInDays?: number;
  };

  const maxUses = Math.max(1, Math.min(1000, Number(body.maxUses || 1)));
  const count = Math.max(1, Math.min(20, Number(body.count || 1)));
  const note = String(body.note || '').trim();
  const expiresAt =
    body.expiresInDays && Number(body.expiresInDays) > 0
      ? new Date(Date.now() + Number(body.expiresInDays) * 86400_000).toISOString()
      : null;

  const created: string[] = [];
  const stmt = db.prepare(`
    INSERT INTO invite_codes (code, note, max_uses, used_count, is_active, expires_at, created_by)
    VALUES (?, ?, ?, 0, 1, ?, ?)
  `);

  for (let i = 0; i < count; i++) {
    const custom = count === 1 && body.code ? body.code.trim().toUpperCase() : '';
    const code = custom || `JLU-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    try {
      stmt.run(code, note, maxUses, expiresAt, user.id);
      created.push(code);
    } catch {
      if (custom) return c.json({ error: `邀请码 ${custom} 已存在` }, 409);
    }
  }

  return c.json({ created }, 201);
});

app.patch('/api/admin/invites/:id', requireAdmin, async (c) => {
  const id = Number(c.req.param('id'));
  const body = (await c.req.json().catch(() => ({}))) as { is_active?: boolean; max_uses?: number; note?: string };
  if (typeof body.is_active === 'boolean') {
    db.prepare(`UPDATE invite_codes SET is_active = ? WHERE id = ?`).run(body.is_active ? 1 : 0, id);
  }
  if (typeof body.max_uses === 'number') {
    db.prepare(`UPDATE invite_codes SET max_uses = ? WHERE id = ?`).run(Math.max(1, body.max_uses), id);
  }
  if (typeof body.note === 'string') {
    db.prepare(`UPDATE invite_codes SET note = ? WHERE id = ?`).run(body.note.trim(), id);
  }
  return c.json({ ok: true });
});

app.delete('/api/admin/invites/:id', requireAdmin, (c) => {
  const id = Number(c.req.param('id'));
  db.prepare(`DELETE FROM invite_codes WHERE id = ?`).run(id);
  return c.json({ ok: true });
});

app.get('/api/admin/users', requireAdmin, (c) => {
  const rows = db
    .prepare(`
      SELECT u.id, u.username, u.display_name, u.role, u.invite_code_used, u.created_at,
        (SELECT COUNT(*) FROM user_attempts a WHERE a.user_id = u.id) as attempt_count
      FROM users u
      ORDER BY u.id ASC
    `)
    .all();
  return c.json({ users: rows });
});

app.patch('/api/admin/users/:id/role', requireAdmin, async (c) => {
  const current = c.get('user');
  const id = Number(c.req.param('id'));
  if (id === current.id) {
    return c.json({ error: '不能修改自己的管理员角色' }, 400);
  }
  const body = (await c.req.json().catch(() => ({}))) as { role?: 'admin' | 'user' };
  const role = body.role === 'admin' ? 'admin' : 'user';
  db.prepare(`UPDATE users SET role = ? WHERE id = ?`).run(role, id);
  return c.json({ ok: true });
});

app.delete('/api/admin/questions/:id', requireAdmin, (c) => {
  const id = Number(c.req.param('id'));
  db.prepare(`DELETE FROM questions WHERE id = ?`).run(id);
  return c.json({ ok: true });
});

// -------------------- Static Frontend & SPA Fallback --------------------
const clientDist = path.resolve('dist/client');
if (fs.existsSync(clientDist)) {
  app.use('/assets/*', serveStatic({ root: './dist/client' }));
  app.use('/favicon.svg', serveStatic({ root: './dist/client' }));
  app.get('*', (c) => {
    if (c.req.path.startsWith('/api/')) {
      return c.json({ error: 'API route not found' }, 404);
    }
    const html = fs.readFileSync(path.join(clientDist, 'index.html'), 'utf-8');
    return c.html(html);
  });
}

const port = Number(process.env.PORT || 3000);
serve({ fetch: app.fetch, port }, (info) => {
  console.log(`[server] Marks-site-for-JLU running at http://localhost:${info.port}`);
});
