import type { ReactNode } from 'react';

interface FilterBarProps {
  eyebrow?: string;
  children: ReactNode;
  className?: string;
  animateDelayMs?: number;
}

/**
 * Thanh tìm kiếm / bộ lọc. `relative z-20` để dropdown của Select (portal)
 * luôn nổi trên bảng và các panel kế bên.
 */
export default function FilterBar({
  eyebrow = 'Tìm kiếm & bộ lọc',
  children,
  className = '',
  animateDelayMs = 0,
}: FilterBarProps) {
  return (
    <div
      className={`qltd-panel relative z-20 rounded-none border-x-0 border-y border-slate-200 bg-slate-50/70 px-4 py-4 shadow-none sm:px-5 motion-safe:animate-[page-enter_220ms_var(--ease-enter)] ${className}`}
      style={animateDelayMs ? { animationDelay: `${animateDelayMs}ms` } : undefined}
    >
      <p className="qltd-section-label mb-3">
        {eyebrow}
      </p>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">{children}</div>
    </div>
  );
}
