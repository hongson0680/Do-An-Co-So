interface StatusBadgeProps { status: string; label?: string; color?: 'blue' | 'green' | 'yellow' | 'red' | 'purple' | 'gray' | 'cyan' | 'teal' | 'orange' | 'emerald'; size?: 'sm' | 'md'; }

export default function StatusBadge({ status, label, color = 'blue', size = 'md' }: StatusBadgeProps) {
  const colors: Record<string, { chip: string; dot: string }> = {
    blue: { chip: 'bg-blue-50 text-blue-800 border-blue-200', dot: 'bg-blue-600' },
    green: { chip: 'bg-emerald-50 text-emerald-800 border-emerald-200', dot: 'bg-emerald-600' },
    yellow: { chip: 'bg-amber-50 text-amber-900 border-amber-200', dot: 'bg-amber-600' },
    red: { chip: 'bg-red-50 text-red-800 border-red-200', dot: 'bg-red-700' },
    purple: { chip: 'bg-violet-50 text-violet-800 border-violet-200', dot: 'bg-violet-600' },
    gray: { chip: 'bg-slate-100 text-slate-700 border-slate-200', dot: 'bg-slate-500' },
    cyan: { chip: 'bg-cyan-50 text-cyan-800 border-cyan-200', dot: 'bg-cyan-600' },
    teal: { chip: 'bg-jade-50 text-jade-800 border-jade-200', dot: 'bg-jade-600' },
    orange: { chip: 'bg-orange-50 text-orange-800 border-orange-200', dot: 'bg-orange-600' },
    emerald: { chip: 'bg-emerald-50 text-emerald-800 border-emerald-200', dot: 'bg-emerald-600' },
  };
  const styles = colors[color] || colors.blue;
  const sizes = { sm: 'px-2 py-0.5 text-[11px]', md: 'px-2.5 py-1 text-xs' };
  return <span className={`qltd-status-badge inline-flex items-center gap-1.5 rounded border font-medium ${styles.chip} ${sizes[size]}`}><span className={`h-1.5 w-1.5 rounded-full ${styles.dot}`} aria-hidden="true" />{label || status}</span>;
}
