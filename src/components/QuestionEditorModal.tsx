import React, { useState } from 'react';
import { Loader2, Save, Trash2, X } from 'lucide-react';
import { api, ApiError } from '../api';
import type { ChapterMeta, QuestionItem } from '../types';

const DEFAULT_CHAPTERS = [
  '导论',
  '第一章 世界的物质性及发展规律',
  '第二章 实践与认识及其发展规律',
  '第三章 人类社会及其发展规律',
  '第四章 资本主义的本质及规律',
  '第五章 资本主义的发展及其趋势',
  '第六章 社会主义的发展及其规律',
  '第七章 共产主义崇高理想及其最终实现',
  '论述与材料分析专题',
];

interface Props {
  initial?: QuestionItem | null;
  chapters: ChapterMeta[];
  isAdmin: boolean;
  onClose: () => void;
  onSaved: (question: QuestionItem) => void;
  onDeleted?: (id: number) => void;
}

export const QuestionEditorModal: React.FC<Props> = ({
  initial,
  chapters,
  isAdmin,
  onClose,
  onSaved,
  onDeleted,
}) => {
  const isEdit = Boolean(initial?.id);
  const chapterOptions = Array.from(new Set([...chapters.map((c) => c.name), ...DEFAULT_CHAPTERS]));

  const [type, setType] = useState<'cloze' | 'recitation'>(initial?.type || 'cloze');
  const [chapter, setChapter] = useState(initial?.chapter || chapterOptions[0]);
  const [section, setSection] = useState(initial?.section || '');
  const [topic, setTopic] = useState(initial?.topic || '');
  const [prompt, setPrompt] = useState(initial?.prompt || '');
  const [blanksText, setBlanksText] = useState((initial?.blanks || []).join('\n'));
  const [pointsText, setPointsText] = useState((initial?.answer_points || []).join('\n'));
  const [fullAnswer, setFullAnswer] = useState(initial?.full_answer || '');
  const [hint, setHint] = useState(initial?.hint || '');
  const [explanation, setExplanation] = useState(initial?.explanation || '');
  const [importance, setImportance] = useState(initial?.importance || 2);
  const [weight, setWeight] = useState(initial?.weight || 0);
  const [pageRef, setPageRef] = useState(initial?.page_ref || '');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const slotCount = (prompt.replace(/[_＿]{2,}/g, '____').match(/____/g) || []).length;
  const blankLines = blanksText
    .split(/\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        type,
        chapter,
        section,
        topic,
        prompt,
        blanks: type === 'cloze' ? blankLines : [],
        answer_points:
          type === 'recitation'
            ? pointsText
                .split(/\n/)
                .map((s) => s.trim())
                .filter(Boolean)
            : [],
        full_answer: fullAnswer,
        hint,
        explanation,
        importance,
        ...(isAdmin ? { weight } : {}),
        page_ref: pageRef,
      };

      const res = isEdit
        ? await api<{ question: QuestionItem }>(`/api/questions/${initial!.id}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : await api<{ question: QuestionItem }>('/api/questions', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
      onSaved(res.question);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '保存失败');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!initial?.id || !window.confirm('确定删除这道题吗？删除后无法恢复。')) return;
    setSaving(true);
    try {
      await api(`/api/questions/${initial.id}`, { method: 'DELETE' });
      onDeleted?.(initial.id);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '删除失败');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl border border-stone-200 shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between">
          <h3 className="font-bold text-stone-900 text-base">{isEdit ? '编辑题目' : '新增题目'}</h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-stone-100 text-stone-500 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1 text-sm">
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-stone-500 mb-1">题型</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as 'cloze' | 'recitation')}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 outline-none focus:border-red-700"
              >
                <option value="cloze">填空题 (Cloze)</option>
                <option value="recitation">默写题 (Recitation)</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-stone-500 mb-1">章节</label>
              <select
                value={chapter}
                onChange={(e) => setChapter(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 outline-none focus:border-red-700"
              >
                {chapterOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-stone-500 mb-1">小节</label>
              <input
                type="text"
                value={section}
                onChange={(e) => setSection(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 outline-none focus:border-red-700"
              />
            </div>
            <div>
              <label className="block text-xs text-stone-500 mb-1">所属考点</label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 outline-none focus:border-red-700"
              />
            </div>
            <div>
              <label className="block text-xs text-stone-500 mb-1">来源页码</label>
              <input
                type="text"
                value={pageRef}
                onChange={(e) => setPageRef(e.target.value)}
                placeholder="如 马原-学小帮 p.28"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 outline-none focus:border-red-700"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs text-stone-500">
                题干 {type === 'cloze' && <span className="text-red-700">（用四个下划线 ____ 表示挖空）</span>}
              </label>
              {type === 'cloze' && (
                <span className={`text-xs font-mono ${slotCount === blankLines.length && slotCount > 0 ? 'text-emerald-700' : 'text-amber-700'}`}>
                  挖空数：{slotCount} / 答案行：{blankLines.length}
                </span>
              )}
            </div>
            <textarea
              required
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full rounded-xl border border-stone-300 p-3 outline-none focus:border-red-700"
            />
          </div>

          {type === 'cloze' ? (
            <div>
              <label className="block text-xs text-stone-500 mb-1">
                填空标准答案（每行对应一个 ____；同一空支持用 / 分隔同义答案，如 唯物史观/历史唯物主义）
              </label>
              <textarea
                required
                rows={3}
                value={blanksText}
                onChange={(e) => setBlanksText(e.target.value)}
                className="w-full rounded-xl border border-stone-300 p-3 font-mono text-xs outline-none focus:border-red-700"
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs text-stone-500 mb-1">标准采分点（每行一条采分要点）</label>
              <textarea
                required
                rows={5}
                value={pointsText}
                onChange={(e) => setPointsText(e.target.value)}
                className="w-full rounded-xl border border-stone-300 p-3 outline-none focus:border-red-700"
              />
            </div>
          )}

          <div>
            <label className="block text-xs text-stone-500 mb-1">完整标准表述 / 原文答案</label>
            <textarea
              rows={2}
              value={fullAnswer}
              onChange={(e) => setFullAnswer(e.target.value)}
              className="w-full rounded-xl border border-stone-300 p-3 outline-none focus:border-red-700"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-stone-500 mb-1">巧记口诀 / 提示</label>
              <input
                type="text"
                value={hint}
                onChange={(e) => setHint(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 outline-none focus:border-red-700"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs text-stone-500 mb-1">重要度</label>
                <select
                  value={importance}
                  onChange={(e) => setImportance(Number(e.target.value))}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 outline-none"
                >
                  <option value={3}>3 · 高频必考</option>
                  <option value={2}>2 · 常考重点</option>
                  <option value={1}>1 · 一般了解</option>
                </select>
              </div>
              {isAdmin && (
                <div>
                  <label className="block text-xs text-stone-500 mb-1">考试权重</label>
                  <input
                    type="number"
                    min={0}
                    value={weight}
                    onChange={(e) => setWeight(Number(e.target.value))}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 outline-none"
                  />
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs text-stone-500 mb-1">解析 / 易错提醒 / 历年考频</label>
            <textarea
              rows={2}
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              className="w-full rounded-xl border border-stone-300 p-3 outline-none focus:border-red-700"
            />
          </div>

          {error && <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2 text-xs text-red-700">{error}</div>}

          <div className="flex items-center justify-between pt-2 border-t border-stone-100">
            <div>
              {isEdit && isAdmin && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleDelete}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-medium cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  删除题目
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-stone-300 text-stone-700 hover:bg-stone-50 text-sm cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-red-800 hover:bg-red-900 disabled:opacity-60 text-white text-sm font-medium cursor-pointer"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                保存修改
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
