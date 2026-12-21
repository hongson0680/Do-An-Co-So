import { useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { usePermission } from '../../hooks/usePermission';
import { navGroups, primaryNav } from './navigation';

interface SidebarProps {
  collapsed?: boolean;
  onToggle?: () => void;
  mobileOpen?: boolean;
  onNavigate?: () => void;
}

export default function Sidebar({ mobileOpen = false, onNavigate = () => {} }: SidebarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { can } = usePermission();
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const visibleGroups = useMemo(() => navGroups.map((group) => ({ ...group, items: group.items.filter((item) => can(item.perm)) })).filter((group) => group.items.length > 0), [can]);
  const isActive = (path: string) => location.pathname === path || (path !== '/dashboard' && location.pathname.startsWith(`${path}/`));

  const goTo = (path: string) => { navigate(path); onNavigate(); setOpenGroup(null); };

  // Keep the desktop navigation row unclipped so its absolute dropdowns can render below it.
  // The row only contains four top-level entries, so horizontal scrolling is unnecessary here.
  const navContent = <div className="flex min-h-[48px] items-center gap-1 px-4 sm:px-6 lg:px-8">
    {can(primaryNav.perm) && <button type="button" onClick={() => goTo(primaryNav.path)} className={`relative flex h-10 shrink-0 items-center gap-2 rounded-control px-3 text-[13px] font-semibold transition-colors ${isActive(primaryNav.path) ? 'bg-[#E8F2F2] text-[#0F766E]' : 'text-slate-600 hover:bg-slate-50 hover:text-[#123B5D]'}`} aria-current={isActive(primaryNav.path) ? 'page' : undefined}><primaryNav.icon size={16} aria-hidden="true" />{primaryNav.label}{isActive(primaryNav.path) && <span className="absolute inset-x-3 -bottom-[1px] h-0.5 rounded-full bg-[#0F766E]" />}</button>}
    {visibleGroups.map((group) => { const active = group.items.some((item) => isActive(item.path)); return <div key={group.label} className="relative shrink-0"><button type="button" onClick={() => setOpenGroup((current) => current === group.label ? null : group.label)} className={`flex h-10 items-center gap-2 rounded-control px-3 text-[13px] font-semibold transition-colors ${active || openGroup === group.label ? 'bg-slate-100 text-[#123B5D]' : 'text-slate-600 hover:bg-slate-50 hover:text-[#123B5D]'}`} aria-expanded={openGroup === group.label}>{group.shortLabel}<ChevronDown size={14} className={`transition-transform duration-150 ${openGroup === group.label ? 'rotate-180' : ''}`} aria-hidden="true" /></button>{openGroup === group.label && <><button type="button" className="qltd-nav-dismiss fixed inset-0 z-30 cursor-default border-0 bg-transparent p-0" aria-label="Đóng menu module" onClick={() => setOpenGroup(null)} /><div className="qltd-module-menu absolute left-0 top-[44px] z-40 w-[320px] overflow-hidden rounded-panel border border-slate-200 bg-white p-2 shadow-menu motion-safe:animate-[menu-in_160ms_var(--ease-enter)]"><div className="border-b border-slate-100 px-3 pb-2 pt-1"><p className="text-sm font-semibold text-[#123B5D]">{group.label}</p><p className="mt-0.5 text-xs text-slate-500">Chọn không gian nghiệp vụ</p></div><div className="mt-1">{group.items.map((item) => { const Icon = item.icon; return <button key={item.path} type="button" onClick={() => goTo(item.path)} className={`flex min-h-12 w-full items-center gap-3 rounded-control px-3 text-left transition-colors ${isActive(item.path) ? 'bg-[#E8F2F2]' : 'hover:bg-slate-50'}`}><span className={`flex h-8 w-8 items-center justify-center rounded-control ${isActive(item.path) ? 'bg-white text-[#0F766E]' : 'bg-slate-100 text-slate-500'}`}><Icon size={16} aria-hidden="true" /></span><span className="min-w-0"><span className={`block text-[13px] font-semibold ${isActive(item.path) ? 'text-[#0F766E]' : 'text-slate-700'}`}>{item.label}</span><span className="block truncate text-[11px] text-slate-500">{item.description}</span></span></button>; })}</div></div></>}</div>; })}
  </div>;

  return <>
    <nav aria-label="Điều hướng module" className="qltd-module-nav relative z-50 hidden h-[50px] border-b border-slate-200 bg-white lg:block">{navContent}</nav>
    {mobileOpen && <aside className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Điều hướng module"><button type="button" className="absolute inset-0 bg-[#0B1F33]/45" aria-label="Đóng điều hướng" onClick={onNavigate} /><div className="qltd-mobile-nav relative flex h-full w-[min(88vw,360px)] flex-col bg-white shadow-2xl motion-safe:animate-[drawer-in_220ms_var(--ease-enter)]"><div className="flex h-[68px] items-center justify-between border-b border-slate-200 px-5"><div><p className="text-[15px] font-semibold text-[#123B5D]">Không gian vận hành</p><p className="text-[11px] text-slate-500">QLTD Bank</p></div><button type="button" onClick={onNavigate} className="flex h-10 w-10 items-center justify-center rounded-control text-slate-500 hover:bg-slate-100" aria-label="Đóng điều hướng"><X size={19} /></button></div><div className="overflow-y-auto py-4"><div className="px-4"><button type="button" onClick={() => goTo(primaryNav.path)} className={`flex min-h-11 w-full items-center gap-3 rounded-control px-3 text-sm font-semibold ${isActive(primaryNav.path) ? 'bg-[#E8F2F2] text-[#0F766E]' : 'text-slate-700 hover:bg-slate-50'}`}><primaryNav.icon size={17} aria-hidden="true" />{primaryNav.label}</button></div>{visibleGroups.map((group) => <div key={group.label} className="mt-5 px-4"><p className="mb-2 px-3 text-xs font-semibold text-slate-400">{group.label}</p>{group.items.map((item) => { const Icon = item.icon; return <button key={item.path} type="button" onClick={() => goTo(item.path)} className={`flex min-h-11 w-full items-center gap-3 rounded-control px-3 text-left text-sm ${isActive(item.path) ? 'bg-[#E8F2F2] font-semibold text-[#0F766E]' : 'text-slate-700 hover:bg-slate-50'}`}><Icon size={17} aria-hidden="true" />{item.label}</button>; })}</div>)}</div></div></aside>}
  </>;
}
