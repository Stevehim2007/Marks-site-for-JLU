import React, { useState } from 'react';
import { BookOpen, KeyRound, Lock, Sparkles, UserCheck, UserPlus } from 'lucide-react';
import { api, ApiError } from '../api';
import type { User } from '../types';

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
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Left Scholarly Hero */}
      <div className="lg:w-1/2 bg-gradient-to-br from-[#7F1D1D] via-[#991B1B] to-[#450A0A] text-red-50 p-8 lg:p-14 flex flex-col justify-between">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-xs tracking-wider uppercase mb-6">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            JLU · 马克思主义基本原理
          </div>
          <h1 className="text-3xl lg:text-4xl font-bold tracking-tight leading-tight">
            吉大马原智能抽背系统
          </h1>
          <p className="mt-4 text-red-100/85 text-base leading-relaxed max-w-lg">
            完整融合《马原-吉井》历年真题考点频次与《马原-学小帮》全章精讲、巧记口诀与易错提醒，支持随机填空抽测、整条原理默写与 AI 持久记忆实时出题。
          </p>
        </div>

        <div className="mt-10 grid sm:grid-cols-2 gap-4">
          <div className="rounded-xl bg-white/10 border border-white/15 p-4 backdrop-blur-sm">
            <div className="flex items-center gap-2 font-semibold text-amber-200 text-sm">
              <BookOpen className="w-4 h-4" />
              双题型沉浸抽背
            </div>
            <p className="mt-1.5 text-xs text-red-100/80 leading-relaxed">
              关键术语句内填空 + 多要点原理完整默写，覆盖导论至第七章全考点与高频论述专题。
            </p>
          </div>
          <div className="rounded-xl bg-white/10 border border-white/15 p-4 backdrop-blur-sm">
            <div className="flex items-center gap-2 font-semibold text-amber-200 text-sm">
              <Sparkles className="w-4 h-4" />
              AI 持久记忆出题 & 批改
            </div>
            <p className="mt-1.5 text-xs text-red-100/80 leading-relaxed">
              无需反复上传教材：支持本地知识库精准切片 + Gemini 持久上下文缓存 + 默写逐点语义批改。
            </p>
          </div>
        </div>
      </div>

      {/* Right Auth Card */}
      <div className="lg:w-1/2 flex items-center justify-center p-6 sm:p-12 bg-[#FAF8F5]">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-stone-200/80 p-7 sm:p-8">
          <div className="flex rounded-xl bg-stone-100 p-1 mb-6">
            <button
              type="button"
              onClick={() => { setMode('login'); setError(''); }}
              className={`flex-1 py-2 text-sm font-medium rounded-lg flex items-center justify-center gap-1.5 transition ${
                mode === 'login' ? 'bg-white text-red-800 shadow-xs' : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <UserCheck className="w-4 h-4" />
              账号登录
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setError(''); }}
              className={`flex-1 py-2 text-sm font-medium rounded-lg flex items-center justify-center gap-1.5 transition ${
                mode === 'register' ? 'bg-white text-red-800 shadow-xs' : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              邀请码注册
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1.5">用户名</label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="请输入用户名（2~24位）"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-red-700 focus:ring-2 focus:ring-red-100 outline-none"
              />
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-sm font-medium text-stone-700 mb-1.5">昵称（可选）</label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="用于在个人主页显示"
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-red-700 focus:ring-2 focus:ring-red-100 outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1.5">密码</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? '请设置至少 6 位密码' : '请输入密码'}
                  className="w-full rounded-xl border border-stone-300 pl-10 pr-3.5 py-2.5 text-sm focus:border-red-700 focus:ring-2 focus:ring-red-100 outline-none"
                />
              </div>
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-sm font-medium text-stone-700 mb-1.5">
                  邀请码 <span className="text-red-600">*</span>
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                    placeholder="向管理员获取的邀请码，如 JLU-XXXX"
                    className="w-full rounded-xl border border-stone-300 pl-10 pr-3.5 py-2.5 text-sm font-mono uppercase tracking-wider focus:border-red-700 focus:ring-2 focus:ring-red-100 outline-none"
                  />
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-red-800 hover:bg-red-900 disabled:opacity-60 text-white font-medium text-sm shadow-xs transition cursor-pointer"
            >
              {loading ? '请稍候...' : mode === 'login' ? '立即登录' : '验证邀请码并注册'}
            </button>
          </form>

          <p className="mt-5 text-xs text-stone-500 text-center leading-relaxed">
            本站点实行邀请制注册，请向管理员获取有效邀请码。
          </p>
        </div>
      </div>
    </div>
  );
};
