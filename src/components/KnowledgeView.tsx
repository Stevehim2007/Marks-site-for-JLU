import React, { useEffect, useState } from 'react';
import { AlertTriangle, BookOpen, Flame, Lightbulb, Pencil, Plus, Search, Sparkles } from 'lucide-react';
import { api } from '../api';
import type { ChapterMeta, KnowledgeItem, User } from '../types';
import { KnowledgeEditorModal } from './KnowledgeEditorModal';
import { ExamRefsPopover, MotionCard } from './motion-primitives';

interface Props {
  user: User;
  chapters: ChapterMeta[];
  onPracticeKnowledgeWithAi: (kp: KnowledgeItem) => void;
  onMetaRefresh?: () => void;
}

export const KnowledgeView: React.FC<Props> = ({ user, chapters, onPracticeKnowledgeWithAi, onMetaRefresh }) => {
  const [chapter, setChapter] = useState('all');
  const [book, setBook] = useState('all');
  const [onlyHigh, setOnlyHigh] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [items, setItems] = useState<KnowledgeItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [editorTarget, setEditorTarget] = useState<{ open: boolean; item: KnowledgeItem | null }>({
    open: false,
    item: null,
  });

  async function load() {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ chapter, book });
      if (keyword.trim()) qs.set('q', keyword.trim());
      if (onlyHigh) qs.set('importance', '3');
      const res = await api<{ items: KnowledgeItem[] }>(`/api/knowledge?${qs.toString()}`);
      setItems(res.items);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const t = setTimeout(() => void load(), 150);
    return () => clearTimeout(t);
  }, [chapter, book, onlyHigh, keyword]);

  return (
    <div className="space-y-4">
      <MotionCard className="p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-semibold tracking-tight text-zinc-950">双教材结构化知识库</h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              融合《马原-吉井》历年真题考频 + 《马原-学小帮》全章精讲、真题出处与巧记点拨
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-zinc-100 text-zinc-600 tabular-nums">
              {items.length} 条考点
            </span>
            <button
              type="button"
              onClick={() => setEditorTarget({ open: true, item: null })}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              新增考点
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <div className="relative sm:col-span-2">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="搜索原理、关键词、巧记口诀、易错点..."
              className="w-full rounded-xl mp-input pl-9 pr-3 py-2 text-xs sm:text-sm"
            />
          </div>

          <select
            value={chapter}
            onChange={(e) => setChapter(e.target.value)}
            className="rounded-xl mp-input px-3 py-2 text-xs sm:text-sm text-zinc-800"
          >
            <option value="all">全部章节</option>
            {chapters.map((ch) => (
              <option key={ch.name} value={ch.name}>
                {ch.name}（{ch.knowledgeCount}）
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <select
              value={book}
              onChange={(e) => setBook(e.target.value)}
              className="flex-1 rounded-xl mp-input px-3 py-2 text-xs sm:text-sm text-zinc-800"
            >
              <option value="all">两本教材</option>
              <option value="吉井">仅吉井</option>
              <option value="学小帮">仅学小帮</option>
            </select>
            <button
              type="button"
              onClick={() => setOnlyHigh((v) => !v)}
              className={`px-3 py-2 rounded-xl border text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                onlyHigh
                  ? 'bg-zinc-950 border-zinc-950 text-white'
                  : 'bg-white border-zinc-200 text-zinc-600 hover:border-zinc-300'
              }`}
            >
              仅必考
            </button>
          </div>
        </div>
      </MotionCard>

      {loading ? (
        <div className="text-center py-12 text-zinc-400 font-mono text-xs">正在检索知识库...</div>
      ) : items.length === 0 ? (
        <div className="mp-surface rounded-2xl p-10 text-center text-zinc-500 text-sm">
          没有找到匹配的知识点，请调整搜索词或章节筛选。
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5">
          {items.map((kp) => (
            <div
              key={kp.id}
              className="mp-surface rounded-2xl p-5 space-y-3 hover:border-zinc-300 transition"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-700 font-medium">
                      {kp.chapter}
                    </span>
                    {kp.section && <span className="text-zinc-400">{kp.section}</span>}
                    {kp.parent_topic && kp.parent_topic !== kp.title && (
                      <span className="text-zinc-500">› {kp.parent_topic}</span>
                    )}
                    {kp.node_type === 'branch' && (
                      <span className="px-2 py-0.5 rounded-md bg-zinc-900/10 text-zinc-800 font-medium">
                        树状要点 · 必背默写
                      </span>
                    )}
                    {kp.importance >= 3 && (
                      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200/80 text-amber-800 font-medium">
                        <Flame className="w-3 h-3 text-amber-600" /> 高频必考
                      </span>
                    )}
                    {(kp.weight ?? 0) > 0 && (
                      <span className="px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200/80 text-rose-700 font-mono font-semibold tabular-nums">
                        权重 +{kp.weight}
                      </span>
                    )}
                    {kp.page_ref && (
                      <span className="inline-flex items-center gap-1 text-zinc-400 font-mono">
                        <BookOpen className="w-3 h-3" /> {kp.page_ref}
                      </span>
                    )}
                    <ExamRefsPopover refs={kp.exam_refs} />
                  </div>
                  <h3 className="text-base font-semibold text-zinc-950 tracking-tight">{kp.title}</h3>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEditorTarget({ open: true, item: kp })}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white hover:border-zinc-300 text-zinc-600 hover:text-zinc-950 text-xs font-medium transition cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    编辑
                  </button>
                  <button
                    type="button"
                    onClick={() => onPracticeKnowledgeWithAi(kp)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium transition cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    AI 就此出题
                  </button>
                </div>
              </div>

              <p className="text-sm text-zinc-700 leading-relaxed whitespace-pre-line">{kp.summary}</p>

              {kp.key_terms.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {kp.key_terms.map((t, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-800 text-xs font-medium"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              )}

              {(kp.mnemonics || kp.pitfalls) && (
                <div className="grid sm:grid-cols-2 gap-2.5 pt-1">
                  {kp.mnemonics && (
                    <div className="rounded-xl bg-amber-50/60 border border-amber-200/70 px-3 py-2 text-xs text-amber-950 flex items-start gap-2">
                      <Lightbulb className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <strong>巧记：</strong>
                        {kp.mnemonics}
                      </div>
                    </div>
                  )}
                  {kp.pitfalls && (
                    <div className="rounded-xl bg-rose-50/60 border border-rose-200/70 px-3 py-2 text-xs text-rose-950 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <div>
                        <strong>易错提醒：</strong>
                        {kp.pitfalls}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {kp.exam_history && (
                <div className="text-[11px] text-zinc-400 pt-1 border-t border-zinc-100">
                  <strong className="text-zinc-600">吉大历年考情：</strong>
                  {kp.exam_history}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {editorTarget.open && (
        <KnowledgeEditorModal
          initial={editorTarget.item}
          chapters={chapters}
          isAdmin={user.role === 'admin'}
          onClose={() => setEditorTarget({ open: false, item: null })}
          onSaved={(saved) => {
            setEditorTarget({ open: false, item: null });
            setItems((prev) => {
              const exists = prev.some((x) => x.id === saved.id);
              return exists ? prev.map((x) => (x.id === saved.id ? saved : x)) : [saved, ...prev];
            });
            onMetaRefresh?.();
          }}
          onDeleted={(id) => {
            setItems((prev) => prev.filter((x) => x.id !== id));
            onMetaRefresh?.();
          }}
        />
      )}
    </div>
  );
};
