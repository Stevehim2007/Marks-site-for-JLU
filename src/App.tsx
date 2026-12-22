import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Cpu,
  LogOut,
  Settings,
  Shield,
  Shuffle,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { api, ApiError } from './api';
import type { KnowledgeItem, MetaResponse, User } from './types';
import { AuthView } from './components/AuthView';
import { PracticeView } from './components/PracticeView';
import { KnowledgeView } from './components/KnowledgeView';
import { StatsView } from './components/StatsView';
import { AiSettingsView } from './components/AiSettingsView';
import { AdminView } from './components/AdminView';
import {
  AuroraBackdrop,
  MagicModalBackdrop,
  MagicTabs,
  ShimmerButton,
} from './components/magicui';

type Tab = 'practice' | 'knowledge' | 'stats' | 'ai' | 'admin';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [meta, setMeta] = useState<MetaResponse>({
    chapters: [],
    totals: { questions: 0, cloze: 0, recitation: 0, knowledgePoints: 0 },
  });
  const [tab, setTab] = useState<Tab>('practice');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [thresholdDraft, setThresholdDraft] = useState(2);
  const [settingsMsg, setSettingsMsg] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [practiceJump, setPracticeJump] = useState<{
    mode?: 'bank' | 'ai';
    chapter?: string;
    priority?: string;
    knowledgeId?: number;
    knowledgeTitle?: string;
  } | null>(null);

  async function loadMeta() {
    try {
      const m = await api<MetaResponse>('/api/meta');
      setMeta(m);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    void api<{ user: User | null }>('/api/auth/me')
      .then((res) => {
        setUser(res.user);
        if (res.user) void loadMeta();
      })
      .finally(() => setAuthChecked(true));
  }, []);

  async function handleLogout() {
    await api('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setTab('practice');
  }

  if (!authChecked) {
    return (
      <div className="relative min-h-screen flex items-center justify-center bg-[#f8f7f5] text-neutral-500 text-sm overflow-hidden">
        <AuroraBackdrop />
        <div className="relative z-10 glass-dock rounded-full px-5 py-2.5 flex items-center gap-2.5">
          <span className="h-2 w-2 rounded-full bg-rose-500 animate-ping" />
          <span className="font-mono text-xs tracking-wide text-neutral-700">正在加载吉大马原智能抽背...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthView
        onSuccess={(u) => {
          setUser(u);
          void loadMeta();
        }}
      />
    );
  }

  const navItems: Array<{ id: Tab; label: string; icon: React.ReactNode }> = [
    { id: 'practice', label: '抽背工作室', icon: <Shuffle className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'knowledge', label: '知识库', icon: <BookOpen className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'stats', label: '进度与错题', icon: <BarChart3 className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'ai', label: 'AI 记忆', icon: <Cpu className="w-3.5 h-3.5 shrink-0" /> },
  ];
  if (user.role === 'admin') {
    navItems.push({ id: 'admin', label: '管理', icon: <Shield className="w-3.5 h-3.5 shrink-0" /> });
  }

  return (
    <div className="relative min-h-screen flex flex-col bg-[#f8f7f5] text-neutral-900">
      {/* Flowing Ambient Aurora + DotPattern */}
      <AuroraBackdrop />

      {/* Floating Detached Glass Pill Dock Header */}
      <header className="sticky top-0 z-30 pt-3 px-3 sm:px-6 pointer-events-none">
        <div className="max-w-5xl mx-auto pointer-events-auto">
          <div className="glass-dock rounded-full px-3 sm:px-4 h-14 flex items-center justify-between gap-2.5">
            {/* Brand Capsule */}
            <div className="flex items-center gap-2.5 shrink-0 min-w-0">
              <div className="relative w-8 h-8 shrink-0 rounded-full bg-gradient-to-br from-neutral-950 via-rose-900 to-amber-700 text-white flex items-center justify-center font-semibold text-xs shadow-sm ring-2 ring-white">
                马
              </div>
              <div className="min-w-0 leading-tight">
                <div className="font-semibold text-neutral-950 text-xs sm:text-sm tracking-tight flex items-center gap-1 whitespace-nowrap">
                  吉大马原
                  <Sparkles className="w-3 h-3 text-amber-500 hidden sm:inline shrink-0" />
                </div>
                <div
                  className="text-[10px] font-mono text-neutral-400 hidden sm:block whitespace-nowrap tabular-nums"
                  title={`填空 ${meta.totals.cloze} 题 · 默写 ${meta.totals.recitation} 题 · 考点 ${meta.totals.knowledgePoints} 条`}
                >
                  {meta.totals.questions} 题 · {meta.totals.knowledgePoints} 考点
                </div>
              </div>
            </div>

            {/* Center Liquid-Pill Nav */}
            <nav className="hidden lg:flex items-center shrink-0">
              <MagicTabs
                items={navItems}
                activeId={tab}
                onChange={setTab}
                darkIndicator
                className="bg-neutral-900/[0.04] border-neutral-200/70"
                layoutPrefix="floating-dock-nav"
              />
            </nav>

            {/* Right User Capsule */}
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="hidden sm:flex items-center gap-2 rounded-full bg-neutral-900/[0.04] px-3 py-1">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span className="text-xs font-medium text-neutral-800 max-w-[96px] truncate">{user.display_name}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setThresholdDraft(user.wrong_clear_threshold ?? 2);
                  setSettingsMsg('');
                  setSettingsOpen(true);
                }}
                className="p-2 rounded-full bg-white/80 border border-neutral-200/80 text-neutral-500 hover:text-neutral-950 hover:border-neutral-300 transition cursor-pointer shrink-0"
                title="学习设置（错题移出规则）"
              >
                <Settings className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="p-2 rounded-full bg-white/80 border border-neutral-200/80 text-neutral-500 hover:text-rose-600 hover:border-rose-200 transition cursor-pointer shrink-0"
                title="退出登录"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Mobile Floating Pill Nav */}
          <div className="lg:hidden mt-2 glass-dock rounded-full p-1 flex items-center gap-1 overflow-x-auto">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`shrink-0 flex-1 whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-medium flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  tab === item.id ? 'bg-neutral-950 text-white shadow-xs' : 'text-neutral-600 hover:bg-neutral-900/5'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Main Fluid Stage */}
      <main className="relative z-10 flex-1 max-w-5xl w-full mx-auto px-3 sm:px-6 py-6 sm:py-8">
        {/* Keep PracticeView mounted across tab switches so current question & strategy never reset */}
        <div className={tab === 'practice' ? '' : 'hidden'}>
          <PracticeView
            user={user}
            chapters={meta.chapters}
            initialFilter={practiceJump}
            onClearInitialFilter={() => setPracticeJump(null)}
            onMetaRefresh={() => void loadMeta()}
          />
        </div>

        <AnimatePresence mode="wait">
          {tab === 'knowledge' && (
            <motion.div
              key="tab-knowledge"
              initial={{ opacity: 0, y: 12, filter: 'blur(4px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              <KnowledgeView
                user={user}
                chapters={meta.chapters}
                onPracticeKnowledgeWithAi={(kp: KnowledgeItem) => {
                  setPracticeJump({
                    mode: 'ai',
                    chapter: kp.chapter,
                    knowledgeId: kp.id,
                    knowledgeTitle: kp.title,
                  });
                  setTab('practice');
                }}
                onMetaRefresh={() => void loadMeta()}
              />
            </motion.div>
          )}
          {tab === 'stats' && (
            <motion.div
              key="tab-stats"
              initial={{ opacity: 0, y: 12, filter: 'blur(4px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              <StatsView
                user={user}
                chapters={meta.chapters}
                onStartFilteredPractice={(opts) => {
                  setPracticeJump({ mode: 'bank', chapter: opts.chapter || 'all', priority: opts.priority || 'smart' });
                  setTab('practice');
                }}
                onUserThresholdChange={(t) => setUser((prev) => (prev ? { ...prev, wrong_clear_threshold: t } : null))}
                onMetaRefresh={() => void loadMeta()}
              />
            </motion.div>
          )}
          {tab === 'ai' && (
            <motion.div
              key="tab-ai"
              initial={{ opacity: 0, y: 12, filter: 'blur(4px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              <AiSettingsView user={user} chapters={meta.chapters} />
            </motion.div>
          )}
          {tab === 'admin' && user.role === 'admin' && (
            <motion.div
              key="tab-admin"
              initial={{ opacity: 0, y: 12, filter: 'blur(4px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              <AdminView />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Quick Study Settings Modal */}
      <AnimatePresence>
        {settingsOpen && (
          <MagicModalBackdrop onClose={() => setSettingsOpen(false)}>
            <div className="glass-panel rounded-3xl shadow-2xl w-full max-w-md p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-neutral-950 text-sm tracking-tight flex items-center gap-2">
                  <Settings className="w-4 h-4 text-neutral-700" />
                  个人学习设置
                </h3>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  className="p-1.5 rounded-full hover:bg-neutral-100 text-neutral-400 hover:text-neutral-900 transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2 text-sm">
                <label className="block font-medium text-neutral-900 text-xs">错题本自动移出阈值</label>
                <p className="text-xs text-neutral-500 leading-relaxed">
                  做错进入错题本的题目，经过连续重刷答对多少次后自动移出错题本？（填 <code className="px-1.5 py-0.5 rounded bg-neutral-100 font-mono text-neutral-800">0</code> 表示永不自动移出）
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <span className="text-xs text-neutral-600">连续重刷答对</span>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={thresholdDraft}
                    onChange={(e) => setThresholdDraft(Math.max(0, Math.min(20, Number(e.target.value) || 0)))}
                    className="w-20 rounded-xl magic-input px-3 py-1.5 text-center font-mono text-sm tabular-nums"
                  />
                  <span className="text-xs text-neutral-600">次后自动移出</span>
                </div>
              </div>

              {settingsMsg && (
                <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs text-emerald-800">
                  {settingsMsg}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-neutral-200/60">
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  className="px-4 py-2 rounded-full border border-neutral-200 bg-white/80 hover:bg-white text-neutral-700 text-xs font-medium transition cursor-pointer"
                >
                  关闭
                </button>
                <ShimmerButton
                  disabled={savingSettings}
                  onClick={async () => {
                    setSavingSettings(true);
                    setSettingsMsg('');
                    try {
                      const res = await api<{ wrongClearThreshold: number; clearedCount: number }>('/api/user/preferences', {
                        method: 'PUT',
                        body: JSON.stringify({ wrongClearThreshold: thresholdDraft }),
                      });
                      setUser((prev) => (prev ? { ...prev, wrong_clear_threshold: res.wrongClearThreshold } : null));
                      setSettingsMsg(
                        res.clearedCount > 0
                          ? `已保存！另有 ${res.clearedCount} 道满足条件的错题已移出错题本`
                          : '设置已保存！',
                      );
                    } catch (err) {
                      setSettingsMsg(err instanceof ApiError ? err.message : '保存失败');
                    } finally {
                      setSavingSettings(false);
                    }
                  }}
                >
                  {savingSettings ? '保存中...' : '保存设置'}
                </ShimmerButton>
              </div>
            </div>
          </MagicModalBackdrop>
        )}
      </AnimatePresence>
    </div>
  );
}
