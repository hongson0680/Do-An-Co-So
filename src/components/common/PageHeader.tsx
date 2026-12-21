import type { ReactNode } from 'react';

interface PageHeaderProps {
  eyebrow?: string;
  eyebrowIcon?: ReactNode;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  animateDelayMs?: number;
}

export default function PageHeader({ title, subtitle, actions, animateDelayMs = 0 }: PageHeaderProps) {
  return (
    <header className="qltd-page-header flex flex-col justify-between gap-5 border-b border-slate-200 pb-5 sm:flex-row sm:items-end" style={animateDelayMs ? { animationDelay: `${animateDelayMs}ms` } : undefined}>
      <div className="min-w-0">
        <h1 className="text-[26px] font-semibold tracking-[-0.03em] text-[#123B5D] sm:text-[30px]">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-3xl text-sm leading-6 text-slate-600">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 sm:justify-end">{actions}</div>}
    </header>
  );
}
