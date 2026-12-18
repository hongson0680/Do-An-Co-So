import type { ReactNode } from 'react';

type Variant = 'neutral' | 'jade' | 'amber' | 'success' | 'danger' | 'navy' | 'ink';

interface StatTileProps {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: ReactNode;
  variant?: Variant;
  animateDelayMs?: number;
}

const styles: Record<Variant, { card: string; icon: string; value: string }> = {
  neutral: {
    card: 'bg-white',
    icon: 'bg-slate-100 text-slate-500',
    value: 'text-slate-950',
  },
  jade: {
    card: 'bg-jade-50/60',
    icon: 'bg-jade-100 text-jade-700',
    value: 'text-navy-800',
  },
  amber: {
    card: 'bg-amber-50/60',
    icon: 'bg-amber-100 text-amber-600',
    value: 'text-amber-950',
  },
  success: {
    card: 'bg-emerald-50/60',
    icon: 'bg-emerald-100 text-emerald-600',
    value: 'text-emerald-950',
  },
  danger: {
    card: 'bg-red-50/60',
    icon: 'bg-red-100 text-[#b42318]',
    value: 'text-[#8f1d14]',
  },
  navy: {
    card: 'bg-navy-50/60',
    icon: 'bg-navy-100 text-navy-700',
    value: 'text-navy-800',
  },
  ink: {
    card: 'bg-ink',
    icon: 'bg-white/10 text-jade-400',
    value: 'text-white',
  },
};

const borderForVariant: Record<Variant, string> = {
  neutral: 'border-[#e3eaf2]',
  jade: 'border-jade-200/70',
  amber: 'border-amber-200/70',
  success: 'border-emerald-200/70',
  danger: 'border-red-200/70',
  navy: 'border-navy-100',
  ink: 'border-ink',
};

export default function StatTile({
  label,
  value,
  hint,
  icon,
  variant = 'neutral',
  animateDelayMs = 0,
}: StatTileProps) {
  const s = styles[variant];
  return (
    <div
      className={`qltd-panel rounded-panel border p-4 sm:p-5 motion-safe:animate-[page-enter_200ms_var(--ease-enter)] transition-[border-color,box-shadow,transform] duration-200 motion-transition hover:-translate-y-0.5 hover:shadow-panel ${s.card} ${borderForVariant[variant]}`}
      style={animateDelayMs ? { animationDelay: `${animateDelayMs}ms` } : undefined}
    >
      <div className="flex items-center gap-2">
        {icon && <span className={`${variant === 'ink' ? 'text-jade-400' : 'text-slate-400'} [&_svg]:h-4 [&_svg]:w-4`}>{icon}</span>}
        <p className={`text-[13px] font-medium ${variant === 'ink' ? 'text-slate-300' : 'text-slate-500'}`}>
          {label}
        </p>
      </div>
      <p className={`mt-2.5 text-[26px] font-semibold leading-none tracking-[-0.02em] tabular-nums ${s.value}`}>
        {value}
      </p>
      {hint && (
        <p className={`mt-1.5 text-xs ${variant === 'ink' ? 'text-slate-400' : 'text-slate-400'}`}>
          {hint}
        </p>
      )}
    </div>
  );
}
