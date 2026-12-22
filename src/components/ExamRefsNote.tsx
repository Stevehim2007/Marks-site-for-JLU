import React, { useState } from 'react';

export const ExamRefsNote: React.FC<{ refs?: string[]; compact?: boolean }> = ({ refs, compact = false }) => {
  const [expanded, setExpanded] = useState(false);
  if (!refs || refs.length === 0) return null;

  const previewCount = compact ? 1 : 2;
  const visible = expanded ? refs : refs.slice(0, previewCount);
  const hiddenCount = refs.length - previewCount;

  return (
    <div className="rounded-xl border border-stone-200/80 bg-stone-50/80 px-3 py-2 text-[11px] leading-relaxed text-stone-500">
      <div className="flex items-center justify-between gap-2 mb-1">
        <span className="font-medium text-stone-600">关联考题出处（共 {refs.length} 题）</span>
        {hiddenCount > 0 && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="text-[11px] font-medium text-red-800 hover:underline cursor-pointer"
          >
            {expanded ? '收起' : `展开其余 ${hiddenCount} 题`}
          </button>
        )}
      </div>
      <ul className="space-y-1">
        {visible.map((ref, i) => {
          const match = ref.match(/^(\[[^\]]+\])\s*(.*)$/);
          const tag = match ? match[1].slice(1, -1) : '';
          const stem = match ? match[2] : ref;
          const isZhenti = tag.startsWith('真题');
          return (
            <li key={i} className="flex items-baseline gap-1.5">
              {tag && (
                <span
                  className={`shrink-0 rounded px-1.5 py-0.25 font-mono text-[10px] font-medium ${
                    isZhenti
                      ? 'bg-rose-100 text-rose-800'
                      : 'bg-stone-200/80 text-stone-700'
                  }`}
                >
                  {tag}
                </span>
              )}
              <span className="text-stone-500 break-words">{stem}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
