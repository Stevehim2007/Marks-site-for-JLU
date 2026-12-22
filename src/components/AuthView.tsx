import React, { useState } from 'react';
import { BookOpen, KeyRound, Lock, Sparkles, UserCheck, UserPlus } from 'lucide-react';
import { api, ApiError } from '../api';
import type { User } from '../types';
import {
  AnimatedShinyText,
  AuroraBackdrop,
  BlurFade,
  BorderBeam,
  MagicTabs,
  Marquee,
  ShimmerButton,
} from './magicui';

interface Props {
  onSuccess: (user: User) => void;
}

const MARQUEE_ROW_1 = [
  '使用价值与价值二重性 · 权重 +8.5',
  '剩余价值转化为利润 · 权重 +8',
  '意识的能动作用 · 真题大题 ×2',
  '真理尺度与价值尺度统一 · 权重 +6.5',
  '量变与质变辩证关系 · 权重 +5.5',
  '资本积累与有机构成 · 权重 +6',
];

const MARQUEE_ROW_2 = [
  '实践是检验真理的唯一标准',
  '社会存在决定社会意识',
  '矛盾的普遍性与特殊性',
  '生产关系一定要适合生产力状况',
  '具体劳动与抽象劳动',
  '两个必然与两个决不会',
];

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
    <div className="relative min-h-screen flex flex-col lg:flex-row bg-[#f8f7f5] overflow-hidden">
      <AuroraBackdrop />

      {/* Left Flowing Editorial Hero */}
      <div className="relative z-10 lg:w-[54%] p-8 lg:p-14 flex flex-col justify-between">
        <div>
          <BlurFade delay={0}>
            <div className="inline-flex items-center rounded-full glass-dock px-3.5 py-1.5 text-xs mb-8">
              <AnimatedShinyText className="font-mono text-[11px] font-medium">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                JLU · 马克思主义基本原理 · 655 题真题加权
              </AnimatedShinyText>
            </div>
          </BlurFade>

          <BlurFade delay={0.07}>
            <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-bold tracking-tight text-neutral-950 leading-[1.12]">
              让马原背诵
              <span className="block mt-1 bg-gradient-to-r from-neutral-950 via-rose-600 to-amber-500 bg-clip-text text-transparent">
                流动且直击真题
              </span>
            </h1>
          </BlurFade>

          <BlurFade delay={0.14}>
            <p className="mt-5 text-neutral-600 text-sm sm:text-base leading-relaxed max-w-lg">
              融合《马原-吉井》历年真题考频与《马原-学小帮》全章精讲、真题页码出处与巧记口诀，结合 AI 持久记忆实时出题与逐点语义批改。
            </p>
          </BlurFade>
        </div>

        {/* Flowing Dual-Row Magic UI Marquee */}
        <BlurFade delay={0.2} className="mt-10 space-y-3">
          <div className="text-[11px] font-mono uppercase tracking-widest text-neutral-400">
            LIVE WEIGHTED CONCEPTS · 实时加权高频考点流
          </div>
          <Marquee duration="32s">
            {MARQUEE_ROW_1.map((item) => (
              <div
                key={item}
                className="glass-dock rounded-full px-4 py-2 text-xs font-medium text-neutral-800 whitespace-nowrap flex items-center gap-2"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                {item}
              </div>
            ))}
          </Marquee>
          <Marquee reverse duration="38s">
            {MARQUEE_ROW_2.map((item) => (
              <div
                key={item}
                className="glass-dock rounded-full px-4 py-2 text-xs font-medium text-neutral-600 whitespace-nowrap flex items-center gap-2"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                {item}
              </div>
            ))}
          </Marquee>

          <div className="grid sm:grid-cols-2 gap-3 pt-4">
            <div className="glass-panel rounded-2xl p-4">
              <div className="flex items-center gap-2 font-semibold text-neutral-900 text-sm">
                <BookOpen className="w-4 h-4 text-rose-600" />
                真题 ×1.5 · 大题 ×2 加权
              </div>
              <p className="mt-1 text-xs text-neutral-500 leading-relaxed">
                3,669 道标准填空/默写题，高频考点优先抽测，悬停即看原题出处。
              </p>
            </div>
            <div className="glass-panel rounded-2xl p-4">
              <div className="flex items-center gap-2 font-semibold text-neutral-900 text-sm">
                <Sparkles className="w-4 h-4 text-amber-500" />
                AI 持久记忆 & 语义批改
              </div>
              <p className="mt-1 text-xs text-neutral-500 leading-relaxed">
                本地知识库精准切片 + 前缀缓存 + Gemini 云端持久上下文缓存。
              </p>
            </div>
          </div>
        </BlurFade>
      </div>

      {/* Right Floating Glass Auth Card with Dual BorderBeam */}
      <div className="relative z-10 lg:w-[46%] flex items-center justify-center p-6 sm:p-12">
        <BlurFade delay={0.12} className="w-full max-w-md">
          <div className="relative overflow-hidden rounded-3xl glass-panel p-7 sm:p-9">
            <BorderBeam size={160} duration={8} colorFrom="#f59e0b" colorMid="#e11d48" colorTo="#6366f1" />
            <BorderBeam size={160} duration={8} delay={4} colorFrom="#6366f1" colorMid="#e11d48" colorTo="#f59e0b" />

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
                darkIndicator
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
                  className="w-full rounded-2xl magic-input px-4 py-2.5 text-sm"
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
                    className="w-full rounded-2xl magic-input px-4 py-2.5 text-sm"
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
                    className="w-full rounded-2xl magic-input pl-10 pr-4 py-2.5 text-sm"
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
                      className="w-full rounded-2xl magic-input pl-10 pr-4 py-2.5 text-sm font-mono uppercase tracking-wider"
                    />
                  </div>
                </div>
              )}

              {error && (
                <div className="rounded-2xl bg-rose-50/90 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
                  {error}
                </div>
              )}

              <ShimmerButton type="submit" disabled={loading} className="w-full py-3">
                {loading ? '请稍候...' : mode === 'login' ? '进入抽背工作室' : '验证邀请码并注册'}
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
