import { useEffect, useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Header from '../components/layout/Header';
import ContextStatusBar from '../components/layout/ContextStatusBar';

const PrivateLayout = ({ children }: { children?: React.ReactNode }) => {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileNavOpen]);

  return (
    <div className="min-h-screen bg-paper text-slate-800">
      <Header onToggleNavigation={() => setMobileNavOpen((value) => !value)} onHome={() => navigate('/')} />
      <Sidebar mobileOpen={mobileNavOpen} onNavigate={() => setMobileNavOpen(false)} />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[1600px] px-4 py-6 pb-6 outline-none sm:px-6 lg:px-8 lg:py-7 lg:pb-20">
        <div key={location.pathname} className="motion-safe:animate-[page-enter_220ms_var(--ease-enter)]">{children || <Outlet />}</div>
      </main>
      <ContextStatusBar />
    </div>
  );
};

export default PrivateLayout;
