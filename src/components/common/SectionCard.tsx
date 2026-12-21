import type { ReactNode } from 'react';

interface SectionCardProps {
  title?: string;
  description?: string;
  eyebrow?: string;
  meta?: ReactNode;
  children: ReactNode;
  className?: string;
  animateDelayMs?: number;
}

export default function SectionCard({ title, description, meta, children, className = '', animateDelayMs = 0 }: SectionCardProps) {
  const hasHeader = title || description || meta;
  return (
    <section className={`qltd-panel qltd-section-card overflow-hidden ${className}`} style={animateDelayMs ? { animationDelay: `${animateDelayMs}ms` } : undefined}>
      {hasHeader && <div className="flex flex-col justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
        <div className="min-w-0">{title && <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#123B5D]">{title}</h2>}{description && <p className="mt-1 text-[13px] leading-5 text-slate-600">{description}</p>}</div>
        {meta && <div className="shrink-0">{meta}</div>}
      </div>}
      {children}
    </section>
  );
}
