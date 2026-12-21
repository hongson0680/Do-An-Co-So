import type { ReactNode } from 'react';

interface FilterBarProps {
  eyebrow?: string;
  children: ReactNode;
  className?: string;
  animateDelayMs?: number;
}

export default function FilterBar({ children, className = '', animateDelayMs = 0 }: FilterBarProps) {
  return <div className={`qltd-filter-bar relative z-20 border-y border-slate-200 bg-white px-4 py-4 sm:px-5 ${className}`} style={animateDelayMs ? { animationDelay: `${animateDelayMs}ms` } : undefined}><div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:flex-wrap">{children}</div></div>;
}
