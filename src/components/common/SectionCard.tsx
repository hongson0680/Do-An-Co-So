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

export default function SectionCard({
  title,
  description,
  eyebrow,
  meta,
  children,
  className = '',
  animateDelayMs = 0,
}: SectionCardProps) {
  const hasHeader = eyebrow || title || description || meta;
  return (
    <section
      className={`qltd-panel overflow-hidden motion-safe:animate-[page-enter_220ms_var(--ease-enter)] transition-[border-color,box-shadow,transform] duration-200 motion-transition hover:shadow-panel ${className}`}
      style={animateDelayMs ? { animationDelay: `${animateDelayMs}ms` } : undefined}
    >
      {hasHeader && (
        <div className="flex flex-col justify-between gap-2 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            {eyebrow && (
              <p className="text-[11px] font-medium text-slate-400">{eyebrow}</p>
            )}
            {title && <h2 className="text-base font-semibold tracking-[-0.01em] text-slate-950">{title}</h2>}
            {description && <p className="mt-1 text-[13px] text-slate-500">{description}</p>}
          </div>
          {meta && <div className="shrink-0">{meta}</div>}
        </div>
      )}
      {children}
    </section>
  );
}
