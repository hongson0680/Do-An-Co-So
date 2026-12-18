import type { ReactNode } from 'react';

type Variant = 'neutral' | 'jade' | 'amber' | 'success' | 'danger' | 'navy' | 'ink';
interface StatTileProps { label: string; value: ReactNode; hint?: string; icon?: ReactNode; variant?: Variant; animateDelayMs?: number; }

const styles: Record<Variant, { surface: string; icon: string; value: string; label: string }> = {
  neutral: { surface: 'border-slate-200 bg-white', icon: 'bg-slate-100 text-slate-600', value: 'text-[#123B5D]', label: 'text-slate-600' },
  jade: { surface: 'border-[#CDE7E5] bg-[#F5FBFB]', icon: 'bg-[#E8F2F2] text-[#0F766E]', value: 'text-[#123B5D]', label: 'text-slate-600' },
  amber: { surface: 'border-amber-200 bg-amber-50/60', icon: 'bg-amber-100 text-amber-700', value: 'text-amber-950', label: 'text-amber-900' },
  success: { surface: 'border-emerald-200 bg-emerald-50/60', icon: 'bg-emerald-100 text-emerald-700', value: 'text-emerald-950', label: 'text-emerald-900' },
  danger: { surface: 'border-red-200 bg-red-50/60', icon: 'bg-red-100 text-red-700', value: 'text-red-950', label: 'text-red-900' },
  navy: { surface: 'border-[#D8E4EE] bg-[#F4F8FB]', icon: 'bg-[#E5EFF5] text-[#123B5D]', value: 'text-[#123B5D]', label: 'text-slate-600' },
  ink: { surface: 'border-[#123B5D] bg-[#123B5D]', icon: 'bg-white/10 text-[#8FD5CE]', value: 'text-white', label: 'text-slate-300' },
};

export default function StatTile({ label, value, hint, icon, variant = 'neutral', animateDelayMs = 0 }: StatTileProps) {
  const style = styles[variant];
  return <div className={`qltd-stat-tile rounded-control border px-4 py-3.5 ${style.surface}`} style={animateDelayMs ? { animationDelay: `${animateDelayMs}ms` } : undefined}>
    <div className="flex items-center justify-between gap-3"><p className={`qltd-stat-label text-[13px] font-medium ${style.label}`}>{label}</p>{icon && <span className={`qltd-stat-icon flex h-7 w-7 items-center justify-center rounded-control [&_svg]:h-4 [&_svg]:w-4 ${style.icon}`}>{icon}</span>}</div>
    <p className={`qltd-stat-value mt-2 text-[25px] font-semibold leading-none tracking-[-0.03em] tabular-nums ${style.value}`}>{value}</p>
    {hint && <p className={`qltd-stat-hint mt-1.5 text-xs ${variant === 'ink' ? 'text-slate-400' : 'text-slate-500'}`}>{hint}</p>}
  </div>;
}
