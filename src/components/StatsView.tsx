import React, { useEffect, useState } from 'react';
import { Award, Bookmark, CheckCircle2, Flame, Pencil, Play, Plus, Search, Settings2, XCircle } from 'lucide-react';
import { api, ApiError } from '../api';
import type { ChapterMeta, QuestionItem, StatsResponse, User } from '../types';
import { QuestionEditorModal } from './QuestionEditorModal';
import { AnimatedNumber, Spotlight } from './motion-primitives';

interface Props {
  user: User;
  chapters: ChapterMeta[];
  onStartFilteredPractice: (opts: { chapter?: string; priority?: string }) => void;
  onUserThresholdChange: (threshold: number) => void;
  onMetaRefresh?: () => void;
}

export const StatsView: React.FC<Props> = ({
  user,
  chapters,
  onStartFilteredPractice,
  onUserThresholdChange,
  onMetaRefresh,
}) => {
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [bankFilter, setBankFilter] = useState<'wrong' | 'bookmarked' | 'all' | 'ai'>('wrong');
  const [bankChapter, setBankChapter] = useState('all');
  const [bankKeyword, setBankKeyword] = useState('');
  const [bankItems, setBankItems] = useState<QuestionItem[]>([]);
  const [bankTotal, setBankTotal] = useState(0);
  const [loadingBank, setLoadingBank] = useState(false);

  const [thresholdInput, setThresholdInput] = useState<number>(user.wrong_clear_threshold ?? 2);
  const [prefMsg, setPrefMsg] = useState('');
  const [savingPref, setSavingPref] = useState(false);

  const [editorTarget, setEditorTarget] = useState<{ open: boolean; item: QuestionItem | null }>({
    open: false,
    item: null,
  });

  useEffect(() => {
    setThresholdInput(user.wrong_clear_threshold ?? 2);
  }, [user.wrong_clear_threshold]);

  function reloadStats() {
    void api<StatsResponse>('/api/stats').then(setStats);
  }

  useEffect(() => {
    reloadStats();
  }, []);

  async function reloadBank() {
    setLoadingBank(true);
    try {
      const qs = new URLSearchParams({
        filter: bankFilter,
        chapter: bankChapter,
        pageSize: '30',
      });
      if (bankKeyword.trim()) qs.set('q', bankKeyword.trim());
      const res = await api<{ total: number; items: QuestionItem[] }>(`/api/questions?${qs.toString()}`);
      setBankItems(res.items);
      setBankTotal(res.total);
    } finally {
      setLoadingBank(false);
    }
  }

  useEffect(() => {
    const t = setTimeout(() => void reloadBank(), 150);
    return () => clearTimeout(t);
  }, [bankFilter, bankChapter, bankKeyword]);

  async function saveThreshold() {
    setSavingPref(true);
    setPrefMsg('');
    try {
      const res = await api<{ wrongClearThreshold: number; clearedCount: number }>('/api/user/preferences', {
        method: 'PUT',
        body: JSON.stringify({ wrongClearThreshold: thresholdInput }),
      });
      onUserThresholdChange(res.wrongClearThreshold);
      setPrefMsg(
        res.clearedCount > 0
          ? `已保存！另有 ${res.clearedCount} 道满足条件的错题已自动移出错题本`
          : '错题本移出规则已保存',
      );
      reloadStats();
      void reloadBank();
    } catch (err) {
      setPrefMsg(err instanceof ApiError ? err.message : '保存失败');
    } finally {
      setSavingPref(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Overview Cards */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="relative overflow-hidden bg-white rounded-2xl border border-zinc-200/80 p-4 shadow-xs">
            <Spotlight size={180} />
            <div className="text-xs text-zinc-500 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              累计刷题（去重）/ 正确率
            </div>
            <div className="mt-2 text-2xl font-semibold tracking-tight text-zinc-950">
              <AnimatedNumber value={stats.overview.touchedQuestions} />
              <span className="text-xs font-normal text-zinc-500 ml-1">题</span>
              <span className="text-sm font-mono font-medium text-emerald-700 ml-2">
                <AnimatedNumber value={stats.overview.accuracy} suffix="%" />
              </span>
            </div>
            {stats.overview.totalAttempts > stats.overview.touchedQuestions && (
              <div className="mt-1 text-[11px] text-zinc-400">
                共提交 {stats.overview.totalAttempts} 人次（同题重刷不重复计题数）
              </div>
            )}
          </div>

          <div className="relative overflow-hidden bg-white rounded-2xl border border-zinc-200/80 p-4 shadow-xs">
            <Spotlight size={180} />
            <div className="text-xs text-zinc-500 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-600" />
              已掌握题目
            </div>
            <div className="mt-2 text-2xl font-semibold tracking-tight text-zinc-950">
              <AnimatedNumber value={stats.overview.masteredQuestions} />
              <span className="text-xs font-normal text-zinc-500 ml-1">/ 已练 {stats.overview.touchedQuestions}</span>
            </div>
          </div>

          <div className="relative overflow-hidden bg-white rounded-2xl border border-zinc-200/80 p-4 shadow-xs flex flex-col justify-between">
            <Spotlight size={180} />
            <div className="text-xs text-zinc-500 flex items-center gap-1.5">
              <XCircle className="w-4 h-4 text-rose-600" />
              错题本待攻克
            </div>
            <div className="mt-2 flex items-end justify-between">
              <span className="text-2xl font-semibold tracking-tight text-rose-700">
                <AnimatedNumber value={stats.overview.wrongQuestions} />
              </span>
              {stats.overview.wrongQuestions > 0 && (
                <button
                  type="button"
                  onClick={() => onStartFilteredPractice({ priority: 'wrong' })}
                  className="text-xs px-2.5 py-1 rounded-lg bg-zinc-100 text-zinc-900 hover:bg-zinc-200 font-medium cursor-pointer"
                >
                  去重刷
                </button>
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-zinc-200/80 p-4 shadow-xs flex flex-col justify-between">
            <div className="text-xs text-zinc-500 flex items-center gap-1.5">
              <Bookmark className="w-4 h-4 text-amber-500" />
              我的收藏题
            </div>
            <div className="mt-2 flex items-end justify-between">
              <span className="text-2xl font-bold text-zinc-900">{stats.overview.bookmarkedQuestions}</span>
              {stats.overview.bookmarkedQuestions > 0 && (
                <button
                  type="button"
                  onClick={() => onStartFilteredPractice({ priority: 'bookmarked' })}
                  className="text-xs px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 hover:bg-amber-100 font-medium cursor-pointer"
                >
                  刷收藏
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Chapter Progress */}
      {stats && stats.chapterProgress.length > 0 && (
        <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 shadow-xs space-y-3.5">
          <h3 className="font-bold text-zinc-900 text-base">各章节掌握进度</h3>
          <div className="space-y-3">
            {stats.chapterProgress.map((cp) => {
              const pct = cp.total > 0 ? Math.round((cp.mastered / cp.total) * 100) : 0;
              return (
                <div key={cp.chapter} className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-zinc-800">{cp.chapter}</span>
                    <div className="flex items-center gap-3 text-zinc-500">
                      <span>
                        已掌握 <strong className="text-emerald-700">{cp.mastered}</strong> / {cp.total} 题（{pct}%）
                      </span>
                      {cp.wrong > 0 && <span className="text-rose-700">错题 {cp.wrong}</span>}
                      <button
                        type="button"
                        onClick={() => onStartFilteredPractice({ chapter: cp.chapter, priority: 'smart' })}
                        className="inline-flex items-center gap-0.5 text-rose-700 hover:underline font-medium cursor-pointer"
                      >
                        <Play className="w-3 h-3" /> 专练本章
                      </button>
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-zinc-100 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-red-700 to-amber-500 rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Wrong Book Auto-Clear Setting */}
      <div className="bg-white rounded-2xl border border-zinc-200/80 p-4 sm:p-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Settings2 className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
          <div>
            <div className="text-sm font-bold text-zinc-900">错题本自动移出规则</div>
            <p className="text-xs text-zinc-500 mt-0.5">
              错题经过连续重刷答对指定次数后自动移出错题本（设为 0 表示永不自动移出）。
            </p>
            {prefMsg && <p className="text-xs text-emerald-700 font-medium mt-1">{prefMsg}</p>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-zinc-600">连续答对</span>
          <input
            type="number"
            min={0}
            max={20}
            value={thresholdInput}
            onChange={(e) => setThresholdInput(Math.max(0, Math.min(20, Number(e.target.value) || 0)))}
            className="w-16 rounded-xl border border-zinc-300 px-2.5 py-1.5 text-sm text-center font-mono outline-none focus:border-zinc-900"
          />
          <span className="text-xs text-zinc-600">次移出</span>
          <button
            type="button"
            disabled={savingPref}
            onClick={() => void saveThreshold()}
            className="px-3.5 py-1.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 disabled:opacity-60 text-white text-xs font-medium cursor-pointer"
          >
            {savingPref ? '保存中...' : '保存设置'}
          </button>
        </div>
      </div>

      {/* Question Bank Browser (Wrong / Bookmarked / All / AI) */}
      <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl bg-zinc-100 p-1">
            {(
              [
                ['wrong', '错题本'],
                ['bookmarked', '收藏夹'],
                ['all', '全库浏览'],
                ['ai', 'AI 入库题'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setBankFilter(k)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  bankFilter === k ? 'bg-white text-rose-700 shadow-xs' : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-xs text-zinc-500">共 {bankTotal} 题</span>
            <button
              type="button"
              onClick={() => setEditorTarget({ open: true, item: null })}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              新增题目
            </button>
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          <div className="relative sm:col-span-2">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={bankKeyword}
              onChange={(e) => setBankKeyword(e.target.value)}
              placeholder="搜索题干、考点或答案关键词..."
              className="w-full rounded-xl border border-zinc-300 bg-zinc-50/70 pl-9 pr-3 py-2 text-sm outline-none focus:border-zinc-900"
            />
          </div>
          <select
            value={bankChapter}
            onChange={(e) => setBankChapter(e.target.value)}
            className="rounded-xl border border-zinc-300 bg-zinc-50/70 px-3 py-2 text-sm outline-none focus:border-zinc-900"
          >
            <option value="all">全部章节</option>
            {chapters.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {loadingBank ? (
          <div className="text-center py-8 text-xs text-zinc-400">加载中...</div>
        ) : bankItems.length === 0 ? (
          <div className="text-center py-8 text-sm text-zinc-400">当前列表为空</div>
        ) : (
          <div className="divide-y divide-zinc-100">
            {bankItems.map((q) => (
              <div key={q.id} className="py-3.5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-md font-medium ${
                        q.type === 'cloze' ? 'bg-zinc-950 text-white' : 'bg-indigo-100 text-indigo-800'
                      }`}
                    >
                      {q.type === 'cloze' ? '填空' : '默写'}
                    </span>
                    <span className="text-zinc-500">{q.chapter}</span>
                    {q.importance >= 3 && (
                      <span className="inline-flex items-center gap-0.5 text-amber-700 font-medium">
                        <Flame className="w-3 h-3" /> 高频
                      </span>
                    )}
                    {(q.weight ?? 0) > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-900 font-semibold">
                        权重 +{q.weight}
                      </span>
                    )}
                    {q.userStats?.inWrongBook && (user.wrong_clear_threshold ?? 2) > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-800">
                        已连对 {q.userStats.consecutiveCorrect ?? 0}/{user.wrong_clear_threshold ?? 2}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditorTarget({ open: true, item: q })}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-200 hover:border-zinc-300 hover:bg-red-50/50 text-zinc-600 hover:text-rose-700 text-xs cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    编辑
                  </button>
                </div>
                <div className="text-sm font-medium text-zinc-900">{q.prompt}</div>
                <div className="text-xs text-zinc-600 bg-zinc-50 rounded-lg px-3 py-2 leading-relaxed">
                  <strong>答案：</strong>
                  {q.type === 'cloze' ? q.blanks.join(' / ') : q.answer_points.join('；') || q.full_answer}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500 pt-0.5">
                  <span>
                    我的：刷 {q.userStats?.attempts ?? 0} 次 · 错 {q.userStats?.wrong ?? 0} 次 · 正确率{' '}
                    {q.userStats && q.userStats.attempts > 0
                      ? `${q.userStats.accuracy ?? Math.round((q.userStats.correct / q.userStats.attempts) * 100)}%`
                      : '暂无'}
                  </span>
                  <span>
                    所有用户：刷 {q.globalStats?.attempts ?? 0} 次 · 错 {q.globalStats?.wrong ?? 0} 次 · 正确率{' '}
                    {q.globalStats && q.globalStats.attempts > 0 && q.globalStats.accuracy !== null
                      ? `${q.globalStats.accuracy}%`
                      : '暂无'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      {editorTarget.open && (
        <QuestionEditorModal
          initial={editorTarget.item}
          chapters={chapters}
          isAdmin={user.role === 'admin'}
          onClose={() => setEditorTarget({ open: false, item: null })}
          onSaved={() => {
            setEditorTarget({ open: false, item: null });
            void reloadBank();
            reloadStats();
            onMetaRefresh?.();
          }}
          onDeleted={() => {
            void reloadBank();
            reloadStats();
            onMetaRefresh?.();
          }}
        />
      )}
    </div>
  );
};
