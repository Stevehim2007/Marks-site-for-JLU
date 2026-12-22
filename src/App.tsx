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
import { api, ApiError } from './api';
import type { KnowledgeItem, MetaResponse, User } from './types';
import { AuthView } from './components/AuthView';
import { PracticeView } from './components/PracticeView';
import { KnowledgeView } from './components/KnowledgeView';
import { StatsView } from './components/StatsView';
import { AiSettingsView } from './components/AiSettingsView';
import { AdminView } from './components/AdminView';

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
      <div className="min-h-screen flex items-center justify-center bg-[#FAF8F5] text-stone-500 text-sm">
        正在加载吉大马原抽背系统...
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
    { id: 'practice', label: '抽题背诵', icon: <Shuffle className="w-4 h-4 shrink-0" /> },
    { id: 'knowledge', label: '知识库', icon: <BookOpen className="w-4 h-4 shrink-0" /> },
    { id: 'stats', label: '错题与进度', icon: <BarChart3 className="w-4 h-4 shrink-0" /> },
    { id: 'ai', label: 'AI 配置', icon: <Cpu className="w-4 h-4 shrink-0" /> },
  ];
  if (user.role === 'admin') {
    navItems.push({ id: 'admin', label: '管理后台', icon: <Shield className="w-4 h-4 shrink-0" /> });
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 bg-white/85 backdrop-blur-lg border-b border-stone-200/75 shadow-[0_1px_8px_rgba(28,25,23,0.03)]">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 shrink-0 min-w-0">
            <div className="w-9 h-9 shrink-0 rounded-xl bg-gradient-to-br from-red-800 to-red-950 text-amber-200 flex items-center justify-center font-bold text-sm shadow-sm ring-1 ring-red-950/10">
              马原
            </div>
            <div className="min-w-0">
              <div className="font-bold text-stone-900 text-sm sm:text-base leading-tight flex items-center gap-1.5 whitespace-nowrap tracking-tight">
                吉大马原智能抽背
                <Sparkles className="w-3.5 h-3.5 text-amber-600 hidden sm:inline shrink-0" />
              </div>
              <div
                className="text-[11px] text-stone-500 hidden sm:block whitespace-nowrap tabular-nums"
                title={`填空 ${meta.totals.cloze} 题 · 默写 ${meta.totals.recitation} 题 · 考点 ${meta.totals.knowledgePoints} 条`}
              >
                {meta.totals.questions} 题 · {meta.totals.knowledgePoints} 考点
              </div>
            </div>
          </div>

          {/* Desktop Nav */}
          <nav className="hidden lg:flex items-center gap-1 bg-stone-100/85 p-1 rounded-xl ring-1 ring-stone-200/60 shrink-0">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer ${
                  tab === item.id
                    ? 'bg-white text-red-800 shadow-[0_1px_3px_rgba(28,25,23,0.08)]'
                    : 'text-stone-600 hover:text-stone-900 hover:bg-white/50'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>

          {/* User Info */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="text-right hidden sm:block whitespace-nowrap">
              <div className="text-xs font-semibold text-stone-800 max-w-[110px] truncate">{user.display_name}</div>
              <div className="text-[11px] text-stone-400">{user.role === 'admin' ? '管理员' : '同学'}</div>
            </div>
            <button
              type="button"
              onClick={() => {
                setThresholdDraft(user.wrong_clear_threshold ?? 2);
                setSettingsMsg('');
                setSettingsOpen(true);
              }}
              className="p-2 rounded-xl border border-stone-200 text-stone-500 hover:text-red-800 hover:border-red-200 transition cursor-pointer shrink-0"
              title="学习设置（错题移出规则）"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="p-2 rounded-xl border border-stone-200 text-stone-500 hover:text-red-800 hover:border-red-200 transition cursor-pointer shrink-0"
              title="退出登录"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tablet & Mobile Nav */}
        <div className="lg:hidden border-t border-stone-100 px-3 py-1.5 flex items-center gap-1.5 overflow-x-auto">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                tab === item.id ? 'bg-red-800 text-white' : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6">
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
      {settingsOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-stone-200 shadow-xl w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-stone-900 text-base flex items-center gap-2">
                <Settings className="w-4 h-4 text-red-700" />
                个人学习设置
              </h3>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="p-1.5 rounded-lg hover:bg-stone-100 text-stone-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-sm">
              <label className="block font-medium text-stone-800">错题本自动移出阈值</label>
              <p className="text-xs text-stone-500 leading-relaxed">
                做错进入错题本的题目，经过连续重刷答对多少次后自动移出错题本？（填 <code>0</code> 表示永不自动移出）
              </p>
              <div className="flex items-center gap-2 pt-1">
                <span className="text-xs text-stone-600">连续重刷答对</span>
                <input
                  type="number"
                  min={0}
                  max={20}
                  value={thresholdDraft}
                  onChange={(e) => setThresholdDraft(Math.max(0, Math.min(20, Number(e.target.value) || 0)))}
                  className="w-20 rounded-xl border border-stone-300 px-3 py-1.5 text-center font-mono text-sm outline-none focus:border-red-700"
                />
                <span className="text-xs text-stone-600">次后自动移出</span>
              </div>
            </div>

            {settingsMsg && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs text-emerald-800">
                {settingsMsg}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-stone-100">
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="px-4 py-2 rounded-xl border border-stone-300 text-stone-700 text-sm cursor-pointer"
              >
                关闭
              </button>
              <button
                type="button"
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
                className="px-5 py-2 rounded-xl bg-red-800 hover:bg-red-900 disabled:opacity-60 text-white text-sm font-medium cursor-pointer"
              >
                {savingSettings ? '保存中...' : '保存设置'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
