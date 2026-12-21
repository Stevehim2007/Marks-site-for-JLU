import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Cpu,
  LogOut,
  Shield,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import { api } from './api';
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
    { id: 'practice', label: '抽题背诵', icon: <Shuffle className="w-4 h-4" /> },
    { id: 'knowledge', label: '知识库', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'stats', label: '错题与进度', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'ai', label: 'AI 记忆配置', icon: <Cpu className="w-4 h-4" /> },
  ];
  if (user.role === 'admin') {
    navItems.push({ id: 'admin', label: '邀请码管理', icon: <Shield className="w-4 h-4" /> });
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-stone-200/80">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-red-800 to-red-950 text-amber-200 flex items-center justify-center font-bold text-sm shadow-xs">
              马原
            </div>
            <div>
              <div className="font-bold text-stone-900 text-sm sm:text-base leading-tight flex items-center gap-1.5">
                吉大马原智能抽背
                <Sparkles className="w-3.5 h-3.5 text-amber-600 hidden sm:inline" />
              </div>
              <div className="text-[11px] text-stone-500 hidden sm:block">
                题库 {meta.totals.questions} 题（填空 {meta.totals.cloze} · 默写 {meta.totals.recitation}）· 考点 {meta.totals.knowledgePoints} 条
              </div>
            </div>
          </div>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-1 bg-stone-100/90 p-1 rounded-xl">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                  tab === item.id ? 'bg-white text-red-800 shadow-xs' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </nav>

          {/* User Info */}
          <div className="flex items-center gap-2.5">
            <div className="text-right hidden sm:block">
              <div className="text-xs font-semibold text-stone-800">{user.display_name}</div>
              <div className="text-[11px] text-stone-400">{user.role === 'admin' ? '管理员' : '同学'}</div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="p-2 rounded-xl border border-stone-200 text-stone-500 hover:text-red-800 hover:border-red-200 transition cursor-pointer"
              title="退出登录"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Nav */}
        <div className="md:hidden border-t border-stone-100 px-3 py-1.5 flex items-center gap-1 overflow-x-auto">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition ${
                tab === item.id ? 'bg-red-800 text-white' : 'text-stone-600'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6">
        {tab === 'practice' && (
          <PracticeView
            chapters={meta.chapters}
            initialFilter={practiceJump}
            onClearInitialFilter={() => setPracticeJump(null)}
            onMetaRefresh={() => void loadMeta()}
          />
        )}
        {tab === 'knowledge' && (
          <KnowledgeView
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
          />
        )}
        {tab === 'stats' && (
          <StatsView
            chapters={meta.chapters}
            onStartFilteredPractice={(opts) => {
              setPracticeJump({ mode: 'bank', chapter: opts.chapter || 'all', priority: opts.priority || 'smart' });
              setTab('practice');
            }}
          />
        )}
        {tab === 'ai' && <AiSettingsView user={user} chapters={meta.chapters} />}
        {tab === 'admin' && user.role === 'admin' && <AdminView />}
      </main>
    </div>
  );
}
