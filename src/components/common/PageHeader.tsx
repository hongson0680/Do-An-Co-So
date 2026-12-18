import type { ReactNode } from 'react';

interface PageHeaderProps {
  eyebrow?: string;
  eyebrowIcon?: ReactNode;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  animateDelayMs?: number;
}

export default function PageHeader({
  eyebrow,
  eyebrowIcon,
  title,
  subtitle,
  actions,
  animateDelayMs = 0,
}: PageHeaderProps) {
  return (
    <header
      className="flex flex-col justify-between gap-5 border-b border-slate-200 pb-6 sm:flex-row sm:items-end motion-safe:animate-[page-enter_200ms_var(--ease-enter)]"
      style={animateDelayMs ? { animationDelay: `${animateDelayMs}ms` } : undefined}
    >
      <div>
        {(eyebrow || eyebrowIcon) && (
          <div className="flex items-center gap-2 text-xs font-medium text-jade-700">
            {eyebrowIcon}
            {eyebrow}
          </div>
        )}
        <h1 className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-slate-950 sm:text-[28px]">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1.5 text-[13px] text-slate-500">{subtitle}</p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">{actions}</div>
      )}
    </header>
  );
}
