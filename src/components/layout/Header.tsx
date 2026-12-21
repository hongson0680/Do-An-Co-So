import { useEffect, useMemo, useRef, useState } from 'react';
import { Command, KeyRound, LogOut, Menu, Moon, Search, Sun, UserRound, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/auth.store';
import NotificationBell from './NotificationBell';
import ChangePasswordModal from './ChangePasswordModal';
import { usePermission } from '../../hooks/usePermission';
import { quickNav } from './navigation';

interface HeaderProps {
  onToggleNavigation: () => void;
  onHome: () => void;
}

export default function Header({ onToggleNavigation, onHome }: HeaderProps) {
  const { user, logout } = useAuthStore();
  const { can } = usePermission();
  const navigate = useNavigate();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [changePwOpen, setChangePwOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    try {
      return localStorage.getItem('qltd-theme') === 'dark';
    } catch {
      return false;
    }
  });
  const searchRef = useRef<HTMLInputElement>(null);

  const availableNav = useMemo(
    () => quickNav.filter((item) => can(item.perm)),
    [can],
  );
  const filteredNav = availableNav.filter((item) => {
    const value = `${item.label} ${item.description}`.toLowerCase();
    return value.includes(query.trim().toLowerCase());
  });

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? 'dark' : 'light';
    try {
      localStorage.setItem('qltd-theme', darkMode ? 'dark' : 'light');
    } catch {
      // Theme still works when browser storage is unavailable.
    }
  }, [darkMode]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandOpen(true);
      }
      if (event.key === 'Escape') {
        setCommandOpen(false);
        setUserMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (commandOpen) window.setTimeout(() => searchRef.current?.focus(), 0);
  }, [commandOpen]);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const goTo = (path: string) => {
    setCommandOpen(false);
    setQuery('');
    navigate(path);
  };

  return (
    <header className="qltd-header sticky top-0 z-40 border-b border-slate-200/90 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/90">
      <div className="flex h-[68px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button type="button" onClick={onToggleNavigation} className="inline-flex h-10 w-10 items-center justify-center rounded-control border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 lg:hidden" aria-label="Mở điều hướng">
            <Menu size={19} aria-hidden="true" />
          </button>
          <button type="button" onClick={onHome} className="group flex min-w-0 items-center gap-3 rounded-control text-left" aria-label="Về trang chủ QLTD Bank">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-[#123B5D] text-sm font-bold tracking-tight text-white shadow-sm">Q</span>
            <span className="hidden min-w-0 sm:block">
              <span className="block text-[15px] font-semibold tracking-[-0.02em] text-[#123B5D]">QLTD Bank</span>
              <span className="block truncate text-[11px] text-slate-500">Credit operations workspace</span>
            </span>
          </button>
        </div>

        <div className="hidden min-w-0 flex-1 justify-center px-8 lg:flex">
          <button type="button" onClick={() => setCommandOpen(true)} className="flex h-10 w-full max-w-[430px] items-center gap-3 rounded-control border border-slate-200 bg-slate-50/70 px-3 text-left text-sm text-slate-500 transition-colors hover:border-slate-300 hover:bg-white" aria-label="Mở tìm kiếm toàn hệ thống">
            <Search size={17} className="text-slate-400" aria-hidden="true" />
            <span className="flex-1">Tìm hồ sơ, khách hàng, hợp đồng...</span>
            <span className="hidden items-center gap-1 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 xl:flex"><Command size={10} /> K</span>
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <div className="hidden items-center gap-2 rounded-control bg-slate-50 px-3 py-2 text-left xl:flex">
            <span className="h-2 w-2 rounded-full bg-[#0F766E]" aria-hidden="true" />
            <span><span className="block text-[10px] font-medium text-slate-400">Không gian</span><span className="block text-xs font-semibold text-slate-700">Toàn hệ thống</span></span>
          </div>
          <button
            type="button"
            onClick={() => setDarkMode((value) => !value)}
            className="flex h-10 w-10 items-center justify-center rounded-control text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#123B5D] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            aria-label={darkMode ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
            title={darkMode ? 'Giao diện sáng' : 'Giao diện tối'}
          >
            {darkMode ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
          </button>
          <NotificationBell />
          <div className="h-7 w-px bg-slate-200" aria-hidden="true" />
          <div className="relative">
            <button type="button" onClick={() => setUserMenuOpen((value) => !value)} className="flex min-h-10 items-center gap-2 rounded-control px-1.5 transition-colors hover:bg-slate-50 sm:px-2" aria-label="Mở menu tài khoản" aria-expanded={userMenuOpen}>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#123B5D] text-white"><UserRound size={16} aria-hidden="true" /></span>
              <span className="hidden max-w-36 text-left md:block"><span className="block truncate text-[13px] font-semibold text-slate-800">{user?.hoTen || 'Người dùng'}</span><span className="block truncate text-[11px] text-slate-500">{user?.tenVaiTro || 'Tài khoản vận hành'}</span></span>
            </button>
            {userMenuOpen && <>
              <button type="button" className="fixed inset-0 z-10 cursor-default" aria-label="Đóng menu tài khoản" onClick={() => setUserMenuOpen(false)} />
              <div className="absolute right-0 z-20 mt-2 w-72 overflow-hidden rounded-panel border border-slate-200 bg-white py-1 shadow-menu motion-safe:animate-[menu-in_160ms_var(--ease-enter)]">
                <div className="border-b border-slate-100 px-4 py-3"><p className="truncate text-sm font-semibold text-slate-800">{user?.hoTen}</p><p className="truncate text-xs text-slate-500">{user?.email}</p></div>
                <button type="button" onClick={() => { setUserMenuOpen(false); setChangePwOpen(true); }} className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm text-slate-700 transition-colors hover:bg-slate-50"><KeyRound size={16} className="text-slate-500" aria-hidden="true" />Đổi mật khẩu</button>
                <button type="button" onClick={handleLogout} className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm text-red-700 transition-colors hover:bg-red-50"><LogOut size={16} aria-hidden="true" />Đăng xuất</button>
              </div>
            </>}
          </div>
        </div>
      </div>

      <ChangePasswordModal open={changePwOpen} onClose={() => setChangePwOpen(false)} />

      {commandOpen && <div className="fixed inset-0 z-[70] flex items-start justify-center bg-[#0B1F33]/45 px-4 pt-[12vh] motion-safe:animate-[backdrop-in_160ms_var(--ease-enter)]" role="dialog" aria-modal="true" aria-labelledby="command-title">
        <div className="w-full max-w-xl overflow-hidden rounded-panel border border-slate-200 bg-white shadow-2xl motion-safe:animate-[modal-in_200ms_var(--ease-enter)]">
          <div className="flex items-center gap-3 border-b border-slate-200 px-4"><Search size={18} className="text-slate-400" aria-hidden="true" /><input ref={searchRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm trong không gian vận hành..." className="h-14 min-w-0 flex-1 bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400" aria-label="Tìm trang chức năng" /><button type="button" onClick={() => setCommandOpen(false)} className="flex h-9 w-9 items-center justify-center rounded-control text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Đóng tìm kiếm"><X size={17} /></button></div>
          <div className="max-h-[52vh] overflow-y-auto p-2">
            {filteredNav.length === 0 ? <p className="px-3 py-10 text-center text-sm text-slate-500">Không tìm thấy màn hình phù hợp.</p> : filteredNav.map((item) => { const Icon = item.icon; return <button key={item.path} type="button" onClick={() => goTo(item.path)} className="flex min-h-14 w-full items-center gap-3 rounded-control px-3 text-left transition-colors hover:bg-slate-50 focus-visible:bg-slate-50"><span className="flex h-9 w-9 items-center justify-center rounded-control bg-[#E8F2F2] text-[#0F766E]"><Icon size={17} aria-hidden="true" /></span><span className="min-w-0"><span className="block text-sm font-semibold text-slate-800">{item.label}</span><span className="block truncate text-xs text-slate-500">{item.description}</span></span></button>; })}
          </div>
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2 text-[11px] text-slate-400"><span>Điều hướng nhanh</span><span>Esc để đóng</span></div>
        </div>
      </div>}
    </header>
  );
}
