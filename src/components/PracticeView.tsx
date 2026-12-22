import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Cpu,
  Eye,
  Flame,
  Lightbulb,
  Loader2,
  Pencil,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  Shuffle,
  Sparkles,
  User as UserIcon,
  Users,
  XCircle,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { api, ApiError } from '../api';
import type { AiGradeResult, ChapterMeta, QuestionGlobalStats, QuestionItem, QuestionUserStats, User } from '../types';
import { QuestionEditorModal } from './QuestionEditorModal';
import {
  AnimatedTabs,
  BorderTrail,
  Disclosure,
  ExamRefsPopover,
  MotionCard,
  Spotlight,
  TextEffect,
} from './motion-primitives';

const PREFS_STORAGE_KEY = 'jlu_marx_practice_prefs_v1';

function loadSavedPracticePrefs(): {
  sourceMode: 'bank' | 'ai';
  chapter: string;
  qType: 'all' | 'cloze' | 'recitation';
  priority: string;
} {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { sourceMode: 'bank', chapter: 'all', qType: 'all', priority: 'smart' };
    const p = JSON.parse(raw) as Record<string, string>;
    return {
      sourceMode: p.sourceMode === 'ai' ? 'ai' : 'bank',
      chapter: typeof p.chapter === 'string' && p.chapter ? p.chapter : 'all',
      qType: p.qType === 'cloze' || p.qType === 'recitation' ? p.qType : 'all',
      priority: typeof p.priority === 'string' && p.priority ? p.priority : 'smart',
    };
  } catch {
    return { sourceMode: 'bank', chapter: 'all', qType: 'all', priority: 'smart' };
  }
}

interface Props {
  user: User;
  chapters: ChapterMeta[];
  initialFilter?: {
    mode?: 'bank' | 'ai';
    chapter?: string;
    priority?: string;
    knowledgeId?: number;
    knowledgeTitle?: string;
  } | null;
  onClearInitialFilter?: () => void;
  onMetaRefresh?: () => void;
}

export const PracticeView: React.FC<Props> = ({
  user,
  chapters,
  initialFilter,
  onClearInitialFilter,
  onMetaRefresh,
}) => {
  const initialPrefs = useRef(loadSavedPracticePrefs());
  const [sourceMode, setSourceMode] = useState<'bank' | 'ai'>(initialPrefs.current.sourceMode);
  const [chapter, setChapter] = useState(initialPrefs.current.chapter);
  const [qType, setQType] = useState<'all' | 'cloze' | 'recitation'>(initialPrefs.current.qType);
  const [priority, setPriority] = useState(initialPrefs.current.priority);
  const [customFocus, setCustomFocus] = useState('');
  const [targetKnowledge, setTargetKnowledge] = useState<{ id: number; title: string } | null>(null);

  const [question, setQuestion] = useState<QuestionItem | null>(null);
  const [aiQueue, setAiQueue] = useState<QuestionItem[]>([]);
  const [aiMeta, setAiMeta] = useState<{ mode: string; cachedTokens: number; promptTokens: number } | null>(null);
  const [seenIds, setSeenIds] = useState<number[]>([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [wrongRemovedNotice, setWrongRemovedNotice] = useState('');

  // Cloze state
  const [blankInputs, setBlankInputs] = useState<string[]>([]);
  const [clozeResult, setClozeResult] = useState<{
    isCorrect: boolean;
    score: number;
    blankResults: boolean[];
  } | null>(null);

  // Recitation state
  const [recitationText, setRecitationText] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [recitationSubmitted, setRecitationSubmitted] = useState(false);
  const [aiGrading, setAiGrading] = useState(false);
  const [aiGrade, setAiGrade] = useState<AiGradeResult | null>(null);
  const [aiGradeError, setAiGradeError] = useState('');

  // Save AI question state
  const [savingAi, setSavingAi] = useState(false);
  const [savedAiId, setSavedAiId] = useState<number | null>(null);

  const blankRefs = useRef<Array<HTMLInputElement | null>>([]);

  // Handle jump from Knowledge/Stats view
  useEffect(() => {
    if (!initialFilter) return;
    const nextMode = initialFilter.mode || 'bank';
    const nextChapter = initialFilter.chapter || 'all';
    const nextPriority = initialFilter.priority || 'smart';
    setSourceMode(nextMode);
    setChapter(nextChapter);
    setPriority(nextPriority);
    if (initialFilter.knowledgeId && initialFilter.knowledgeTitle) {
      setTargetKnowledge({ id: initialFilter.knowledgeId, title: initialFilter.knowledgeTitle });
    } else {
      setTargetKnowledge(null);
    }
    onClearInitialFilter?.();

    if (nextMode === 'ai') {
      void fetchAiBatch({
        chapter: nextChapter,
        type: 'all',
        knowledgeId: initialFilter.knowledgeId,
      });
    } else {
      void fetchBankQuestion({ chapter: nextChapter, type: 'all', priority: nextPriority, resetSeen: true });
    }
  }, [initialFilter]);

  // Persist filter preferences across reloads
  useEffect(() => {
    try {
      localStorage.setItem(
        PREFS_STORAGE_KEY,
        JSON.stringify({ sourceMode, chapter, qType, priority }),
      );
    } catch {
      // ignore storage errors
    }
  }, [sourceMode, chapter, qType, priority]);

  // Initial load on first mount
  useEffect(() => {
    if (!question && !initialFilter && sourceMode === 'bank') {
      void fetchBankQuestion({ chapter, type: qType, priority, resetSeen: true });
    }
  }, []);

  function resetCardState(q: QuestionItem | null) {
    setQuestion(q);
    setBlankInputs(q?.type === 'cloze' ? new Array(Math.max(1, q.blanks.length)).fill('') : []);
    setClozeResult(null);
    setRecitationText('');
    setRevealed(false);
    setShowHint(false);
    setRecitationSubmitted(false);
    setAiGrade(null);
    setAiGradeError('');
    setSavedAiId(null);
    setWrongRemovedNotice('');
    if (q?.type === 'cloze') {
      setTimeout(() => blankRefs.current[0]?.focus(), 50);
    }
  }

  async function fetchBankQuestion(opts?: {
    chapter?: string;
    type?: string;
    priority?: string;
    resetSeen?: boolean;
  }) {
    const ch = opts?.chapter ?? chapter;
    const tp = opts?.type ?? qType;
    const pr = opts?.priority ?? priority;
    const exclude = opts?.resetSeen ? [] : seenIds.slice(-60);

    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({
        chapter: ch,
        type: tp,
        priority: pr,
        limit: '1',
      });
      if (exclude.length > 0) qs.set('excludeIds', exclude.join(','));
      let res = await api<{ questions: QuestionItem[] }>(`/api/questions/random?${qs.toString()}`);

      if (res.questions.length === 0 && exclude.length > 0) {
        qs.delete('excludeIds');
        res = await api<{ questions: QuestionItem[] }>(`/api/questions/random?${qs.toString()}`);
        setSeenIds([]);
      }

      if (res.questions.length === 0) {
        resetCardState(null);
        setError('当前筛选条件下暂无题目，请尝试切换章节、题型或筛选范围。');
      } else {
        const nextQ = res.questions[0];
        if (nextQ.id) {
          setSeenIds((prev) => (opts?.resetSeen ? [nextQ.id!] : [...prev, nextQ.id!]));
        }
        resetCardState(nextQ);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '抽题失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  }

  async function fetchAiBatch(opts?: { chapter?: string; type?: string; knowledgeId?: number }) {
    const ch = opts?.chapter ?? chapter;
    const tp = opts?.type ?? qType;
    const kpId = opts?.knowledgeId ?? targetKnowledge?.id;

    setLoading(true);
    setError('');
    try {
      const res = await api<{
        questions: QuestionItem[];
        memoryModeUsed: string;
        usage: { promptTokens: number; completionTokens: number; cachedTokens: number };
      }>('/api/ai/generate', {
        method: 'POST',
        body: JSON.stringify({
          chapter: ch,
          type: tp === 'all' ? 'mixed' : tp,
          count: kpId ? 2 : 3,
          knowledgeId: kpId,
          highPriorityOnly: priority === 'high',
          customFocus: customFocus.trim() || undefined,
        }),
      });
      setAiMeta({
        mode: res.memoryModeUsed,
        cachedTokens: res.usage?.cachedTokens || 0,
        promptTokens: res.usage?.promptTokens || 0,
      });
      const [first, ...rest] = res.questions;
      setAiQueue(rest);
      resetCardState(first || null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'AI 出题失败');
    } finally {
      setLoading(false);
    }
  }

  function handleNext() {
    if (sourceMode === 'bank') {
      void fetchBankQuestion();
    } else if (aiQueue.length > 0) {
      const [next, ...rest] = aiQueue;
      setAiQueue(rest);
      resetCardState(next);
    } else {
      void fetchAiBatch();
    }
  }

  async function submitCloze() {
    if (!question || clozeResult) return;
    if (question.id) {
      try {
        const res = await api<{
          isCorrect: boolean;
          score: number;
          blankResults: boolean[];
          removedFromWrongBook?: boolean;
          wrongClearThreshold?: number;
          userStats?: QuestionUserStats;
          globalStats?: QuestionGlobalStats;
        }>(`/api/questions/${question.id}/attempt`, {
          method: 'POST',
          body: JSON.stringify({ answers: blankInputs }),
        });
        setClozeResult(res);
        if (res.removedFromWrongBook) {
          setWrongRemovedNotice(`已连续重刷答对 ${res.wrongClearThreshold ?? user.wrong_clear_threshold ?? 2} 次，本题已自动移出错题本！`);
        }
        if (res.userStats || res.globalStats) {
          setQuestion((prev) =>
            prev
              ? {
                  ...prev,
                  userStats: res.userStats ?? prev.userStats,
                  globalStats: res.globalStats ?? prev.globalStats,
                }
              : null,
          );
        }
      } catch (err) {
        setError(err instanceof ApiError ? err.message : '提交判分失败');
      }
    } else {
      const norm = (s: string) =>
        s.trim().toLowerCase().replace(/[《》「」『』“”"‘’'`·・，。、；：！？（）()【】\[\]\s\-—]/g, '');
      const blankResults = question.blanks.map((exp, i) => {
        const actual = norm(blankInputs[i] || '');
        if (!actual) return false;
        return exp
          .split(/[\/｜|]/)
          .map(norm)
          .filter(Boolean)
          .some((c) => c === actual);
      });
      const matched = blankResults.filter(Boolean).length;
      const score = question.blanks.length ? Math.round((matched / question.blanks.length) * 100) : 0;
      setClozeResult({ isCorrect: matched === question.blanks.length, score, blankResults });
    }
  }

  async function recordRecitation(rating: 'mastered' | 'fuzzy' | 'forgot', aiResult?: AiGradeResult) {
    if (!question) return;
    setRecitationSubmitted(true);
    if (!question.id) return;
    try {
      const res = await api<{
        removedFromWrongBook?: boolean;
        wrongClearThreshold?: number;
        userStats?: QuestionUserStats;
        globalStats?: QuestionGlobalStats;
      }>(`/api/questions/${question.id}/attempt`, {
        method: 'POST',
        body: JSON.stringify({
          recitationText,
          selfRating: rating,
          aiScore: aiResult?.score,
          aiFeedback: aiResult?.feedback,
        }),
      });
      if (res.removedFromWrongBook) {
        setWrongRemovedNotice(`已连续重刷答对 ${res.wrongClearThreshold ?? user.wrong_clear_threshold ?? 2} 次，本题已自动移出错题本！`);
      }
      if (res.userStats || res.globalStats) {
        setQuestion((prev) =>
          prev
            ? {
                ...prev,
                userStats: res.userStats ?? prev.userStats,
                globalStats: res.globalStats ?? prev.globalStats,
              }
            : null,
        );
      }
    } catch {
      // ignore non-blocking stat error
    }
  }

  async function runAiGrade() {
    if (!question || !recitationText.trim()) return;
    setAiGrading(true);
    setAiGradeError('');
    try {
      const res = await api<AiGradeResult>('/api/ai/grade', {
        method: 'POST',
        body: JSON.stringify({
          prompt: question.prompt,
          answer_points: question.answer_points,
          full_answer: question.full_answer,
          userAnswer: recitationText,
        }),
      });
      setAiGrade(res);
      setRevealed(true);
      await recordRecitation(res.score >= 85 ? 'mastered' : res.score >= 60 ? 'fuzzy' : 'forgot', res);
    } catch (err) {
      setAiGradeError(err instanceof ApiError ? err.message : 'AI 批改失败');
    } finally {
      setAiGrading(false);
    }
  }

  async function toggleBookmark() {
    if (!question?.id) return;
    try {
      const res = await api<{ bookmarked: boolean }>(`/api/questions/${question.id}/bookmark`, { method: 'POST' });
      setQuestion((prev) =>
        prev
          ? {
              ...prev,
              userStats: {
                attempts: prev.userStats?.attempts || 0,
                correct: prev.userStats?.correct || 0,
                wrong: prev.userStats?.wrong || 0,
                mastery: prev.userStats?.mastery || 0,
                bookmarked: res.bookmarked,
              },
            }
          : null,
      );
    } catch {
      // ignore
    }
  }

  async function saveAiQuestionToBank() {
    if (!question || question.id || savingAi) return;
    setSavingAi(true);
    try {
      const res = await api<{ id: number }>('/api/questions/save-ai', {
        method: 'POST',
        body: JSON.stringify(question),
      });
      setSavedAiId(res.id);
      setQuestion((prev) => (prev ? { ...prev, id: res.id, source: 'ai' } : null));
      onMetaRefresh?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '保存入库失败');
    } finally {
      setSavingAi(false);
    }
  }

  function renderClozePrompt(q: QuestionItem) {
    const parts = q.prompt.split(/_{2,}/);
    const blankCount = Math.max(q.blanks.length, parts.length - 1);

    return (
      <div className="text-lg sm:text-[19px] leading-[2.1] text-zinc-900 font-normal">
        {parts.map((part, idx) => (
          <React.Fragment key={idx}>
            <span>{part}</span>
            {idx < blankCount && (
              <span className="inline-flex items-center mx-1.5 align-baseline">
                <input
                  ref={(el) => {
                    blankRefs.current[idx] = el;
                  }}
                  type="text"
                  disabled={Boolean(clozeResult)}
                  value={blankInputs[idx] || ''}
                  onChange={(e) => {
                    const next = [...blankInputs];
                    next[idx] = e.target.value;
                    setBlankInputs(next);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (idx + 1 < blankCount) {
                        blankRefs.current[idx + 1]?.focus();
                      } else {
                        void submitCloze();
                      }
                    }
                  }}
                  style={{ width: `${Math.max(8, Math.min(22, (q.blanks[idx]?.length || 6) * 1.6 + 3))}ch` }}
                  placeholder={`空 ${idx + 1}`}
                  className={`cloze-input px-2 py-0.5 text-center rounded-t-md font-medium text-base sm:text-lg ${
                    clozeResult
                      ? clozeResult.blankResults[idx]
                        ? '!bg-emerald-50 !border-emerald-600 text-emerald-800'
                        : '!bg-rose-50 !border-rose-600 text-rose-800 line-through'
                      : 'text-zinc-950'
                  }`}
                />
                {clozeResult && !clozeResult.blankResults[idx] && (
                  <span className="ml-1.5 px-2 py-0.5 rounded-md bg-emerald-50 ring-1 ring-emerald-200 text-emerald-800 text-sm font-medium">
                    {q.blanks[idx]}
                  </span>
                )}
              </span>
            )}
          </React.Fragment>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Mode Switch & Filters */}
      <MotionCard className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <AnimatedTabs
            items={[
              { id: 'bank', label: '题库随机抽题', icon: <Shuffle className="w-3.5 h-3.5" /> },
              { id: 'ai', label: 'AI 持久记忆出题', icon: <Sparkles className="w-3.5 h-3.5" /> },
            ]}
            activeId={sourceMode}
            onChange={(m) => {
              setSourceMode(m);
              if (m === 'bank') {
                setTargetKnowledge(null);
                void fetchBankQuestion({ resetSeen: true });
              }
            }}
            itemClassName="px-3.5 py-1.5 text-xs sm:text-sm"
            layoutPrefix="practice-mode"
          />

          <button
            type="button"
            disabled={loading}
            onClick={() => (sourceMode === 'bank' ? void fetchBankQuestion() : void fetchAiBatch())}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 disabled:opacity-60 text-white text-xs sm:text-sm font-medium transition cursor-pointer"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            {sourceMode === 'bank' ? '换一道随机题' : '让 AI 现场出题'}
          </button>
        </div>

        {/* Filter Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-zinc-500 mb-1">章节范围</label>
            <select
              value={chapter}
              onChange={(e) => {
                const v = e.target.value;
                setChapter(v);
                setTargetKnowledge(null);
                if (sourceMode === 'bank') void fetchBankQuestion({ chapter: v, resetSeen: true });
              }}
              className="w-full rounded-xl mp-input px-3 py-2 text-xs sm:text-sm text-zinc-800"
            >
              <option value="all">全部章节（全书随机）</option>
              {chapters.map((ch) => (
                <option key={ch.name} value={ch.name}>
                  {ch.name}（{ch.totalQuestions}题）
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-zinc-500 mb-1">提问方式</label>
            <AnimatedTabs
              items={[
                { id: 'all', label: '混合' },
                { id: 'cloze', label: '填空' },
                { id: 'recitation', label: '默写' },
              ]}
              activeId={qType}
              onChange={(val) => {
                setQType(val);
                if (sourceMode === 'bank') void fetchBankQuestion({ type: val, resetSeen: true });
              }}
              className="w-full"
              itemClassName="flex-1 py-1.5"
              layoutPrefix="qtype-filter"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-zinc-500 mb-1">
              {sourceMode === 'bank' ? '抽题策略' : '出题侧重（可选）'}
            </label>
            {sourceMode === 'bank' ? (
              <select
                value={priority}
                onChange={(e) => {
                  const v = e.target.value;
                  setPriority(v);
                  void fetchBankQuestion({ priority: v, resetSeen: true });
                }}
                className="w-full rounded-xl mp-input px-3 py-2 text-xs sm:text-sm text-zinc-800"
              >
                <option value="smart">智能优先（错题 / 高权重 / 未做优先）</option>
                <option value="weighted">按考试权重优先（真题高频先考）</option>
                <option value="high">仅高频 / 必考重点</option>
                <option value="wrong">仅我的错题本</option>
                <option value="unmastered">仅未掌握题目</option>
                <option value="bookmarked">仅我的收藏夹</option>
                <option value="all">全库纯随机</option>
              </select>
            ) : (
              <input
                type="text"
                value={customFocus}
                onChange={(e) => setCustomFocus(e.target.value)}
                placeholder="如：易混概念对比 / 论述题要点"
                className="w-full rounded-xl mp-input px-3 py-2 text-xs sm:text-sm"
              />
            )}
          </div>
        </div>

        {sourceMode === 'ai' && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-zinc-600 border-t border-zinc-100">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-zinc-100 text-zinc-700 border border-zinc-200 font-medium text-[11px]">
                <Cpu className="w-3.5 h-3.5 text-zinc-500" />
                {aiMeta?.mode || '点击「让 AI 现场出题」即可从本地持久知识库或云端缓存实时出题'}
              </span>
              {aiMeta && aiMeta.cachedTokens > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono text-[11px]">
                  命中缓存 {aiMeta.cachedTokens.toLocaleString()} tokens
                </span>
              )}
              {targetKnowledge && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-zinc-900 text-zinc-100 text-[11px]">
                  定向考点：{targetKnowledge.title}
                  <button
                    type="button"
                    onClick={() => setTargetKnowledge(null)}
                    className="ml-1 hover:text-rose-300 font-bold cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              )}
            </div>
            {aiQueue.length > 0 && <span className="text-zinc-400 font-mono text-[11px]">本批还剩 {aiQueue.length} 道待练</span>}
          </div>
        )}
      </MotionCard>

      {/* Error Banner */}
      {error && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-xs sm:text-sm text-rose-800 flex items-center justify-between">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => (sourceMode === 'bank' ? void fetchBankQuestion({ resetSeen: true }) : void fetchAiBatch())}
            className="px-3 py-1 rounded-lg bg-zinc-950 text-white text-xs cursor-pointer"
          >
            重试
          </button>
        </div>
      )}

      {/* Main Question Card */}
      {loading ? (
        <div className="mp-surface rounded-2xl p-14 flex flex-col items-center justify-center text-zinc-500">
          <Loader2 className="w-6 h-6 animate-spin text-zinc-900 mb-3" />
          <p className="text-xs font-mono">{sourceMode === 'ai' ? 'AI 正在结合马原知识库为您命制题目...' : '正在抽取题目...'}</p>
        </div>
      ) : question ? (
        <AnimatePresence mode="wait">
          <motion.div
            key={`${question.id ?? 'ai'}-${question.prompt.slice(0, 24)}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="relative rounded-2xl border border-zinc-200/85 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.03)]"
          >
            <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
              <Spotlight size={260} />
              {(question.weight ?? 0) >= 3 && (
                <BorderTrail
                  className="bg-gradient-to-l from-rose-500/60 via-zinc-900/35 to-transparent"
                  size={84}
                  duration={7}
                />
              )}
            </div>

            {/* Card Header */}
            <div className="relative z-20 px-5 sm:px-7 py-3.5 bg-zinc-50/70 border-b border-zinc-200/70 rounded-t-2xl flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                    question.type === 'cloze'
                      ? 'bg-zinc-950 text-white'
                      : 'bg-zinc-900/10 text-zinc-900 ring-1 ring-zinc-900/10'
                  }`}
                >
                  {question.type === 'cloze' ? '填空抽测' : '要点默写'}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-white border border-zinc-200 text-zinc-700 text-[11px] font-medium">
                  {question.chapter}
                </span>
                {question.importance >= 3 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200/80 text-amber-800 text-[11px] font-medium">
                    <Flame className="w-3 h-3 text-amber-600" />
                    高频必考
                  </span>
                )}
                {(question.weight ?? 0) > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200/80 text-rose-700 font-mono text-[11px] font-semibold tabular-nums">
                    权重 +{question.weight}
                  </span>
                )}
                {question.page_ref && (
                  <span className="text-[11px] font-mono text-zinc-400">{question.page_ref}</span>
                )}
                <ExamRefsPopover refs={question.exam_refs} />
              </div>

              <div className="flex items-center gap-1.5">
                {!question.id && (
                  <button
                    type="button"
                    disabled={savingAi || Boolean(savedAiId)}
                    onClick={saveAiQuestionToBank}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white hover:border-zinc-400 text-zinc-800 text-xs font-medium transition cursor-pointer"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    {savedAiId ? '已入库' : savingAi ? '保存中...' : '收入公共题库'}
                  </button>
                )}
                {question.id && (
                  <>
                    <button
                      type="button"
                      onClick={() => setEditing(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white hover:border-zinc-300 text-zinc-600 hover:text-zinc-950 text-xs font-medium transition cursor-pointer"
                      title="编辑本题内容与答案"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      编辑本题
                    </button>
                    <button
                      type="button"
                      onClick={toggleBookmark}
                      className={`p-1.5 rounded-lg border transition cursor-pointer ${
                        question.userStats?.bookmarked
                          ? 'bg-amber-50 border-amber-300 text-amber-600'
                          : 'bg-white border-zinc-200 text-zinc-400 hover:text-zinc-900'
                      }`}
                      title={question.userStats?.bookmarked ? '取消收藏' : '加入收藏'}
                    >
                      <Bookmark className="w-4 h-4 fill-current" />
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Card Body */}
            <div className="relative z-10 p-5 sm:p-7 space-y-5">
              {question.topic && (
                <div className="text-xs font-medium text-zinc-500 tracking-wide">
                  考点：{question.section ? `${question.section} · ` : ''}{question.topic}
                </div>
              )}

              {/* CLOZE QUESTION */}
              {question.type === 'cloze' ? (
                <div className="space-y-6">
                  {renderClozePrompt(question)}

                  {question.hint && !clozeResult && (
                    <div>
                      <button
                        type="button"
                        onClick={() => setShowHint((v) => !v)}
                        className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-950 font-medium transition cursor-pointer"
                      >
                        <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
                        {showHint ? '收起提示' : '查看巧记 / 提示'}
                      </button>
                      <Disclosure open={showHint}>
                        <div className="mt-2 rounded-xl bg-amber-50/70 border border-amber-200/80 px-3.5 py-2.5 text-xs sm:text-sm text-amber-950">
                          {question.hint}
                        </div>
                      </Disclosure>
                    </div>
                  )}

                  {!clozeResult ? (
                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={submitCloze}
                        className="px-5 py-2.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-sm font-medium transition cursor-pointer"
                      >
                        提交核对（Enter）
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBlankInputs(question.blanks.map(() => ''));
                          void submitCloze();
                        }}
                        className="px-4 py-2.5 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 text-sm transition cursor-pointer"
                      >
                        直接看答案
                      </button>
                    </div>
                  ) : (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="space-y-4 pt-4 border-t border-zinc-100"
                    >
                      <div
                        className={`rounded-xl p-4 flex items-center justify-between ${
                          clozeResult.isCorrect
                            ? 'bg-emerald-50/80 border border-emerald-200 text-emerald-900'
                            : 'bg-rose-50/80 border border-rose-200 text-rose-900'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 text-sm font-semibold">
                          {clozeResult.isCorrect ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <XCircle className="w-4 h-4 text-rose-600" />
                          )}
                          {clozeResult.isCorrect ? '全部填对！掌握得很扎实' : `得分 ${clozeResult.score} 分，请重点记忆标绿关键词`}
                        </div>
                        <span className="text-xs font-mono tabular-nums opacity-80">{clozeResult.score}/100</span>
                      </div>

                      <div className="rounded-xl bg-zinc-50/90 border border-zinc-200/80 p-4 space-y-2 text-sm">
                        <div className="font-semibold text-zinc-900 text-xs uppercase tracking-wider">完整标准表述</div>
                        <p className="text-zinc-800 leading-relaxed">{question.full_answer}</p>
                        {question.hint && (
                          <p className="text-amber-900 bg-amber-50/80 border border-amber-200/70 rounded-lg px-3 py-1.5 text-xs">
                            巧记提示：{question.hint}
                          </p>
                        )}
                        {question.explanation && (
                          <p className="text-zinc-500 text-xs leading-relaxed pt-2 border-t border-zinc-200/60">
                            解析与考情：{question.explanation}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-end gap-2.5">
                        <button
                          type="button"
                          onClick={() => resetCardState(question)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 text-sm transition cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          再默一遍
                        </button>
                        <button
                          type="button"
                          onClick={handleNext}
                          className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-sm font-medium transition cursor-pointer"
                        >
                          下一题
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </motion.div>
                  )}
                </div>
              ) : (
                /* RECITATION QUESTION */
                <div className="space-y-5">
                  <TextEffect as="h2" className="text-xl sm:text-2xl font-semibold text-zinc-950 tracking-tight leading-snug">
                    {question.prompt}
                  </TextEffect>

                  {question.hint && (
                    <div>
                      <button
                        type="button"
                        onClick={() => setShowHint((v) => !v)}
                        className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-950 font-medium transition cursor-pointer"
                      >
                        <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
                        {showHint ? '收起巧记提示' : '偷看巧记口诀 / 关键词提示'}
                      </button>
                      <Disclosure open={showHint}>
                        <div className="mt-2 rounded-xl bg-amber-50/70 border border-amber-200/80 px-3.5 py-2.5 text-xs sm:text-sm text-amber-950">
                          {question.hint}
                        </div>
                      </Disclosure>
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1.5">
                      默写区（支持直接默写后点「AI 逐点批改」，或在脑中背诵后直接展开标准采分点自评）
                    </label>
                    <textarea
                      rows={5}
                      value={recitationText}
                      onChange={(e) => setRecitationText(e.target.value)}
                      placeholder="请在此默写要点（建议分点作答，例如 1. ... 2. ...）"
                      className="w-full rounded-xl mp-input p-3.5 text-sm leading-relaxed"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setRevealed(true)}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-sm font-medium transition cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                      核对标准采分点
                    </button>
                    <button
                      type="button"
                      disabled={aiGrading || !recitationText.trim()}
                      onClick={runAiGrade}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-zinc-200 bg-white hover:border-zinc-400 disabled:opacity-50 text-zinc-900 text-sm font-medium transition cursor-pointer"
                    >
                      {aiGrading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-amber-500" />}
                      AI 逐点语义批改
                    </button>
                  </div>

                  {aiGradeError && (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
                      {aiGradeError}
                    </div>
                  )}

                  {/* AI Grade Result */}
                  {aiGrade && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 space-y-2.5 text-sm"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-zinc-950 flex items-center gap-1.5 text-xs">
                          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                          AI 语义批改结果
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-mono text-xs font-semibold tabular-nums ${
                            aiGrade.score >= 80
                              ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                              : aiGrade.score >= 60
                                ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
                                : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                          }`}
                        >
                          {aiGrade.score} / 100
                        </span>
                      </div>
                      {aiGrade.matched_points.length > 0 && (
                        <div className="text-xs text-emerald-800">
                          <strong>已答对要点：</strong>
                          {aiGrade.matched_points.join('；')}
                        </div>
                      )}
                      {aiGrade.missed_points.length > 0 && (
                        <div className="text-xs text-rose-700">
                          <strong>遗漏/偏差要点：</strong>
                          {aiGrade.missed_points.join('；')}
                        </div>
                      )}
                      {aiGrade.feedback && <p className="text-xs text-zinc-600 leading-relaxed">{aiGrade.feedback}</p>}
                    </motion.div>
                  )}

                  {/* Standard Answer Points */}
                  <Disclosure open={revealed}>
                    <div className="space-y-4 pt-4 border-t border-zinc-100">
                      <div className="rounded-xl bg-zinc-50/90 border border-zinc-200/80 p-4 sm:p-5 space-y-3">
                        <div className="font-semibold text-zinc-900 text-xs uppercase tracking-wider">标准采分点清单</div>
                        {question.answer_points.length > 0 ? (
                          <ul className="space-y-2.5">
                            {question.answer_points.map((pt, idx) => (
                              <li key={idx} className="flex items-start gap-2.5 text-sm text-zinc-800 leading-relaxed">
                                <span className="shrink-0 w-5 h-5 rounded-md bg-zinc-900 text-white font-mono text-[11px] font-medium flex items-center justify-center mt-0.5">
                                  {idx + 1}
                                </span>
                                <span>{pt}</span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-sm text-zinc-800 leading-relaxed whitespace-pre-line">
                            {question.full_answer}
                          </p>
                        )}

                        {question.explanation && (
                          <div className="pt-2.5 border-t border-zinc-200/70 text-xs text-zinc-500 leading-relaxed">
                            <strong className="text-zinc-700">考情与易错提示：</strong>
                            {question.explanation}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        {!recitationSubmitted ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs text-zinc-500 mr-1">记录本次背诵掌握度：</span>
                            <button
                              type="button"
                              onClick={() => void recordRecitation('mastered')}
                              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition cursor-pointer"
                            >
                              完全掌握
                            </button>
                            <button
                              type="button"
                              onClick={() => void recordRecitation('fuzzy')}
                              className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-medium transition cursor-pointer"
                            >
                              有点模糊
                            </button>
                            <button
                              type="button"
                              onClick={() => void recordRecitation('forgot')}
                              className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium transition cursor-pointer"
                            >
                              没记住（入错题本）
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-emerald-700 font-medium flex items-center gap-1">
                            <CheckCircle2 className="w-4 h-4" />
                            已记录本次掌握情况
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={handleNext}
                          className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-sm font-medium transition cursor-pointer"
                        >
                          下一题
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </Disclosure>
                </div>
              )}
            </div>

            {wrongRemovedNotice && (
              <div className="relative z-10 mx-5 sm:mx-7 mb-4 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-medium text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                {wrongRemovedNotice}
              </div>
            )}

            {/* Per-Question Personal & Global Stats Footer */}
            {question.id && (
              <div className="relative z-10 px-5 sm:px-7 py-3 bg-zinc-50/80 border-t border-zinc-200/70 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 font-medium text-zinc-700">
                    <UserIcon className="w-3.5 h-3.5 text-zinc-500" />
                    我的：
                  </span>
                  <span className="tabular-nums">
                    刷了 <strong className="text-zinc-900">{question.userStats?.attempts ?? 0}</strong> 次 · 错了{' '}
                    <strong className="text-rose-700">{question.userStats?.wrong ?? 0}</strong> 次 · 正确率{' '}
                    <strong className="text-emerald-700">
                      {question.userStats && question.userStats.attempts > 0
                        ? `${question.userStats.accuracy ?? Math.round((question.userStats.correct / question.userStats.attempts) * 100)}%`
                        : '暂无'}
                    </strong>
                  </span>
                  {question.userStats?.inWrongBook && (user.wrong_clear_threshold ?? 2) > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-rose-50 ring-1 ring-rose-200 text-rose-700 font-medium">
                      错题本中（连对 {question.userStats.consecutiveCorrect ?? 0}/{user.wrong_clear_threshold ?? 2}）
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 text-zinc-400 tabular-nums">
                  <Users className="w-3.5 h-3.5 text-zinc-400" />
                  <span>
                    全站：刷了 <strong className="text-zinc-700">{question.globalStats?.attempts ?? 0}</strong> 次 · 错了{' '}
                    <strong className="text-zinc-700">{question.globalStats?.wrong ?? 0}</strong> 次 · 正确率{' '}
                    <strong className="text-zinc-700">
                      {question.globalStats && question.globalStats.attempts > 0 && question.globalStats.accuracy !== null
                        ? `${question.globalStats.accuracy}%`
                        : '暂无'}
                    </strong>
                  </span>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      ) : (
        <div className="mp-surface rounded-2xl p-12 text-center text-zinc-500 text-sm">
          {sourceMode === 'ai'
            ? '点击上方「让 AI 现场出题」按钮，AI 将直接基于持久化的双教材知识库为您生成新鲜填空/默写题。'
            : '暂无匹配题目，请调整上方筛选条件。'}
        </div>
      )}

      {editing && question && (
        <QuestionEditorModal
          initial={question}
          chapters={chapters}
          isAdmin={user.role === 'admin'}
          onClose={() => setEditing(false)}
          onSaved={(updated) => {
            setEditing(false);
            resetCardState(updated);
            onMetaRefresh?.();
          }}
          onDeleted={() => {
            setEditing(false);
            onMetaRefresh?.();
            handleNext();
          }}
        />
      )}
    </div>
  );
};
