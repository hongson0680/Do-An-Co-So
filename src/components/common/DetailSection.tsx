import type { ReactNode } from 'react';

type Accent = 'neutral' | 'jade' | 'amber' | 'navy';

const accentTile: Record<Accent, string> = {
  neutral: 'bg-slate-100 text-slate-500',
  jade: 'bg-jade-50 text-jade-700',
  amber: 'bg-amber-50 text-amber-600',
  navy: 'bg-navy-50 text-navy-700',
};

/**
 * Khối tiêu đề chi tiết (icon-tile + title). Dùng trong drawer/modal để thay
 * các icon màu vằn (tím/lá/cam) trước đây.
 */
export function DetailHeading({
  icon,
  title,
  accent = 'navy',
}: {
  icon: ReactNode;
  title: string;
  accent?: Accent;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <span className={`flex h-8 w-8 items-center justify-center rounded-md ${accentTile[accent]}`}>
        {icon}
      </span>
      <h3 className="text-[13px] font-semibold text-slate-900">{title}</h3>
    </div>
  );
}

export function DetailField({
  label,
  value,
}: {
  label: string;
  value: ReactNode;
}) {
  return (
    <div>
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-0.5 text-sm font-medium text-slate-800">{value}</p>
    </div>
  );
}

interface SectionCard2Props {
  icon: ReactNode;
  title: string;
  accent?: Accent;
  children: ReactNode;
}

/** Khối nội dung chi tiết trong drawer/modal. */
export function DetailCard({ icon, title, accent = 'navy', children }: SectionCard2Props) {
  return (
    <section className="qltd-panel p-5">
      <DetailHeading icon={icon} title={title} accent={accent} />
      <div className="mt-4">{children}</div>
    </section>
  );
}
