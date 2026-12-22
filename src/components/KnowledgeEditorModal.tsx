import React, { useState } from 'react';
import { Loader2, Save, Trash2, X } from 'lucide-react';
import { api, ApiError } from '../api';
import type { ChapterMeta, KnowledgeItem } from '../types';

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
  initial?: KnowledgeItem | null;
  chapters: ChapterMeta[];
  isAdmin: boolean;
  onClose: () => void;
  onSaved: (item: KnowledgeItem) => void;
  onDeleted?: (id: number) => void;
}

export const KnowledgeEditorModal: React.FC<Props> = ({
  initial,
  chapters,
  isAdmin,
  onClose,
  onSaved,
  onDeleted,
}) => {
  const isEdit = Boolean(initial?.id);
  const chapterOptions = Array.from(new Set([...chapters.map((c) => c.name), ...DEFAULT_CHAPTERS]));

  const [chapter, setChapter] = useState(initial?.chapter || chapterOptions[0]);
  const [section, setSection] = useState(initial?.section || '');
  const [parentTopic, setParentTopic] = useState(initial?.parent_topic || '');
  const [title, setTitle] = useState(initial?.title || '');
  const [nodeType, setNodeType] = useState<'branch' | 'leaf'>(initial?.node_type || 'leaf');
  const [summary, setSummary] = useState(initial?.summary || '');
  const [keyTermsText, setKeyTermsText] = useState((initial?.key_terms || []).join('、'));
  const [mnemonics, setMnemonics] = useState(initial?.mnemonics || '');
  const [pitfalls, setPitfalls] = useState(initial?.pitfalls || '');
  const [examHistory, setExamHistory] = useState(initial?.exam_history || '');
  const [importance, setImportance] = useState(initial?.importance || 2);
  const [weight, setWeight] = useState(initial?.weight || 0);
  const [pageRef, setPageRef] = useState(initial?.page_ref || '');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        chapter,
        section,
        parent_topic: parentTopic,
        title,
        node_type: nodeType,
        summary,
        key_terms: keyTermsText
          .split(/[、,，\n]/)
          .map((s) => s.trim())
          .filter(Boolean),
        mnemonics,
        pitfalls,
        exam_history: examHistory,
        importance,
        ...(isAdmin ? { weight } : {}),
        page_ref: pageRef,
      };
      const res = isEdit
        ? await api<{ item: KnowledgeItem }>(`/api/knowledge/${initial!.id}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : await api<{ item: KnowledgeItem }>('/api/knowledge', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
      onSaved(res.item);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '保存失败');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!initial?.id || !window.confirm('确定删除这条知识点吗？')) return;
    setSaving(true);
    try {
      await api(`/api/knowledge/${initial.id}`, { method: 'DELETE' });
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
          <h3 className="font-bold text-stone-900 text-base">{isEdit ? '编辑知识点' : '新增知识点'}</h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-stone-100 text-stone-500 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1 text-sm">
          <div className="grid sm:grid-cols-3 gap-3">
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
            <div>
              <label className="block text-xs text-stone-500 mb-1">节点类型</label>
              <select
                value={nodeType}
                onChange={(e) => setNodeType(e.target.value as 'branch' | 'leaf')}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 outline-none"
              >
                <option value="branch">树状主干（必背默写）</option>
                <option value="leaf">黑体概念 / 定义</option>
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
              <label className="block text-xs text-stone-500 mb-1">上级主题节点</label>
              <input
                type="text"
                value={parentTopic}
                onChange={(e) => setParentTopic(e.target.value)}
                placeholder="如 矛盾的同一性"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 outline-none focus:border-red-700"
              />
            </div>
            <div>
              <label className="block text-xs text-stone-500 mb-1">来源页码</label>
              <input
                type="text"
                value={pageRef}
                onChange={(e) => setPageRef(e.target.value)}
                placeholder="如 马原-学小帮 p.26"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 outline-none focus:border-red-700"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-stone-500 mb-1">考点标题 *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3 py-2 outline-none focus:border-red-700"
            />
          </div>

          <div>
            <label className="block text-xs text-stone-500 mb-1">原理正文与分点总结 *</label>
            <textarea
              required
              rows={5}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="w-full rounded-xl border border-stone-300 p-3 outline-none focus:border-red-700"
            />
          </div>

          <div>
            <label className="block text-xs text-stone-500 mb-1">核心关键词（顿号或逗号分隔）</label>
            <input
              type="text"
              value={keyTermsText}
              onChange={(e) => setKeyTermsText(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3 py-2 outline-none focus:border-red-700"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-stone-500 mb-1">巧记口诀</label>
              <input
                type="text"
                value={mnemonics}
                onChange={(e) => setMnemonics(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 outline-none focus:border-red-700"
              />
            </div>
            <div>
              <label className="block text-xs text-stone-500 mb-1">易错提醒</label>
              <input
                type="text"
                value={pitfalls}
                onChange={(e) => setPitfalls(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 outline-none focus:border-red-700"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs text-stone-500 mb-1">吉大历年考情</label>
              <input
                type="text"
                value={examHistory}
                onChange={(e) => setExamHistory(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 outline-none focus:border-red-700"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs text-stone-500 mb-1">重要度</label>
                <select
                  value={importance}
                  onChange={(e) => setImportance(Number(e.target.value))}
                  className="w-full rounded-xl border border-stone-300 px-2 py-2 outline-none"
                >
                  <option value={3}>3·必考</option>
                  <option value={2}>2·常考</option>
                  <option value={1}>1·了解</option>
                </select>
              </div>
              {isAdmin && (
                <div>
                  <label className="block text-xs text-stone-500 mb-1">权重</label>
                  <input
                    type="number"
                    min={0}
                    value={weight}
                    onChange={(e) => setWeight(Number(e.target.value))}
                    className="w-full rounded-xl border border-stone-300 px-2 py-2 outline-none"
                  />
                </div>
              )}
            </div>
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
                  删除考点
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
