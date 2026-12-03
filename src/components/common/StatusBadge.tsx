interface StatusBadgeProps {
  status: string;
  label?: string;
  color?: 'blue' | 'green' | 'yellow' | 'red' | 'purple' | 'gray' | 'cyan' | 'teal' | 'orange' | 'emerald';
  size?: 'sm' | 'md';
}

const StatusBadge = ({
  status,
  label,
  color = 'blue',
  size = 'md',
}: StatusBadgeProps) => {
  const colors: Record<string, { chip: string; dot: string }> = {
    blue: { chip: 'bg-navy-50 text-navy-700 border-navy-100', dot: 'bg-navy-500' },
    green: { chip: 'bg-emerald-50 text-emerald-700 border-emerald-200/60', dot: 'bg-emerald-500' },
    yellow: { chip: 'bg-amber-50 text-amber-800 border-amber-200/60', dot: 'bg-amber-500' },
    red: { chip: 'bg-red-50 text-[#8f1d14] border-red-200/60', dot: 'bg-[#b42318]' },
    purple: { chip: 'bg-violet-50 text-violet-700 border-violet-200/60', dot: 'bg-violet-500' },
    gray: { chip: 'bg-slate-100 text-slate-600 border-slate-200', dot: 'bg-slate-400' },
    cyan: { chip: 'bg-cyan-50 text-cyan-700 border-cyan-200/60', dot: 'bg-cyan-500' },
    teal: { chip: 'bg-jade-50 text-jade-700 border-jade-100', dot: 'bg-jade-500' },
    orange: { chip: 'bg-orange-50 text-orange-700 border-orange-200/60', dot: 'bg-orange-500' },
    emerald: { chip: 'bg-emerald-50 text-emerald-700 border-emerald-200/60', dot: 'bg-emerald-500' },
  };

  const styles = colors[color] || colors.blue;

  const sizes = {
    sm: 'px-2 py-0.5 text-[11px]',
    md: 'px-2.5 py-1 text-xs',
  };

  return (
    <span className={`inline-flex items-center gap-1.5 rounded border font-medium transition-[background-color,border-color,color,transform] duration-200 motion-transition ${styles.chip} ${sizes[size]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${styles.dot}`} aria-hidden="true" />
      {label || status}
    </span>
  );
};

export default StatusBadge;
