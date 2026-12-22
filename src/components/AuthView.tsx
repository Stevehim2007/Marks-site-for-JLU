import React, { useState } from 'react';
import { BookOpen, KeyRound, Lock, Sparkles, UserCheck, UserPlus } from 'lucide-react';
import { api, ApiError } from '../api';
import type { User } from '../types';
import { AnimatedTabs, BorderTrail, Spotlight, TextEffect } from './motion-primitives';

interface Props {
  onSuccess: (user: User) => void;
}

export const AuthView: React.FC<Props> = ({ onSuccess }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        mode === 'login'
          ? { username, password }
          : { username, password, displayName: displayName || username, inviteCode };
      const res = await api<{ user: User }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '操作失败，请重试');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-zinc-50">
      {/* Left Minimalist Editorial Panel */}
      <div className="relative lg:w-1/2 bg-zinc-950 text-zinc-100 p-8 lg:p-14 flex flex-col justify-between overflow-hidden">
        <div className="relative z-10">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-[11px] font-mono tracking-wider text-zinc-400 mb-8">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
            JLU · MARXISM REVIEW SYSTEM
          </div>
          <TextEffect as="h1" className="text-3xl lg:text-4xl font-semibold tracking-tight text-white leading-tight">
            吉大马原智能抽背系统
          </TextEffect>
          <TextEffect as="p" delay={0.08} className="mt-4 text-zinc-400 text-sm sm:text-base leading-relaxed max-w-lg">
            完整融合《马原-吉井》历年真题考频与《马原-学小帮》全章精讲、真题加权出处与巧记口诀，支持句内填空抽测、多要点默写与 AI 持久记忆实时出题。
          </TextEffect>
        </div>

        <div className="relative z-10 mt-10 grid sm:grid-cols-2 gap-3.5">
          <div className="relative overflow-hidden rounded-xl bg-zinc-900/80 border border-zinc-800/90 p-4">
            <Spotlight className="from-white/[0.06] via-white/[0.02] to-transparent" size={180} />
            <div className="flex items-center gap-2 font-medium text-zinc-100 text-sm">
              <BookOpen className="w-4 h-4 text-zinc-400" />
              双题型加权抽背
            </div>
            <p className="mt-1.5 text-xs text-zinc-400 leading-relaxed">
              内置真题与学小帮 655 题加权考频与原题出处标记，高频核心原理优先抽测。
            </p>
          </div>
          <div className="relative overflow-hidden rounded-xl bg-zinc-900/80 border border-zinc-800/90 p-4">
            <Spotlight className="from-white/[0.06] via-white/[0.02] to-transparent" size={180} />
            <div className="flex items-center gap-2 font-medium text-zinc-100 text-sm">
              <Sparkles className="w-4 h-4 text-zinc-400" />
              AI 持久记忆出题与批改
            </div>
            <p className="mt-1.5 text-xs text-zinc-400 leading-relaxed">
              无需反复上传教材：支持本地知识库精准切片、前缀缓存与 Gemini 持久上下文缓存。
            </p>
          </div>
        </div>
      </div>

      {/* Right Auth Card */}
      <div className="lg:w-1/2 flex items-center justify-center p-6 sm:p-12 bg-zinc-50">
        <div className="relative overflow-hidden w-full max-w-md bg-white rounded-2xl border border-zinc-200/85 shadow-[0_1px_3px_rgba(0,0,0,0.04)] p-7 sm:p-8">
          <BorderTrail className="bg-gradient-to-l from-zinc-900/50 via-zinc-400/30 to-transparent" size={76} duration={8} />

          <div className="mb-6 flex justify-center">
            <AnimatedTabs
              items={[
                { id: 'login', label: '账号登录', icon: <UserCheck className="w-3.5 h-3.5" /> },
                { id: 'register', label: '邀请码注册', icon: <UserPlus className="w-3.5 h-3.5" /> },
              ]}
              activeId={mode}
              onChange={(m) => {
                setMode(m);
                setError('');
              }}
              className="w-full"
              itemClassName="flex-1 py-2"
              layoutPrefix="auth-mode"
            />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">用户名</label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="请输入用户名（2~24位）"
                className="w-full rounded-xl mp-input px-3.5 py-2.5 text-sm"
              />
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">昵称（可选）</label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="用于在个人主页显示"
                  className="w-full rounded-xl mp-input px-3.5 py-2.5 text-sm"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">密码</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? '请设置至少 6 位密码' : '请输入密码'}
                  className="w-full rounded-xl mp-input pl-10 pr-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  邀请码 <span className="text-rose-600">*</span>
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                    placeholder="向管理员获取的邀请码，如 JLU-XXXX"
                    className="w-full rounded-xl mp-input pl-10 pr-3.5 py-2.5 text-sm font-mono uppercase tracking-wider"
                  />
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 disabled:opacity-60 text-white font-medium text-sm transition cursor-pointer"
            >
              {loading ? '请稍候...' : mode === 'login' ? '立即登录' : '验证邀请码并注册'}
            </button>
          </form>

          <p className="mt-5 text-[11px] text-zinc-400 text-center leading-relaxed">
            本站点实行邀请制注册，请向管理员获取有效邀请码。
          </p>
        </div>
      </div>
    </div>
  );
};
