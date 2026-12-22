import React, { useState } from 'react';
import { BookOpen, KeyRound, Lock, Sparkles, UserCheck, UserPlus } from 'lucide-react';
import { api, ApiError } from '../api';
import type { User } from '../types';
import {
  AnimatedShinyText,
  BlurFade,
  BorderBeam,
  DotPattern,
  MagicCard,
  MagicTabs,
  ShimmerButton,
} from './magicui';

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
    <div className="relative min-h-screen flex flex-col lg:flex-row bg-neutral-50 overflow-hidden">
      <DotPattern
        width={22}
        height={22}
        cr={1}
        className="fill-neutral-400/35 [mask-image:radial-gradient(650px_circle_at_30%_30%,white,transparent)]"
      />

      {/* Left Magic UI Hero Column */}
      <div className="relative z-10 lg:w-1/2 p-8 lg:p-14 flex flex-col justify-between">
        <div>
          <BlurFade delay={0}>
            <div className="inline-flex items-center rounded-full border border-neutral-200/90 bg-white/90 px-3 py-1 text-xs shadow-xs backdrop-blur-sm mb-7">
              <AnimatedShinyText className="font-mono text-[11px] font-medium">
                <Sparkles className="w-3 h-3 text-amber-500" />
                JLU · 马克思主义基本原理 · 真题加权题库
              </AnimatedShinyText>
            </div>
          </BlurFade>

          <BlurFade delay={0.06}>
            <h1 className="text-3xl lg:text-5xl font-bold tracking-tight text-neutral-950 leading-[1.15]">
              吉大马原
              <span className="block bg-gradient-to-r from-neutral-950 via-rose-700 to-amber-600 bg-clip-text text-transparent">
                智能抽背系统
              </span>
            </h1>
          </BlurFade>

          <BlurFade delay={0.12}>
            <p className="mt-5 text-neutral-600 text-sm sm:text-base leading-relaxed max-w-lg">
              融合《马原-吉井》历年真题考频与《马原-学小帮》全章精讲、655 道真题/模拟题加权出处与巧记口诀，支持句内填空、要点默写与 AI 持久记忆实时出题。
            </p>
          </BlurFade>
        </div>

        <BlurFade delay={0.18} className="mt-10 grid sm:grid-cols-2 gap-3.5">
          <MagicCard className="p-4" gradientFrom="#f43f5e" gradientTo="#f59e0b">
            <div className="flex items-center gap-2 font-semibold text-neutral-900 text-sm">
              <BookOpen className="w-4 h-4 text-rose-600" />
              双题型加权抽背
            </div>
            <p className="mt-1.5 text-xs text-neutral-500 leading-relaxed">
              真题 ×1.5 / 大题 ×2 加权排序，高频考点与原题出处悬浮即查。
            </p>
          </MagicCard>
          <MagicCard className="p-4" gradientFrom="#f59e0b" gradientTo="#f43f5e">
            <div className="flex items-center gap-2 font-semibold text-neutral-900 text-sm">
              <Sparkles className="w-4 h-4 text-amber-500" />
              AI 持久记忆出题
            </div>
            <p className="mt-1.5 text-xs text-neutral-500 leading-relaxed">
              本地知识库精准切片 + 前缀缓存 + Gemini 云端持久缓存，支持逐点语义批改。
            </p>
          </MagicCard>
        </BlurFade>
      </div>

      {/* Right Auth Card with Magic UI BorderBeam */}
      <div className="relative z-10 lg:w-1/2 flex items-center justify-center p-6 sm:p-12">
        <BlurFade delay={0.1} className="w-full max-w-md">
          <div className="relative overflow-hidden rounded-2xl border border-neutral-200/90 bg-white/95 backdrop-blur-md shadow-[0_8px_30px_rgba(0,0,0,0.04)] p-7 sm:p-8">
            <BorderBeam size={110} duration={9} colorFrom="#f59e0b" colorTo="#e11d48" />

            <div className="mb-6 flex justify-center">
              <MagicTabs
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
                layoutPrefix="magic-auth-mode"
              />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">用户名</label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="请输入用户名（2~24位）"
                  className="w-full rounded-xl magic-input px-3.5 py-2.5 text-sm"
                />
              </div>

              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">昵称（可选）</label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="用于在个人主页显示"
                    className="w-full rounded-xl magic-input px-3.5 py-2.5 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">密码</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-neutral-400 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? '请设置至少 6 位密码' : '请输入密码'}
                    className="w-full rounded-xl magic-input pl-10 pr-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    邀请码 <span className="text-rose-600">*</span>
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-neutral-400 absolute left-3.5 top-3" />
                    <input
                      type="text"
                      required
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                      placeholder="向管理员获取的邀请码，如 JLU-XXXX"
                      className="w-full rounded-xl magic-input pl-10 pr-3.5 py-2.5 text-sm font-mono uppercase tracking-wider"
                    />
                  </div>
                </div>
              )}

              {error && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
                  {error}
                </div>
              )}

              <ShimmerButton type="submit" disabled={loading} className="w-full py-2.5">
                {loading ? '请稍候...' : mode === 'login' ? '立即登录' : '验证邀请码并注册'}
              </ShimmerButton>
            </form>

            <p className="mt-5 text-[11px] text-neutral-400 text-center leading-relaxed">
              本站点实行邀请制注册，请向管理员获取有效邀请码。
            </p>
          </div>
        </BlurFade>
      </div>
    </div>
  );
};
