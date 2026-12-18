import { Link, useLocation } from 'react-router-dom';
import {
  Home, Users, FileText, ClipboardCheck, CheckCircle, FileSignature,
  Receipt, CreditCard, Building2, User, History, Bell, Shield,
  ChevronLeft, ChevronRight, X,
} from 'lucide-react';
import { PERM, type Perm } from '../../utils/permissions';
import { usePermission } from '../../hooks/usePermission';

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen?: boolean;
  onNavigate?: () => void;
}

const menuGroups: { label: string; items: { path: string; label: string; icon: typeof Home; perm: Perm }[] }[] = [
  { label: 'Tổng quan', items: [
    { path: '/dashboard', label: 'Tổng quan', icon: Home, perm: PERM.VIEW_DASHBOARD },
  ] },
  { label: 'Tín dụng', items: [
    { path: '/customers', label: 'Khách hàng', icon: Users, perm: PERM.VIEW_CUSTOMERS },
    { path: '/loans', label: 'Hồ sơ vay', icon: FileText, perm: PERM.VIEW_LOANS },
    { path: '/tai-san-dam-bao', label: 'Tài sản bảo đảm', icon: Shield, perm: PERM.VIEW_COLLATERAL },
    { path: '/tai-lieu-vay', label: 'Tài liệu vay', icon: FileText, perm: PERM.VIEW_DOCUMENTS },
    { path: '/appraisal', label: 'Thẩm định', icon: ClipboardCheck, perm: PERM.VIEW_APPRAISAL },
    { path: '/approval', label: 'Phê duyệt', icon: CheckCircle, perm: PERM.VIEW_APPROVAL },
  ] },
  { label: 'Sau giải ngân', items: [
    { path: '/contracts', label: 'Hợp đồng', icon: FileSignature, perm: PERM.VIEW_CONTRACTS },
    { path: '/payments', label: 'Thanh toán', icon: Receipt, perm: PERM.VIEW_PAYMENTS },
  ] },
  { label: 'Danh mục & quản trị', items: [
    { path: '/products', label: 'Sản phẩm vay', icon: CreditCard, perm: PERM.VIEW_PRODUCTS },
    { path: '/branches', label: 'Chi nhánh', icon: Building2, perm: PERM.VIEW_BRANCHES },
    { path: '/users', label: 'Người dùng', icon: User, perm: PERM.MANAGE_USERS },
    { path: '/notifications', label: 'Thông báo', icon: Bell, perm: PERM.VIEW_NOTIFICATIONS },
    { path: '/audit-log', label: 'Nhật ký hệ thống', icon: History, perm: PERM.VIEW_AUDIT_LOG },
  ] },
];

const Sidebar = ({ collapsed, onToggle, mobileOpen = false, onNavigate = () => {} }: SidebarProps) => {
  const location = useLocation();
  const { can } = usePermission();
  const groups = menuGroups.map((group) => ({
    ...group,
    items: group.items.filter((item) => can(item.perm)),
  })).filter((group) => group.items.length > 0);

  return (
    <aside className={`fixed inset-y-0 left-0 z-50 flex w-[248px] flex-col border-r border-white/10 bg-ink text-slate-200 transition-[transform,width] duration-300 motion-transition lg:translate-x-0 ${collapsed ? 'lg:w-[72px]' : 'lg:w-[248px]'} ${mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'}`}>
      <div className={`flex h-[68px] shrink-0 items-center border-b border-white/10 ${collapsed ? 'lg:justify-center lg:px-0' : 'justify-between px-4'}`}>
        <Link to="/" onClick={onNavigate} className="flex min-w-0 items-center gap-2.5 rounded-md focus-visible:outline-white">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center bg-jade-600 text-base font-bold tracking-tight text-white">Q</span>
          <span className={`${collapsed ? 'lg:hidden' : ''}`}>
            <span className="block text-[14px] font-semibold tracking-tight text-white">QLTD Bank</span>
            <span className="mt-0.5 block text-[11px] text-slate-400">Quản lý tín dụng</span>
          </span>
        </Link>
        <button type="button" onClick={onNavigate} aria-label="Đóng menu" className="rounded-md p-2 text-slate-400 transition-colors hover:bg-white/10 hover:text-white lg:hidden">
          <X size={18} />
        </button>
      </div>

      <nav aria-label="Điều hướng chính" className="flex-1 overflow-y-auto px-2 py-4">
        {groups.map((group, groupIndex) => (
          <div key={group.label} className={groupIndex ? 'mt-5' : ''}>
            <p className={`mb-1.5 px-3 text-[11px] font-medium text-slate-500 ${collapsed ? 'lg:hidden' : ''}`}>{group.label}</p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path || (item.path !== '/dashboard' && location.pathname.startsWith(`${item.path}/`));
                return (
                  <Link key={item.path} to={item.path} onClick={onNavigate} aria-current={isActive ? 'page' : undefined} title={collapsed ? item.label : undefined}
                    className={`group relative flex min-h-10 items-center gap-3 rounded-md px-3 text-[13px] transition-[background-color,color,transform] duration-150 motion-transition hover:translate-x-0.5 ${collapsed ? 'lg:justify-center lg:px-0' : ''} ${isActive ? 'bg-white/[0.07] font-medium text-white' : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-200'}`}>
                    {isActive && <span className="absolute inset-y-2 left-0 w-[3px] origin-center rounded-r bg-jade-500 motion-safe:animate-[active-indicator-in_220ms_var(--ease-enter)]" />}
                    <Icon size={17} strokeWidth={1.8} className={`shrink-0 ${isActive ? 'text-jade-400' : 'text-slate-500 group-hover:text-slate-300'}`} aria-hidden="true" />
                    <span className={collapsed ? 'lg:hidden' : ''}>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-white/10 p-2">
        <button type="button" onClick={onToggle} aria-label={collapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'} className="hidden h-9 w-full items-center justify-center gap-2 rounded-md text-xs text-slate-500 transition-colors hover:bg-white/[0.05] hover:text-white lg:flex">
          {collapsed ? <ChevronRight size={16} /> : <><ChevronLeft size={16} /><span>Thu gọn</span></>}
        </button>
        <div className={`mt-1 px-3 pb-1 text-[10px] text-slate-600 ${collapsed ? 'lg:hidden' : ''}`}>Phiên bản 1.0.0</div>
      </div>
    </aside>
  );
};

export default Sidebar;
