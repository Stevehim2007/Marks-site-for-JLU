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
/* AuroraBackdrop: Flowing ambient light mesh + subtle Magic UI DotPattern    */
/* -------------------------------------------------------------------------- */
export function AuroraBackdrop({ dark = false }: { dark?: boolean }) {
  const patternId = useId();
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {/* Flowing Drifting Light Orbs */}
      <div
        className={`absolute -top-32 -left-24 h-[460px] w-[520px] rounded-full blur-[90px] animate-aurora-1 ${
          dark
            ? 'bg-gradient-to-br from-rose-600/30 via-amber-500/20 to-transparent'
            : 'bg-gradient-to-br from-rose-300/35 via-amber-200/35 to-transparent'
        }`}
      />
      <div
        className={`absolute top-1/4 -right-28 h-[480px] w-[520px] rounded-full blur-[100px] animate-aurora-2 ${
          dark
            ? 'bg-gradient-to-bl from-indigo-500/25 via-rose-500/15 to-transparent'
            : 'bg-gradient-to-bl from-indigo-200/35 via-sky-200/25 to-transparent'
        }`}
      />
      <div
        className={`absolute -bottom-36 left-1/3 h-[420px] w-[540px] rounded-full blur-[110px] animate-aurora-1 ${
          dark
            ? 'bg-gradient-to-tr from-amber-500/20 via-rose-600/15 to-transparent'
            : 'bg-gradient-to-tr from-amber-200/30 via-rose-200/25 to-transparent'
        }`}
      />

      {/* Subtle Radial-Masked DotPattern */}
      <svg
        className={`absolute inset-0 h-full w-full ${
          dark
            ? 'fill-white/[0.08] [mask-image:radial-gradient(680px_circle_at_50%_30%,white,transparent)]'
            : 'fill-neutral-500/[0.16] [mask-image:radial-gradient(760px_circle_at_50%_15%,white,transparent)]'
        }`}
      >
        <defs>
          <pattern id={patternId} width="22" height="22" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
      </svg>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Marquee (Magic UI flowing horizontal rail)                                 */
/* -------------------------------------------------------------------------- */
export function Marquee({
  children,
  reverse = false,
  pauseOnHover = true,
  className = '',
  duration = '34s',
}: {
  children: React.ReactNode;
  reverse?: boolean;
  pauseOnHover?: boolean;
  className?: string;
  duration?: string;
}) {
  return (
    <div
      style={{ '--duration': duration, '--gap': '0.75rem' } as React.CSSProperties}
      className={`group flex overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)] ${className}`}
    >
      {[0, 1].map((copy) => (
        <div
          key={copy}
          aria-hidden={copy === 1}
          className={`flex shrink-0 items-center gap-3 pr-3 ${
            reverse ? 'animate-marquee-reverse' : 'animate-marquee'
          } ${pauseOnHover ? 'group-hover:[animation-play-state:paused]' : ''}`}
        >
          {children}
        </div>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* BlurFade (Magic UI staggered entrance)                                     */
/* -------------------------------------------------------------------------- */
export function BlurFade({
  children,
  className = '',
  delay = 0,
  duration = 0.36,
  yOffset = 10,
  blur = '8px',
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
/* AnimatedShinyText (Magic UI shimmering text badge)                         */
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
      className={`inline-flex items-center gap-1.5 bg-gradient-to-r from-neutral-500 via-neutral-950 to-neutral-500 bg-[length:200%_100%] bg-clip-text text-transparent animate-shiny-text ${className}`}
    >
      {children}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* BorderBeam (Magic UI luminous dual-beam traveling perimeter)               */
/* -------------------------------------------------------------------------- */
export function BorderBeam({
  size = 150,
  duration = 7,
  colorFrom = '#f59e0b',
  colorMid = '#e11d48',
  colorTo = '#6366f1',
  delay = 0,
}: {
  size?: number;
  duration?: number;
  colorFrom?: string;
  colorMid?: string;
  colorTo?: string;
  delay?: number;
}) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 rounded-[inherit] border-[1.5px] border-transparent [mask-clip:padding-box,border-box] [mask-composite:intersect] [mask-image:linear-gradient(transparent,transparent),linear-gradient(#000,#000)]"
    >
      <motion.div
        className="absolute aspect-square"
        style={{
          width: size,
          offsetPath: `rect(0 auto auto 0 round ${size}px)`,
          background: `linear-gradient(to left, ${colorFrom}, ${colorMid}, ${colorTo}, transparent)`,
        }}
        animate={{ offsetDistance: ['0%', '100%'] }}
        transition={{ repeat: Infinity, duration, delay, ease: 'linear' }}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* MagicCard (Frosted glass card with vivid cursor-tracking gradient aura)    */
/* -------------------------------------------------------------------------- */
export function MagicCard({
  children,
  className = '',
  gradientSize = 260,
  gradientFrom = '#f43f5e',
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

  const bgGradient = useMotionTemplate`radial-gradient(${gradientSize}px circle at ${mouseX}px ${mouseY}px, ${gradientFrom}22, ${gradientTo}14, transparent 72%)`;

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`group relative rounded-3xl glass-panel transition-all duration-300 hover:shadow-[0_12px_36px_rgba(15,23,42,0.08)] ${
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
/* ShimmerButton (Continuous subtle flowing shimmer CTA)                      */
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
      className={`group relative inline-flex items-center justify-center gap-1.5 overflow-hidden rounded-full bg-gradient-to-b from-neutral-800 to-neutral-950 px-5 py-2.5 text-xs sm:text-sm font-medium text-white shadow-[0_6px_20px_-4px_rgba(15,23,42,0.45),inset_0_1px_0_rgba(255,255,255,0.22)] transition-all duration-200 hover:scale-[1.015] hover:shadow-[0_10px_26px_-4px_rgba(225,29,72,0.32),inset_0_1px_0_rgba(255,255,255,0.3)] active:scale-[0.985] disabled:opacity-55 disabled:hover:scale-100 cursor-pointer ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/25 to-transparent animate-shimmer-sweep"
      />
      <span className="relative z-10 inline-flex items-center gap-1.5">{children}</span>
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* ShinyButton (Frosted glass secondary CTA)                                  */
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
      className={`group relative inline-flex items-center justify-center gap-1.5 overflow-hidden rounded-full border border-neutral-200/90 bg-white/85 backdrop-blur-md px-4 py-2.5 text-xs sm:text-sm font-medium text-neutral-800 shadow-[0_2px_10px_rgba(15,23,42,0.04)] transition-all duration-200 hover:border-neutral-300 hover:bg-white hover:shadow-[0_4px_16px_rgba(15,23,42,0.08)] active:scale-[0.985] disabled:opacity-50 cursor-pointer ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-rose-400/15 to-transparent transition-transform duration-700 group-hover:translate-x-full"
      />
      <span className="relative z-10 inline-flex items-center gap-1.5">{children}</span>
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* NumberTicker (Magic UI spring counter)                                     */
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
  const spring = useSpring(value, { bounce: 0, duration: 700 });
  const display = useTransform(spring, (v) => `${Math.round(v)}${suffix}`);

  useEffect(() => {
    spring.set(value);
  }, [spring, value]);

  return <motion.span className={`tabular-nums ${className}`}>{display}</motion.span>;
}

/* -------------------------------------------------------------------------- */
/* MagicTabs (Fluid liquid-pill spring switcher)                              */
/* -------------------------------------------------------------------------- */
export function MagicTabs<T extends string>({
  items,
  activeId,
  onChange,
  className = '',
  itemClassName = '',
  darkIndicator = false,
  layoutPrefix,
}: {
  items: Array<{ id: T; label: string; icon?: React.ReactNode }>;
  activeId: T;
  onChange: (id: T) => void;
  className?: string;
  itemClassName?: string;
  darkIndicator?: boolean;
  layoutPrefix?: string;
}) {
  const autoId = useId();
  const layoutId = `${layoutPrefix || 'magic-tab'}-${autoId}`;

  return (
    <div
      className={`inline-flex items-center gap-0.5 rounded-full border border-neutral-200/80 bg-neutral-100/75 p-1 backdrop-blur-md ${className}`}
    >
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors duration-200 cursor-pointer select-none ${
              active
                ? darkIndicator
                  ? 'text-white'
                  : 'text-neutral-950'
                : 'text-neutral-500 hover:text-neutral-900'
            } ${itemClassName}`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className={`absolute inset-0 -z-10 rounded-full ${
                  darkIndicator
                    ? 'bg-neutral-950 shadow-[0_2px_10px_rgba(15,23,42,0.28)]'
                    : 'bg-white shadow-[0_2px_8px_rgba(15,23,42,0.08)] ring-1 ring-black/[0.04]'
                }`}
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
/* AnimatedProgressBar                                                        */
/* -------------------------------------------------------------------------- */
export function AnimatedProgressBar({
  percent,
  className = '',
}: {
  percent: number;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-neutral-200/70 ${className}`}>
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${clamped}%` }}
        transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
        className="h-full rounded-full bg-gradient-to-r from-amber-500 via-rose-500 to-indigo-500"
      />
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
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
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
      transition={{ duration: 0.18 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/40 p-4 backdrop-blur-md"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ type: 'spring', stiffness: 400, damping: 32 }}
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
            initial={{ opacity: 0, y: 5, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 3, scale: 0.97 }}
            transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
            className="absolute left-0 top-full pt-2 z-50"
          >
            <div className="w-max min-w-[176px] max-w-[260px] rounded-2xl border border-white/90 bg-white/92 backdrop-blur-xl p-3 shadow-[0_12px_36px_rgba(15,23,42,0.12)]">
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
