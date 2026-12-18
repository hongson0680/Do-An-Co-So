import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, User, Menu, KeyRound } from 'lucide-react';
import { useAuthStore } from '../../stores/auth.store';
import NotificationBell from './NotificationBell';
import ChangePasswordModal from './ChangePasswordModal';

interface HeaderProps {
  onToggleSidebar: () => void;
  onHome: () => void;
}

const Header = ({ onToggleSidebar, onHome }: HeaderProps) => {
  const { user, logout } = useAuthStore();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [changePwOpen, setChangePwOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const handleChangePassword = () => {
    setUserMenuOpen(false);
    setChangePwOpen(true);
  };

  return (
    <header className="sticky top-0 z-20 flex h-[60px] items-center justify-between border-b border-[#e3eaf2] bg-white px-4 shadow-[0_1px_0_rgba(5,18,36,0.02)] sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[#e3eaf2] text-slate-600 transition-[background-color,border-color,transform] duration-150 motion-transition active:scale-[0.96] hover:bg-slate-50 lg:hidden"
          title="Mở menu"
          aria-label="Mở menu điều hướng"
        >
          <Menu size={18} />
        </button>
        <button type="button" onClick={onHome} className="group flex min-w-0 items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-jade-600" aria-label="Về trang chủ">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-ink text-sm font-bold text-white">Q</span>
          <span className="hidden min-w-0 sm:block">
            <span className="block text-[11px] font-medium text-slate-400">QLTD Bank</span>
            <span className="block truncate text-[13px] font-semibold text-slate-900">Không gian vận hành</span>
          </span>
        </button>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <NotificationBell />
        <div className="h-7 w-px bg-[#e3eaf2]" aria-hidden="true" />
        <div className="relative">
          <button
            type="button"
            onClick={() => setUserMenuOpen(!userMenuOpen)}
            className="flex min-h-10 items-center gap-2.5 rounded-md px-1.5 transition-[background-color,transform] duration-150 motion-transition active:scale-[0.98] hover:bg-slate-50 sm:gap-3 sm:px-2"
            aria-label="Menu người dùng"
            aria-expanded={userMenuOpen}
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-white">
              <User size={15} aria-hidden="true" />
            </div>
            <div className="hidden text-left md:block">
              <p className="max-w-40 truncate text-[13px] font-semibold text-slate-800">{user?.hoTen || 'Người dùng'}</p>
              <p className="max-w-40 truncate text-[11px] text-slate-500">{user?.tenVaiTro}</p>
            </div>
          </button>

          {userMenuOpen && (
            <>
              <button type="button" aria-label="Đóng menu người dùng" className="fixed inset-0 z-10 cursor-default" onClick={() => setUserMenuOpen(false)} />
              <div className="absolute right-0 z-20 mt-2 w-72 overflow-hidden rounded-md border border-[#e3eaf2] bg-white py-1 shadow-menu motion-safe:animate-[menu-in_160ms_var(--ease-enter)]">
                <div className="border-b border-[#eef2f7] px-4 py-3">
                  <p className="truncate text-sm font-semibold text-slate-800">{user?.hoTen}</p>
                  <p className="truncate text-xs text-slate-500">{user?.email}</p>
                </div>
                <button type="button" onClick={handleChangePassword} className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm text-slate-700 transition-colors hover:bg-slate-50">
                  <KeyRound size={16} className="text-slate-500" aria-hidden="true" />Đổi mật khẩu
                </button>
                <button type="button" onClick={handleLogout} className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm text-[#b42318] transition-colors hover:bg-red-50">
                  <LogOut size={16} aria-hidden="true" />Đăng xuất
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <ChangePasswordModal open={changePwOpen} onClose={() => setChangePwOpen(false)} />
    </header>
  );
};

export default Header;
