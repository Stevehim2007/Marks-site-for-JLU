import React, { useEffect, useState } from 'react';
import { Award, Bookmark, CheckCircle2, Flame, Play, Search, XCircle } from 'lucide-react';
import { api } from '../api';
import type { ChapterMeta, QuestionItem, StatsResponse } from '../types';

interface Props {
  chapters: ChapterMeta[];
  onStartFilteredPractice: (opts: { chapter?: string; priority?: string }) => void;
}

export const StatsView: React.FC<Props> = ({ chapters, onStartFilteredPractice }) => {
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [bankFilter, setBankFilter] = useState<'wrong' | 'bookmarked' | 'all' | 'ai'>('wrong');
  const [bankChapter, setBankChapter] = useState('all');
  const [bankKeyword, setBankKeyword] = useState('');
  const [bankItems, setBankItems] = useState<QuestionItem[]>([]);
  const [bankTotal, setBankTotal] = useState(0);
  const [loadingBank, setLoadingBank] = useState(false);

  useEffect(() => {
    void api<StatsResponse>('/api/stats').then(setStats);
  }, []);

  useEffect(() => {
    const t = setTimeout(async () => {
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
    }, 150);
    return () => clearTimeout(t);
  }, [bankFilter, bankChapter, bankKeyword]);

  return (
    <div className="space-y-6">
      {/* Overview Cards */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-stone-200/80 p-4 shadow-xs">
            <div className="text-xs text-stone-500 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              累计刷题 / 正确率
            </div>
            <div className="mt-2 text-2xl font-bold text-stone-900">
              {stats.overview.totalAttempts}
              <span className="text-sm font-normal text-stone-500 ml-2">{stats.overview.accuracy}%</span>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-stone-200/80 p-4 shadow-xs">
            <div className="text-xs text-stone-500 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-600" />
              已掌握题目
            </div>
            <div className="mt-2 text-2xl font-bold text-stone-900">
              {stats.overview.masteredQuestions}
              <span className="text-sm font-normal text-stone-500 ml-1">/ 已练 {stats.overview.touchedQuestions}</span>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-stone-200/80 p-4 shadow-xs flex flex-col justify-between">
            <div className="text-xs text-stone-500 flex items-center gap-1.5">
              <XCircle className="w-4 h-4 text-red-600" />
              错题本待攻克
            </div>
            <div className="mt-2 flex items-end justify-between">
              <span className="text-2xl font-bold text-red-800">{stats.overview.wrongQuestions}</span>
              {stats.overview.wrongQuestions > 0 && (
                <button
                  type="button"
                  onClick={() => onStartFilteredPractice({ priority: 'wrong' })}
                  className="text-xs px-2.5 py-1 rounded-lg bg-red-50 text-red-800 hover:bg-red-100 font-medium cursor-pointer"
                >
                  去重刷
                </button>
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-stone-200/80 p-4 shadow-xs flex flex-col justify-between">
            <div className="text-xs text-stone-500 flex items-center gap-1.5">
              <Bookmark className="w-4 h-4 text-amber-500" />
              我的收藏题
            </div>
            <div className="mt-2 flex items-end justify-between">
              <span className="text-2xl font-bold text-stone-900">{stats.overview.bookmarkedQuestions}</span>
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
        <div className="bg-white rounded-2xl border border-stone-200/80 p-5 shadow-xs space-y-3.5">
          <h3 className="font-bold text-stone-900 text-base">各章节掌握进度</h3>
          <div className="space-y-3">
            {stats.chapterProgress.map((cp) => {
              const pct = cp.total > 0 ? Math.round((cp.mastered / cp.total) * 100) : 0;
              return (
                <div key={cp.chapter} className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-stone-800">{cp.chapter}</span>
                    <div className="flex items-center gap-3 text-stone-500">
                      <span>
                        已掌握 <strong className="text-emerald-700">{cp.mastered}</strong> / {cp.total} 题（{pct}%）
                      </span>
                      {cp.wrong > 0 && <span className="text-red-700">错题 {cp.wrong}</span>}
                      <button
                        type="button"
                        onClick={() => onStartFilteredPractice({ chapter: cp.chapter, priority: 'smart' })}
                        className="inline-flex items-center gap-0.5 text-red-800 hover:underline font-medium cursor-pointer"
                      >
                        <Play className="w-3 h-3" /> 专练本章
                      </button>
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-stone-100 overflow-hidden">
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

      {/* Question Bank Browser (Wrong / Bookmarked / All / AI) */}
      <div className="bg-white rounded-2xl border border-stone-200/80 p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl bg-stone-100 p-1">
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
                  bankFilter === k ? 'bg-white text-red-800 shadow-xs' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="text-xs text-stone-500">共 {bankTotal} 题</span>
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          <div className="relative sm:col-span-2">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={bankKeyword}
              onChange={(e) => setBankKeyword(e.target.value)}
              placeholder="搜索题干、考点或答案关键词..."
              className="w-full rounded-xl border border-stone-300 bg-stone-50/70 pl-9 pr-3 py-2 text-sm outline-none focus:border-red-700"
            />
          </div>
          <select
            value={bankChapter}
            onChange={(e) => setBankChapter(e.target.value)}
            className="rounded-xl border border-stone-300 bg-stone-50/70 px-3 py-2 text-sm outline-none focus:border-red-700"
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
          <div className="text-center py-8 text-xs text-stone-400">加载中...</div>
        ) : bankItems.length === 0 ? (
          <div className="text-center py-8 text-sm text-stone-400">当前列表为空</div>
        ) : (
          <div className="divide-y divide-stone-100">
            {bankItems.map((q) => (
              <div key={q.id} className="py-3.5 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={`px-2 py-0.5 rounded-md font-medium ${
                      q.type === 'cloze' ? 'bg-red-100 text-red-800' : 'bg-indigo-100 text-indigo-800'
                    }`}
                  >
                    {q.type === 'cloze' ? '填空' : '默写'}
                  </span>
                  <span className="text-stone-500">{q.chapter}</span>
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
                  {q.userStats && q.userStats.wrong > 0 && (
                    <span className="text-red-700">错 {q.userStats.wrong} 次</span>
                  )}
                </div>
                <div className="text-sm font-medium text-stone-900">{q.prompt}</div>
                <div className="text-xs text-stone-600 bg-stone-50 rounded-lg px-3 py-2 leading-relaxed">
                  <strong>答案：</strong>
                  {q.type === 'cloze' ? q.blanks.join(' / ') : q.answer_points.join('；') || q.full_answer}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
