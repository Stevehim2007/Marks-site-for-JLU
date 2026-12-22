import crypto from 'node:crypto';
import type { Context, Next } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import { db } from './db.js';

export interface AuthUser {
  id: number;
  username: string;
  display_name: string;
  role: 'admin' | 'user';
  invite_code_used: string | null;
  wrong_clear_threshold: number;
  created_at: string;
}

const SESSION_COOKIE = 'marx_session';
const SESSION_DAYS = 14;

export function createSession(c: Context, userId: number): string {
  const token = crypto.randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000).toISOString();
  db.prepare(`INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)`).run(token, userId, expires);

  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'Lax',
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60,
    secure: process.env.COOKIE_SECURE === 'true',
  });
  return token;
}

export function clearSession(c: Context): void {
  const token = extractToken(c);
  if (token) {
    db.prepare(`DELETE FROM sessions WHERE token = ?`).run(token);
  }
  deleteCookie(c, SESSION_COOKIE, { path: '/' });
}

export function extractToken(c: Context): string | null {
  const cookieToken = getCookie(c, SESSION_COOKIE);
  if (cookieToken) return cookieToken;
  const auth = c.req.header('authorization');
  if (auth && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return null;
}

export function getUserFromContext(c: Context): AuthUser | null {
  const token = extractToken(c);
  if (!token) return null;

  const row = db.prepare(`
    SELECT u.id, u.username, u.display_name, u.role, u.invite_code_used, u.wrong_clear_threshold, u.created_at, s.expires_at
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token = ?
    LIMIT 1
  `).get(token) as (AuthUser & { expires_at: string }) | undefined;

  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare(`DELETE FROM sessions WHERE token = ?`).run(token);
    return null;
  }

  return {
    id: Number(row.id),
    username: row.username,
    display_name: row.display_name,
    role: row.role === 'admin' ? 'admin' : 'user',
    invite_code_used: row.invite_code_used,
    wrong_clear_threshold: Number(row.wrong_clear_threshold ?? 2),
    created_at: row.created_at,
  };
}

export async function requireAuth(c: Context, next: Next): Promise<Response | void> {
  const user = getUserFromContext(c);
  if (!user) {
    return c.json({ error: '请先登录账号' }, 401);
  }
  c.set('user', user);
  await next();
}

export async function requireAdmin(c: Context, next: Next): Promise<Response | void> {
  const user = getUserFromContext(c);
  if (!user) {
    return c.json({ error: '请先登录账号' }, 401);
  }
  if (user.role !== 'admin') {
    return c.json({ error: '需要管理员权限' }, 403);
  }
  c.set('user', user);
  await next();
}
