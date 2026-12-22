import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Cpu,
  LogOut,
  Settings,
  Shield,
  Shuffle,
  X,
} from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { api, ApiError } from './api';
import type { KnowledgeItem, MetaResponse, User } from './types';
import { AuthView } from './components/AuthView';
import { PracticeView } from './components/PracticeView';
import { KnowledgeView } from './components/KnowledgeView';
import { StatsView } from './components/StatsView';
import { AiSettingsView } from './components/AiSettingsView';
import { AdminView } from './components/AdminView';
import {
  DotPattern,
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
      <div className="relative min-h-screen flex items-center justify-center bg-neutral-50 text-neutral-500 text-sm overflow-hidden">
        <DotPattern className="[mask-image:radial-gradient(360px_circle_at_center,white,transparent)]" />
        <span className="relative z-10 inline-flex items-center gap-2 font-mono text-xs tracking-wide">
          <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
          正在加载吉大马原抽背系统...
        </span>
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
    { id: 'practice', label: '抽题背诵', icon: <Shuffle className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'knowledge', label: '知识库', icon: <BookOpen className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'stats', label: '错题与进度', icon: <BarChart3 className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'ai', label: 'AI 配置', icon: <Cpu className="w-3.5 h-3.5 shrink-0" /> },
  ];
  if (user.role === 'admin') {
    navItems.push({ id: 'admin', label: '管理后台', icon: <Shield className="w-3.5 h-3.5 shrink-0" /> });
  }

  return (
    <div className="relative min-h-screen flex flex-col bg-neutral-50 text-neutral-900">
      {/* Subtle Magic UI Ambient DotPattern */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <DotPattern
          width={22}
          height={22}
          cr={1}
          className="fill-neutral-400/25 [mask-image:radial-gradient(700px_circle_at_50%_0%,white,transparent)]"
        />
      </div>

      {/* Top Glass Header */}
      <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-lg border-b border-neutral-200/80">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 shrink-0 min-w-0">
            <div className="w-8 h-8 shrink-0 rounded-xl bg-gradient-to-br from-neutral-950 via-neutral-800 to-rose-900 text-white flex items-center justify-center font-semibold text-xs tracking-tight shadow-xs ring-1 ring-black/10">
              马原
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-neutral-950 text-sm tracking-tight leading-tight whitespace-nowrap">
                吉大马原智能抽背
              </div>
              <div
                className="text-[11px] font-mono text-neutral-400 hidden sm:block whitespace-nowrap tabular-nums"
                title={`填空 ${meta.totals.cloze} 题 · 默写 ${meta.totals.recitation} 题 · 考点 ${meta.totals.knowledgePoints} 条`}
              >
                {meta.totals.questions} 题 · {meta.totals.knowledgePoints} 考点
              </div>
            </div>
          </div>

          {/* Desktop Pill Nav (Magic UI) */}
          <nav className="hidden lg:flex items-center shrink-0">
            <MagicTabs
              items={navItems}
              activeId={tab}
              onChange={setTab}
              layoutPrefix="magic-top-nav"
            />
          </nav>

          {/* User Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="text-right hidden sm:block whitespace-nowrap pr-1">
              <div className="text-xs font-medium text-neutral-900 max-w-[110px] truncate">{user.display_name}</div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                {user.role === 'admin' ? 'ADMIN' : 'STUDENT'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setThresholdDraft(user.wrong_clear_threshold ?? 2);
                setSettingsMsg('');
                setSettingsOpen(true);
              }}
              className="p-2 rounded-full border border-neutral-200 bg-white text-neutral-500 hover:text-neutral-950 hover:border-neutral-300 transition cursor-pointer shrink-0"
              title="学习设置（错题移出规则）"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="p-2 rounded-full border border-neutral-200 bg-white text-neutral-500 hover:text-rose-600 hover:border-rose-200 transition cursor-pointer shrink-0"
              title="退出登录"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tablet & Mobile Nav */}
        <div className="lg:hidden border-t border-neutral-100 px-3 py-1.5 flex items-center gap-1.5 overflow-x-auto bg-white/90">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                tab === item.id ? 'bg-neutral-950 text-white' : 'text-neutral-600 hover:bg-neutral-100'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 max-w-5xl w-full mx-auto px-4 py-6">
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
        {tab === 'knowledge' && (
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
        )}
        {tab === 'stats' && (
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
        )}
        {tab === 'ai' && <AiSettingsView user={user} chapters={meta.chapters} />}
        {tab === 'admin' && user.role === 'admin' && <AdminView />}
      </main>

      {/* Quick Study Settings Modal */}
      <AnimatePresence>
        {settingsOpen && (
          <MagicModalBackdrop onClose={() => setSettingsOpen(false)}>
            <div className="bg-white rounded-2xl border border-neutral-200 shadow-2xl w-full max-w-md p-5 space-y-4">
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
                  做错进入错题本的题目，经过连续重刷答对多少次后自动移出错题本？（填 <code className="px-1 py-0.5 rounded bg-neutral-100 font-mono text-neutral-800">0</code> 表示永不自动移出）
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
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs text-emerald-800">
                  {settingsMsg}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  className="px-4 py-2 rounded-xl border border-neutral-200 hover:bg-neutral-50 text-neutral-700 text-xs font-medium transition cursor-pointer"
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
