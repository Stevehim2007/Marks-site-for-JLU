import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useSpring,
  useTransform,
} from 'motion/react';

/* -------------------------------------------------------------------------- */
/* DotPattern (Magic UI ambient background)                                   */
/* -------------------------------------------------------------------------- */
export function DotPattern({
  width = 20,
  height = 20,
  cx = 1,
  cy = 1,
  cr = 1,
  className = '',
}: {
  width?: number;
  height?: number;
  cx?: number;
  cy?: number;
  cr?: number;
  className?: string;
}) {
  const id = useId();
  return (
    <svg
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full fill-neutral-400/35 ${className}`}
    >
      <defs>
        <pattern
          id={id}
          width={width}
          height={height}
          patternUnits="userSpaceOnUse"
          patternContentUnits="userSpaceOnUse"
        >
          <circle cx={cx} cy={cy} r={cr} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" strokeWidth={0} fill={`url(#${id})`} />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/* BlurFade (Magic UI text & block entrance)                                  */
/* -------------------------------------------------------------------------- */
export function BlurFade({
  children,
  className = '',
  delay = 0,
  duration = 0.34,
  yOffset = 8,
  blur = '6px',
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  duration?: number;
  yOffset?: number;
  blur?: string;
}) {
  return (
    <motion.div
      initial={{ y: yOffset, opacity: 0, filter: `blur(${blur})` }}
      animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }}
      transition={{ duration, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* AnimatedShinyText (Magic UI shimmering badge text)                         */
/* -------------------------------------------------------------------------- */
export function AnimatedShinyText({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 bg-gradient-to-r from-neutral-600 via-neutral-950 to-neutral-600 bg-[length:200%_100%] bg-clip-text text-transparent animate-shiny-text ${className}`}
    >
      {children}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* BorderBeam (Magic UI traveling luminous border beam)                       */
/* -------------------------------------------------------------------------- */
export function BorderBeam({
  size = 90,
  duration = 8,
  colorFrom = '#f59e0b',
  colorTo = '#e11d48',
  className = '',
}: {
  size?: number;
  duration?: number;
  colorFrom?: string;
  colorTo?: string;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 rounded-[inherit] border border-transparent [mask-clip:padding-box,border-box] [mask-composite:intersect] [mask-image:linear-gradient(transparent,transparent),linear-gradient(#000,#000)]"
    >
      <motion.div
        className={`absolute aspect-square ${className}`}
        style={{
          width: size,
          offsetPath: `rect(0 auto auto 0 round ${size}px)`,
          background: `linear-gradient(to left, ${colorFrom}, ${colorTo}, transparent)`,
        }}
        animate={{ offsetDistance: ['0%', '100%'] }}
        transition={{ repeat: Infinity, duration, ease: 'linear' }}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* MagicCard (Magic UI interactive cursor-tracking gradient card)             */
/* -------------------------------------------------------------------------- */
export function MagicCard({
  children,
  className = '',
  gradientSize = 220,
  gradientFrom = '#fb7185',
  gradientTo = '#f59e0b',
  overflowVisible = false,
}: {
  children: React.ReactNode;
  className?: string;
  gradientSize?: number;
  gradientFrom?: string;
  gradientTo?: string;
  overflowVisible?: boolean;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const mouseX = useMotionValue(-gradientSize);
  const mouseY = useMotionValue(-gradientSize);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const rect = cardRef.current?.getBoundingClientRect();
      if (!rect) return;
      mouseX.set(e.clientX - rect.left);
      mouseY.set(e.clientY - rect.top);
    },
    [mouseX, mouseY],
  );

  const handleMouseLeave = useCallback(() => {
    mouseX.set(-gradientSize);
    mouseY.set(-gradientSize);
  }, [gradientSize, mouseX, mouseY]);

  const bgGradient = useMotionTemplate`radial-gradient(${gradientSize}px circle at ${mouseX}px ${mouseY}px, ${gradientFrom}18, ${gradientTo}10, transparent 70%)`;

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`group relative rounded-2xl border border-neutral-200/85 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors duration-200 hover:border-neutral-300/90 ${
        overflowVisible ? '' : 'overflow-hidden'
      } ${className}`}
    >
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{ background: bgGradient }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* ShimmerButton (Magic UI signature animated shimmer CTA)                    */
/* -------------------------------------------------------------------------- */
export function ShimmerButton({
  children,
  className = '',
  type = 'button',
  disabled = false,
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`group relative inline-flex items-center justify-center gap-1.5 overflow-hidden rounded-xl bg-neutral-950 px-4 py-2 text-xs sm:text-sm font-medium text-white shadow-[0_1px_2px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,255,255,0.12)] transition-all duration-200 hover:bg-neutral-900 active:scale-[0.985] disabled:opacity-55 cursor-pointer ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-700 group-hover:translate-x-full"
      />
      <span className="relative z-10 inline-flex items-center gap-1.5">{children}</span>
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* ShinyButton (Magic UI sleek light secondary CTA)                           */
/* -------------------------------------------------------------------------- */
export function ShinyButton({
  children,
  className = '',
  type = 'button',
  disabled = false,
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`group relative inline-flex items-center justify-center gap-1.5 overflow-hidden rounded-xl border border-neutral-200/90 bg-white px-4 py-2 text-xs sm:text-sm font-medium text-neutral-800 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all duration-200 hover:border-neutral-300 hover:bg-neutral-50/80 active:scale-[0.985] disabled:opacity-50 cursor-pointer ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-amber-400/15 to-transparent transition-transform duration-700 group-hover:translate-x-full"
      />
      <span className="relative z-10 inline-flex items-center gap-1.5">{children}</span>
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* NumberTicker (Magic UI spring number counter)                              */
/* -------------------------------------------------------------------------- */
export function NumberTicker({
  value,
  suffix = '',
  className = '',
}: {
  value: number;
  suffix?: string;
  className?: string;
}) {
  const spring = useSpring(value, { bounce: 0, duration: 600 });
  const display = useTransform(spring, (v) => `${Math.round(v)}${suffix}`);

  useEffect(() => {
    spring.set(value);
  }, [spring, value]);

  return <motion.span className={`tabular-nums ${className}`}>{display}</motion.span>;
}

/* -------------------------------------------------------------------------- */
/* MagicTabs (Magic UI pill switcher with spring indicator)                   */
/* -------------------------------------------------------------------------- */
export function MagicTabs<T extends string>({
  items,
  activeId,
  onChange,
  className = '',
  itemClassName = '',
  layoutPrefix,
}: {
  items: Array<{ id: T; label: string; icon?: React.ReactNode }>;
  activeId: T;
  onChange: (id: T) => void;
  className?: string;
  itemClassName?: string;
  layoutPrefix?: string;
}) {
  const autoId = useId();
  const layoutId = `${layoutPrefix || 'magic-tab'}-${autoId}`;

  return (
    <div
      className={`inline-flex items-center gap-0.5 rounded-full border border-neutral-200/80 bg-neutral-100/80 p-1 ${className}`}
    >
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer select-none ${
              active ? 'text-neutral-950' : 'text-neutral-500 hover:text-neutral-900'
            } ${itemClassName}`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', bounce: 0.2, duration: 0.38 }}
                className="absolute inset-0 -z-10 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.04]"
              />
            )}
            {item.icon}
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* MagicDisclosure & MagicModalBackdrop                                       */
/* -------------------------------------------------------------------------- */
export function MagicDisclosure({
  open,
  children,
  className = '',
}: {
  open: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className={`overflow-hidden ${className}`}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function MagicModalBackdrop({
  children,
  onClose,
}: {
  children: React.ReactNode;
  onClose?: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/45 p-4 backdrop-blur-xs"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 6 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="w-full flex justify-center"
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* ExamRefsPopover: Compact hover popover next to page_ref                    */
/* -------------------------------------------------------------------------- */
function parseShortRef(raw: string): { isZhenti: boolean; label: string } {
  const m = raw.match(/^\[([^\]]+)\]/);
  const inside = m ? m[1] : raw;
  const cleaned = inside.replace(/\s*\+[0-9.]+\s*$/, '').trim();
  return {
    isZhenti: cleaned.startsWith('真题'),
    label: cleaned,
  };
}

export function ExamRefsPopover({ refs }: { refs?: string[] }) {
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
        className="text-[11px] text-neutral-400 hover:text-rose-600 underline decoration-dotted underline-offset-2 transition cursor-pointer"
      >
        出处
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 3, scale: 0.98 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className="absolute left-0 top-full pt-1.5 z-40"
          >
            <div className="w-max min-w-[168px] max-w-[260px] rounded-xl border border-neutral-200/90 bg-white/95 backdrop-blur-md p-2.5 shadow-xl">
              <div className="text-[10px] font-medium text-neutral-400 mb-1.5">
                原题出处（{items.length}）
              </div>
              <ul className="space-y-1 max-h-48 overflow-y-auto">
                {items.map((item, idx) => (
                  <li key={idx} className="flex items-center gap-1.5 text-[11px] font-mono leading-snug">
                    <span
                      className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                        item.isZhenti ? 'bg-rose-500' : 'bg-amber-500'
                      }`}
                    />
                    <span className={item.isZhenti ? 'text-rose-700 font-medium' : 'text-neutral-700'}>
                      {item.label}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </span>
  );
}
