import React, { useEffect, useId, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useSpring,
  useTransform,
  type Transition,
} from 'motion/react';

/* -------------------------------------------------------------------------- */
/* AnimatedTabs (inspired by motion-primitives AnimatedBackground)            */
/* -------------------------------------------------------------------------- */
export interface TabOption<T extends string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
}

export function AnimatedTabs<T extends string>({
  items,
  activeId,
  onChange,
  className = '',
  itemClassName = '',
  indicatorClassName = 'bg-white shadow-[0_1px_3px_rgba(0,0,0,0.08)] ring-1 ring-zinc-950/5',
  layoutPrefix,
}: {
  items: Array<TabOption<T>>;
  activeId: T;
  onChange: (id: T) => void;
  className?: string;
  itemClassName?: string;
  indicatorClassName?: string;
  layoutPrefix?: string;
}) {
  const autoId = useId();
  const layoutId = `${layoutPrefix || 'mp-tab'}-${autoId}`;

  return (
    <div
      className={`inline-flex items-center gap-0.5 rounded-xl bg-zinc-100/90 p-1 ring-1 ring-zinc-200/70 ${className}`}
    >
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer select-none ${
              active ? 'text-zinc-950' : 'text-zinc-500 hover:text-zinc-900'
            } ${itemClassName}`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', bounce: 0.18, duration: 0.36 }}
                className={`absolute inset-0 -z-10 rounded-lg ${indicatorClassName}`}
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
/* Spotlight (inspired by motion-primitives Spotlight)                        */
/* -------------------------------------------------------------------------- */
export function Spotlight({
  className = '',
  size = 240,
}: {
  className?: string;
  size?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isHovered, setIsHovered] = useState(false);

  const mouseX = useSpring(0, { bounce: 0, duration: 150 });
  const mouseY = useSpring(0, { bounce: 0, duration: 150 });

  const left = useTransform(mouseX, (x) => `${x - size / 2}px`);
  const top = useTransform(mouseY, (y) => `${y - size / 2}px`);

  useEffect(() => {
    const parent = containerRef.current?.parentElement;
    if (!parent) return;
    parent.style.position = parent.style.position || 'relative';

    const onMove = (e: MouseEvent) => {
      const rect = parent.getBoundingClientRect();
      mouseX.set(e.clientX - rect.left);
      mouseY.set(e.clientY - rect.top);
    };
    const onEnter = () => setIsHovered(true);
    const onLeave = () => setIsHovered(false);

    parent.addEventListener('mousemove', onMove);
    parent.addEventListener('mouseenter', onEnter);
    parent.addEventListener('mouseleave', onLeave);
    return () => {
      parent.removeEventListener('mousemove', onMove);
      parent.removeEventListener('mouseenter', onEnter);
      parent.removeEventListener('mouseleave', onLeave);
    };
  }, [mouseX, mouseY]);

  return (
    <motion.div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none absolute rounded-full bg-[radial-gradient(circle_at_center,var(--tw-gradient-stops))] from-zinc-900/[0.05] via-zinc-500/[0.02] to-transparent blur-xl transition-opacity duration-200 ${
        isHovered ? 'opacity-100' : 'opacity-0'
      } ${className}`}
      style={{ width: size, height: size, left, top }}
    />
  );
}

/* -------------------------------------------------------------------------- */
/* BorderTrail (inspired by motion-primitives BorderTrail)                    */
/* -------------------------------------------------------------------------- */
export function BorderTrail({
  className = 'bg-zinc-900/40',
  size = 72,
  duration = 6,
}: {
  className?: string;
  size?: number;
  duration?: number;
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
        }}
        animate={{ offsetDistance: ['0%', '100%'] }}
        transition={{ repeat: Infinity, duration, ease: 'linear' }}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* TextEffect (inspired by motion-primitives TextEffect blur-fade)            */
/* -------------------------------------------------------------------------- */
export function TextEffect({
  children,
  className = '',
  as = 'div',
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  as?: 'div' | 'h1' | 'h2' | 'h3' | 'p' | 'span';
  delay?: number;
}) {
  const Component = motion[as];
  return (
    <Component
      initial={{ opacity: 0, y: 6, filter: 'blur(4px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{ duration: 0.28, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </Component>
  );
}

/* -------------------------------------------------------------------------- */
/* Disclosure (inspired by motion-primitives Disclosure)                      */
/* -------------------------------------------------------------------------- */
export function Disclosure({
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

/* -------------------------------------------------------------------------- */
/* AnimatedNumber (inspired by motion-primitives AnimatedNumber)              */
/* -------------------------------------------------------------------------- */
export function AnimatedNumber({
  value,
  suffix = '',
  className = '',
}: {
  value: number;
  suffix?: string;
  className?: string;
}) {
  const spring = useSpring(value, { bounce: 0, duration: 550 });
  const display = useTransform(spring, (current) => `${Math.round(current)}${suffix}`);

  useEffect(() => {
    spring.set(value);
  }, [spring, value]);

  return <motion.span className={`tabular-nums ${className}`}>{display}</motion.span>;
}

/* -------------------------------------------------------------------------- */
/* MotionCard & MotionModal                                                   */
/* -------------------------------------------------------------------------- */
export const SPRING_SNAPPY: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 34,
  mass: 0.8,
};

export function MotionCard({
  children,
  className = '',
  spotlight = false,
  trail = false,
}: {
  children: React.ReactNode;
  className?: string;
  spotlight?: boolean;
  trail?: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className={`relative overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] ${className}`}
    >
      {spotlight && <Spotlight />}
      {trail && <BorderTrail className="bg-gradient-to-l from-rose-500/60 via-zinc-800/40 to-transparent" size={88} duration={7} />}
      {children}
    </motion.div>
  );
}

export function MotionModalBackdrop({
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
      transition={{ duration: 0.18 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/45 p-4 backdrop-blur-xs"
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
        className="text-[11px] text-zinc-400 hover:text-zinc-950 underline decoration-dotted underline-offset-2 transition cursor-pointer"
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
            <div className="w-max min-w-[168px] max-w-[260px] rounded-xl border border-zinc-200 bg-white p-2.5 shadow-lg">
              <div className="text-[10px] font-medium text-zinc-400 mb-1.5">
                原题出处（{items.length}）
              </div>
              <ul className="space-y-1 max-h-48 overflow-y-auto">
                {items.map((item, idx) => (
                  <li key={idx} className="flex items-center gap-1.5 text-[11px] font-mono leading-snug">
                    <span
                      className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                        item.isZhenti ? 'bg-rose-500' : 'bg-zinc-400'
                      }`}
                    />
                    <span className={item.isZhenti ? 'text-rose-700 font-medium' : 'text-zinc-700'}>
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

/* Keep unused import clean if needed */
void useMotionTemplate;
