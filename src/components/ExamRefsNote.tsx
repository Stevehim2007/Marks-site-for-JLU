import React, { useState } from 'react';

function parseShortRef(raw: string): { isZhenti: boolean; label: string } {
  const m = raw.match(/^\[([^\]]+)\]/);
  const inside = m ? m[1] : raw;
  // Strip trailing " +1.5" weight suffix so only source, page number, and question number remain
  const cleaned = inside.replace(/\s*\+[0-9.]+\s*$/, '').trim();
  return {
    isZhenti: cleaned.startsWith('真题'),
    label: cleaned,
  };
}

export const ExamRefsPopover: React.FC<{ refs?: string[] }> = ({ refs }) => {
  const [open, setOpen] = useState(false);
  if (!refs || refs.length === 0) return null;

  const items = refs.map(parseShortRef);

  return (
    <span
      className="relative inline-flex items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="text-[11px] text-stone-400 hover:text-red-800 underline decoration-dotted underline-offset-2 transition cursor-pointer"
      >
        出处
      </button>

      {open && (
        <div className="absolute left-0 top-full pt-1.5 z-40 card-enter">
          <div className="w-max min-w-[168px] max-w-[260px] rounded-xl border border-stone-200/90 bg-white/95 backdrop-blur-md p-2.5 shadow-lg">
            <div className="text-[10px] font-medium text-stone-400 mb-1.5">
              原题出处（{items.length}）
            </div>
            <ul className="space-y-1 max-h-48 overflow-y-auto">
              {items.map((item, idx) => (
                <li key={idx} className="flex items-center gap-1.5 text-[11px] font-mono leading-snug">
                  <span
                    className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                      item.isZhenti ? 'bg-rose-500' : 'bg-stone-400'
                    }`}
                  />
                  <span className={item.isZhenti ? 'text-rose-800 font-medium' : 'text-stone-700'}>
                    {item.label}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </span>
  );
};
