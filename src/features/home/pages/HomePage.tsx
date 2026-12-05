import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, BarChart3, Bell, CheckCircle2, ChevronLeft, ChevronRight, ClipboardCheck,
  Database, FileCheck2, FileSignature, Gauge, History, Landmark, Search,
  Lock, Menu, ShieldCheck, Users, X,
} from 'lucide-react';
import { useAuthStore } from '../../../stores/auth.store';
import { usePermission } from '../../../hooks/usePermission';
import { dashboardApi, type DashboardStats } from '../../../api/dashboard.api';
import { formatCurrency } from '../../../utils/formatters';
import { PERM, type Perm } from '../../../utils/permissions';

const services: { label: string; description: string; path: string; perm: Perm; icon: typeof FileCheck2; image: string }[] = [
  { label: 'Hồ sơ vay', description: 'Tạo mới, tra cứu và theo dõi hành trình hồ sơ.', path: '/loans', perm: PERM.VIEW_LOANS, icon: FileCheck2, image: 'https://images.unsplash.com/photo-1554224154-26032ffc0d07?auto=format&fit=crop&w=900&q=75' },
  { label: 'Khách hàng', description: 'Quản lý hồ sơ định danh và quan hệ tín dụng.', path: '/customers', perm: PERM.VIEW_CUSTOMERS, icon: Users, image: 'https://images.unsplash.com/photo-1556761175-4b46a572b786?auto=format&fit=crop&w=900&q=75' },
  { label: 'Thẩm định', description: 'Đánh giá hồ sơ, tài sản và tài liệu liên quan.', path: '/appraisal', perm: PERM.VIEW_APPRAISAL, icon: ClipboardCheck, image: 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=900&q=75' },
  { label: 'Phê duyệt', description: 'Hàng chờ quyết định và kiểm soát hạn mức.', path: '/approval', perm: PERM.VIEW_APPROVAL, icon: CheckCircle2, image: 'https://images.unsplash.com/photo-1551836022-d5d88e9218df?auto=format&fit=crop&w=900&q=75' },
  { label: 'Hợp đồng', description: 'Theo dõi hồ sơ sau phê duyệt và ký kết.', path: '/contracts', perm: PERM.VIEW_CONTRACTS, icon: FileSignature, image: 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=900&q=75' },
  { label: 'Thanh toán', description: 'Quản lý giải ngân và các kỳ thanh toán.', path: '/payments', perm: PERM.VIEW_PAYMENTS, icon: BarChart3, image: 'https://images.unsplash.com/photo-1559526324-593bc073d938?auto=format&fit=crop&w=900&q=75' },
];

const slides = [
  {
    eyebrow: 'Nền tảng vận hành tín dụng',
    title: 'Vận hành tín dụng rõ ràng, liền mạch.',
    description: 'Một không gian làm việc thống nhất cho toàn bộ hành trình tín dụng — từ khách hàng, hồ sơ vay đến thẩm định, phê duyệt và giải ngân.',
    img: 'https://images.unsplash.com/photo-1554224155-6726b3ff852f?auto=format&fit=crop&w=1600&q=70',
  },
  {
    eyebrow: 'Kiểm soát theo vai trò',
    title: 'Mọi quyết định nằm trong đúng ranh giới quyền hạn.',
    description: 'Phân quyền rõ ràng theo nghiệp vụ, giúp đúng người xử lý đúng bước, hạn chế thao tác ngoài thẩm quyền.',
    img: 'https://images.unsplash.com/photo-1556761175-b413da4baf72?auto=format&fit=crop&w=1600&q=70',
  },
  {
    eyebrow: 'Truy vết đầy đủ',
    title: 'Từ hồ sơ đến giải ngân, mọi thao tác được ghi nhận.',
    description: 'Nhật ký hệ thống và trạng thái hồ sơ liên tục, phục vụ đối soát, kiểm soát nội bộ và kiểm toán.',
    img: 'https://images.unsplash.com/photo-1517245386807-bb431899f9e9?auto=format&fit=crop&w=1600&q=70',
  },
];

const quickActions = [
  { label: 'Tạo hồ sơ vay', description: 'Bắt đầu một hồ sơ mới', path: '/loans', perm: PERM.VIEW_LOANS, icon: FileCheck2 },
  { label: 'Tra cứu khách hàng', description: 'Xem quan hệ tín dụng', path: '/customers', perm: PERM.VIEW_CUSTOMERS, icon: Search },
  { label: 'Mở hàng chờ phê duyệt', description: 'Xử lý quyết định đang chờ', path: '/approval', perm: PERM.VIEW_APPROVAL, icon: CheckCircle2 },
  { label: 'Xem báo cáo', description: 'Theo dõi danh mục tín dụng', path: '/dashboard', perm: PERM.VIEW_DASHBOARD, icon: BarChart3 },
];

const pillars = [
  { icon: ShieldCheck, title: 'Kiểm soát theo vai trò', text: 'Mỗi nghiệp vụ được cấp quyền chính xác, đúng người đúng việc.' },
  { icon: Database, title: 'Dữ liệu tập trung', text: 'Hồ sơ, hợp đồng và thanh toán nằm trong một nguồn dữ liệu.' },
  { icon: Gauge, title: 'Quy trình liền mạch', text: 'Hành trình tín dụng được theo dõi từng bước, không rời rạc.' },
  { icon: History, title: 'Truy vết đầy đủ', text: 'Mọi thao tác được ghi nhận, phục vụ kiểm soát và đối soát.' },
];

const spotlightItems = [
  {
    eyebrow: 'Trung tâm điều hành',
    title: 'Danh mục tín dụng trong tầm nhìn.',
    description: 'Theo dõi quy mô giải ngân, hàng chờ xử lý và các chỉ số quan trọng trên một màn hình tổng quan.',
    image: 'https://images.unsplash.com/photo-1556761175-5973dc0f32e7?auto=format&fit=crop&w=1400&q=80',
    path: '/dashboard',
  },
  {
    eyebrow: 'Hành trình hồ sơ',
    title: 'Mỗi hồ sơ một trạng thái rõ ràng.',
    description: 'Từ tiếp nhận, thẩm định đến phê duyệt và giải ngân, đội ngũ luôn biết bước tiếp theo cần thực hiện.',
    image: 'https://images.unsplash.com/photo-1551836022-d5d88e9218df?auto=format&fit=crop&w=1400&q=80',
    path: '/loans',
  },
  {
    eyebrow: 'Kiểm soát quyết định',
    title: 'Phê duyệt đúng người, đúng thời điểm.',
    description: 'Hàng chờ phê duyệt được tổ chức theo vai trò và hạn mức, giúp quyết định nhanh nhưng vẫn có kiểm soát.',
    image: 'https://images.unsplash.com/photo-1556761175-4b46a572b786?auto=format&fit=crop&w=1400&q=80',
    path: '/approval',
  },
  {
    eyebrow: 'Đối soát và truy vết',
    title: 'Dữ liệu đáng tin cậy cho mọi cuộc kiểm tra.',
    description: 'Nhật ký thao tác và lịch sử hồ sơ tạo nền tảng minh bạch cho kiểm soát nội bộ và đối soát.',
    image: '/images/anhdulieu.jpg',
    path: '/audit',
  },
];

const HomePage = () => {
  const { isAuthenticated, user } = useAuthStore();
  const { can } = usePermission();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [slide, setSlide] = useState(0);
  const [brokenImages, setBrokenImages] = useState<Record<number, boolean>>({});
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [stats, setStats] = useState<DashboardStats | null>(null);

  useEffect(() => {
    if (!isAuthenticated) return;
    dashboardApi.getStats().then((response) => setStats(response.data)).catch(() => setStats(null));
  }, [isAuthenticated]);

  const availableServices = useMemo(
    () => services.filter((service) => isAuthenticated && can(service.perm)),
    [can, isAuthenticated]
  );
  const firstService = availableServices[0];

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => setSlide((value) => (value + 1) % slides.length), 7000);
    return () => window.clearInterval(id);
  }, []);

  const active = slides[slide];
  const nextSlide = () => setSlide((value) => (value + 1) % slides.length);
  const previousSlide = () => setSlide((value) => (value - 1 + slides.length) % slides.length);

  const handleSlideKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === 'ArrowRight') nextSlide();
    if (event.key === 'ArrowLeft') previousSlide();
  };

  return (
    <div className="min-h-screen bg-paper text-slate-900">
      {/* Top utility bar */}
      <div className="bg-ink text-xs text-slate-300">
        <div className="mx-auto flex h-9 max-w-[1440px] items-center justify-between px-5 sm:px-8">
          <span>Nền tảng quản lý tín dụng nội bộ · Phiên bản 1.0.0</span>
          <span className="hidden items-center gap-2 sm:flex">
            <ShieldCheck size={13} className="text-jade-400" /> Bảo mật theo vai trò
          </span>
        </div>
      </div>

      {/* Main navigation */}
      <header className="border-b border-[#e3eaf2] bg-white shadow-panel">
        <div className="mx-auto flex h-[64px] max-w-[1440px] items-center justify-between px-5 sm:px-8">
          <Link to="/" className="flex items-center gap-2.5 rounded-md focus-visible:outline-2 focus-visible:outline-jade-600">
            <span className="flex h-9 w-9 items-center justify-center rounded-control bg-jade-600 text-base font-bold text-white">Q</span>
            <span className="hidden sm:block">
              <strong className="block text-[14px] tracking-tight text-slate-950">QLTD Bank</strong>
              <span className="block text-[11px] font-medium text-slate-500">Credit operations</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-6 text-[13px] font-medium text-slate-600 lg:flex" aria-label="Điều hướng trang chủ">
            <a href="#tong-quan" className="transition-colors hover:text-jade-700">Tổng quan</a>
            <a href="#dich-vu" className="transition-colors hover:text-jade-700">Dịch vụ</a>
            <a href="#van-hanh" className="transition-colors hover:text-jade-700">Vận hành</a>
          </nav>
          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <Link to={firstService?.path || '/dashboard'} className="hidden h-10 items-center gap-2 rounded-control bg-jade-600 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-jade-700 sm:flex">
                Mở không gian làm việc <ArrowRight size={15} />
              </Link>
            ) : (
              <Link to="/login" className="hidden h-10 items-center rounded-control bg-ink px-4 text-[13px] font-semibold text-white transition-colors hover:bg-navy-700 sm:flex">
                Đăng nhập
              </Link>
            )}
            <button type="button" onClick={() => setMobileOpen(!mobileOpen)} className="flex h-10 w-10 items-center justify-center rounded-control text-slate-700 lg:hidden" aria-label="Mở menu" aria-expanded={mobileOpen}>
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
        {mobileOpen && (
          <div className="border-t border-[#e3eaf2] bg-white px-5 py-4 lg:hidden">
            <nav className="flex flex-col gap-1 text-[13px] font-medium">
              <a href="#tong-quan" onClick={() => setMobileOpen(false)} className="rounded-control px-3 py-3 text-slate-700 hover:bg-slate-50">Tổng quan</a>
              <a href="#dich-vu" onClick={() => setMobileOpen(false)} className="rounded-control px-3 py-3 text-slate-700 hover:bg-slate-50">Dịch vụ</a>
              <a href="#van-hanh" onClick={() => setMobileOpen(false)} className="rounded-control px-3 py-3 text-slate-700 hover:bg-slate-50">Vận hành</a>
            </nav>
          </div>
        )}
      </header>

      <main>
        {/* Hero banner */}
        <section id="tong-quan" className="relative overflow-hidden bg-ink text-white" onKeyDown={handleSlideKeyDown} tabIndex={-1} aria-roledescription="carousel" aria-label="Banner giới thiệu QLTD Bank">
          {slides.map((s, index) => (
            <div
              key={s.title}
              aria-hidden={index !== slide}
              role="group"
              aria-roledescription="slide"
              aria-label={`Banner ${index + 1} trên ${slides.length}`}
              className={`absolute inset-0 transition-[opacity,transform] duration-1000 motion-transition ${index === slide ? 'scale-100 opacity-100' : 'scale-[1.04] opacity-0'}`}
            >
              {brokenImages[index] ? (
                <div className="absolute inset-0 bg-gradient-to-br from-ink via-navy-900 to-navy-700" />
              ) : (
                <img
                  src={s.img}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-[7000ms] motion-safe:scale-105"
                  loading="eager"
                  onError={() => setBrokenImages((prev) => ({ ...prev, [index]: true }))}
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-r from-ink/90 via-ink/55 to-navy-800/25" />
            </div>
          ))}

          <div className="relative mx-auto flex min-h-[420px] max-w-[1440px] flex-col justify-center px-5 py-16 sm:px-8 lg:min-h-[520px]">
            <div key={slide} className="max-w-2xl motion-safe:animate-[page-enter_400ms_var(--ease-enter)]">
              <p className="flex items-center gap-2 text-[13px] font-medium text-jade-400">
                <span className="h-px w-8 bg-jade-400" aria-hidden="true" />
                {active.eyebrow}
              </p>
              <h1 className="mt-5 text-3xl font-semibold leading-tight tracking-[-0.03em] sm:text-4xl lg:text-5xl">
                {active.title}
              </h1>
              <p className="mt-5 max-w-xl text-[15px] leading-7 text-slate-300">
                {active.description}
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  to={isAuthenticated ? (firstService?.path || '/dashboard') : '/login'}
                  className="inline-flex h-11 items-center gap-2.5 rounded-control bg-jade-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-jade-500"
                >
                  {isAuthenticated ? 'Tiếp tục công việc' : 'Bắt đầu phiên làm việc'}
                  <ArrowRight size={16} />
                </Link>
                <a href="#dich-vu" className="inline-flex h-11 items-center rounded-control border border-white/25 px-5 text-sm font-semibold text-white transition-colors hover:border-jade-400 hover:text-jade-400">
                  Khám phá dịch vụ
                </a>
              </div>
            </div>

            <div className="absolute inset-x-5 bottom-6 flex items-center justify-between sm:inset-x-8">
              <div role="tablist" aria-label="Chọn banner" className="flex items-center gap-2">
                {slides.map((s, index) => (
                  <button
                    key={s.title}
                    type="button"
                    role="tab"
                    aria-selected={index === slide}
                    aria-label={`Banner ${index + 1}`}
                    onClick={() => setSlide(index)}
                    className={`h-1.5 rounded-full transition-[width,background-color] duration-200 motion-transition ${index === slide ? 'w-8 bg-jade-400' : 'w-3 bg-white/30 hover:bg-white/60'}`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={previousSlide}
                  aria-label="Banner trước"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 text-white transition-colors duration-150 hover:border-jade-400 hover:text-jade-400"
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  onClick={nextSlide}
                  aria-label="Banner sau"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 text-white transition-colors duration-150 hover:border-jade-400 hover:text-jade-400"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Quick actions */}
        <section className="border-b border-[#e3eaf2] bg-surface-subtle">
          <div className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {quickActions.map((action, index) => {
                const Icon = action.icon;
                const allowed = !isAuthenticated || can(action.perm);
                return <Link key={action.label} to={!isAuthenticated ? '/login' : allowed ? action.path : '/dashboard'} className="group qltd-panel flex items-center gap-3 p-4 transition-[border-color,box-shadow,transform] duration-200 motion-transition hover:-translate-y-0.5 hover:border-jade-500 hover:shadow-panel motion-safe:animate-[page-enter_220ms_var(--ease-enter)]" style={{ animationDelay: `${index * 50}ms` }}><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-panel bg-jade-50 text-jade-700 transition-colors group-hover:bg-jade-600 group-hover:text-white"><Icon size={18} /></span><span className="min-w-0"><strong className="block truncate text-[13px] text-slate-900">{action.label}</strong><span className="mt-0.5 block truncate text-xs text-slate-500">{action.description}</span></span><ArrowRight size={15} className="ml-auto shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-jade-600" /></Link>;
              })}
            </div>
          </div>
        </section>

        {/* Operational KPI */}
        <section className="border-b border-[#e3eaf2] bg-white">
          <div className="mx-auto max-w-[1440px] px-5 py-10 sm:px-8">
            <div className="mb-5 flex items-end justify-between gap-4"><div><p className="text-xs font-semibold text-jade-700">Toàn cảnh vận hành</p><h2 className="mt-1 text-xl font-semibold text-slate-950">Các chỉ số đáng chú ý</h2></div><Link to="/dashboard" className="hidden items-center gap-1.5 text-xs font-semibold text-jade-700 sm:flex">Mở dashboard <ArrowRight size={14} /></Link></div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[['Hồ sơ đang xử lý', stats?.hoSoDangXyLy, 'bg-navy-50 text-navy-700'], ['Hồ sơ đã duyệt', stats?.hoSoDaDuyet, 'bg-emerald-50 text-emerald-700'], ['Giải ngân tháng này', stats ? formatCurrency(stats.tienGiaiNganThangNay) : '—', 'bg-jade-50 text-jade-700'], ['Tỷ lệ quá hạn', stats ? `${stats.tiLeQuaHan.toFixed(2)}%` : '—', 'bg-amber-50 text-amber-700']].map(([label, value, color], index) => <div key={String(label)} className="qltd-panel p-4 motion-safe:animate-[page-enter_220ms_var(--ease-enter)]" style={{ animationDelay: `${index * 60}ms` }}><span className={`inline-flex rounded-control px-2 py-1 text-[11px] font-semibold ${color}`}>{label}</span><p className="mt-4 text-2xl font-semibold tracking-tight text-slate-950 tabular-nums">{typeof value === 'number' ? value.toLocaleString('vi-VN') : value}</p><p className="mt-1 text-xs text-slate-500">Cập nhật từ hệ thống</p></div>)}
            </div>
          </div>
        </section>

        {/* Quick services */}
        <section id="dich-vu" className="border-b border-[#e3eaf2] bg-white">
          <div className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-semibold text-jade-700">Dịch vụ</p>
                <h2 className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] text-slate-950">Mọi quy trình, một nơi.</h2>
              </div>
              <p className="max-w-md text-[13px] leading-6 text-slate-500">
                {isAuthenticated ? `Xin chào ${user?.hoTen || 'bạn'}, chọn một không gian để bắt đầu.` : 'Đăng nhập để mở toàn bộ không gian nghiệp vụ theo vai trò của bạn.'}
              </p>
            </div>
            <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {(isAuthenticated ? availableServices : services).map((service) => {
                const Icon = service.icon;
                const locked = isAuthenticated && !can(service.perm);
                return (
                  <Link
                    key={service.path}
                    to={isAuthenticated ? (locked ? '/dashboard' : service.path) : '/login'}
                    className={`group qltd-panel relative flex min-h-[300px] flex-col justify-end overflow-hidden p-5 text-white transition-[border-color,box-shadow,transform] duration-200 motion-transition hover:-translate-y-0.5 hover:border-jade-500 hover:shadow-menu`}
                  >
                    <img src={service.image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink/95 via-ink/55 to-ink/15" />
                    <div className="relative z-10">
                      <div className="flex items-center justify-between">
                        <div className="flex h-11 w-11 items-center justify-center rounded-panel bg-white/90 text-navy-700 transition-colors duration-200 group-hover:bg-jade-400 group-hover:text-white">
                          <Icon size={19} />
                        </div>
                        {locked && <span className="flex items-center gap-1 text-[11px] font-medium text-white/80"><Lock size={12} /> Chưa có quyền</span>}
                      </div>
                      <h3 className="mt-4 text-[15px] font-semibold text-white">{service.label}</h3>
                      <p className="mt-1.5 max-w-xs text-[13px] leading-6 text-white/75">{service.description}</p>
                    </div>
                    <span className="relative z-10 mt-4 flex items-center gap-1.5 text-[13px] font-semibold text-jade-300">
                      {isAuthenticated ? (locked ? 'Xem tổng quan' : 'Mở không gian') : 'Đăng nhập để tiếp tục'}
                      <ArrowRight size={15} className="transition-transform duration-200 group-hover:translate-x-0.5" />
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* Spotlight carousel */}
        <section
          className="relative overflow-hidden bg-ink py-16 sm:py-20"
          style={{ backgroundImage: `url(${spotlightItems[spotlightIndex].image})`, backgroundPosition: 'center', backgroundSize: 'cover' }}
        >
          <div className="absolute inset-0 bg-ink/75" aria-hidden="true" />
          <div className="absolute inset-0 bg-gradient-to-b from-navy-900/80 via-ink/70 to-ink/90" aria-hidden="true" />
          <div className="relative mx-auto max-w-[1440px] px-5 sm:px-8">
            <div className="mb-8 text-center">
              <p className="text-xs font-semibold text-jade-300">QLTD Bank spotlight</p>
              <h2 className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] text-white sm:text-3xl">Một nền tảng, nhiều góc nhìn vận hành.</h2>
            </div>
            <div className="relative flex h-[430px] items-stretch gap-3 sm:h-[470px] sm:gap-4" aria-label="Điểm nổi bật vận hành">
              {spotlightItems.map((item, index) => {
                const active = index === spotlightIndex;
                return (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => setSpotlightIndex(index)}
                    className={`group relative min-w-0 overflow-hidden rounded-panel border border-white/15 text-left transition-[flex,opacity,transform] duration-700 motion-transition ${active ? 'flex-[7] opacity-100' : 'flex-[1.25] opacity-80 hover:opacity-100'}`}
                    aria-pressed={active}
                    aria-label={`${item.eyebrow}: ${item.title}`}
                  >
                    <img src={item.image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                    <div className={`absolute inset-0 transition-colors duration-500 ${active ? 'bg-gradient-to-t from-ink/95 via-ink/50 to-ink/10' : 'bg-ink/65 group-hover:bg-ink/45'}`} />
                    <div className={`absolute inset-x-0 bottom-0 p-5 sm:p-7 ${active ? 'opacity-100' : 'opacity-0'} transition-opacity duration-500`}>
                      <p className="text-xs font-semibold text-jade-300">{item.eyebrow}</p>
                      <h3 className="mt-2 max-w-xl text-xl font-semibold leading-tight text-white sm:text-3xl">{item.title}</h3>
                      <p className="mt-3 max-w-lg text-[13px] leading-6 text-white/75">{item.description}</p>
                      <Link to={item.path} onClick={(event) => event.stopPropagation()} className="mt-5 inline-flex items-center gap-2 text-[13px] font-semibold text-jade-300">Mở không gian <ArrowRight size={15} /></Link>
                    </div>
                    {!active && <span className="absolute bottom-5 left-4 origin-left -rotate-90 whitespace-nowrap text-xs font-semibold text-white/85 sm:left-5">{item.eyebrow}</span>}
                  </button>
                );
              })}
            </div>
            <div className="mt-5 flex justify-center gap-2" role="tablist" aria-label="Chọn điểm nổi bật">
              {spotlightItems.map((item, index) => (
                <button key={item.title} type="button" role="tab" aria-selected={index === spotlightIndex} aria-label={item.eyebrow} onClick={() => setSpotlightIndex(index)} className={`h-1.5 rounded-full transition-[width,background-color] duration-300 ${index === spotlightIndex ? 'w-8 bg-jade-600' : 'w-3 bg-slate-300 hover:bg-slate-400'}`} />
              ))}
            </div>
          </div>
        </section>

        {/* Capability band */}
        <section className="bg-ink text-white">
          <div className="mx-auto grid max-w-[1440px] gap-8 px-5 py-14 sm:grid-cols-2 sm:px-8 lg:grid-cols-4">
            {pillars.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div key={pillar.title} className="border-l-2 border-jade-600 pl-5">
                  <Icon size={20} className="text-jade-400" />
                  <h3 className="mt-4 text-[15px] font-semibold">{pillar.title}</h3>
                  <p className="mt-1.5 text-[13px] leading-6 text-slate-400">{pillar.text}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Operations + CTA share one continuous image background */}
        <div
          className="relative overflow-hidden bg-ink bg-cover bg-center"
          style={{ backgroundImage: "url('/images/anhnentoanha.png')" }}
        >
          {/* Operations */}
          <section id="van-hanh" className="relative">
            <div className="mx-auto grid max-w-[1440px] gap-8 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[0.8fr_1.2fr]">
              <div className="self-start rounded-panel bg-ink/90 p-6 shadow-menu sm:p-7">
                <p className="text-xs font-semibold text-jade-300">Vận hành</p>
                <h2 className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] text-white sm:text-3xl">Rõ ràng ở mọi quyết định.</h2>
                <p className="mt-4 max-w-md text-[13px] leading-7 text-slate-200">
                  Từ tín hiệu đầu tiên đến quyết định cuối cùng, mỗi bước được đặt trong đúng ngữ cảnh để đội ngũ làm việc nhanh và chính xác hơn.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="qltd-panel border-white/70 bg-white/95 p-5 shadow-menu sm:row-span-2">
                  <Bell size={20} className="text-jade-600" />
                  <h3 className="mt-4 text-[15px] font-semibold text-slate-950">Luôn biết điều cần làm tiếp theo</h3>
                  <p className="mt-1.5 text-[13px] leading-6 text-slate-500">
                    Thông báo và hàng chờ đặt đúng nơi cần chú ý, kèm trạng thái cập nhật liên tục.
                  </p>
                </div>
                <div className="qltd-panel border-white/70 bg-white/95 p-5 shadow-menu">
                  <History size={20} className="text-navy-500" />
                  <h3 className="mt-4 text-[15px] font-semibold text-slate-950">Truy vết đầy đủ</h3>
                  <p className="mt-1.5 text-[13px] leading-6 text-slate-500">
                    Mọi thao tác được ghi nhận trong nhật ký hệ thống, phục vụ kiểm soát và đối soát.
                  </p>
                </div>
                <div className="qltd-panel border-white/70 bg-white/95 p-5 shadow-menu">
                  <FileCheck2 size={20} className="text-navy-500" />
                  <h3 className="mt-4 text-[15px] font-semibold text-slate-950">Một nguồn dữ liệu đáng tin cậy</h3>
                  <p className="mt-1.5 text-[13px] leading-6 text-slate-500">
                    Các nhóm cùng nhìn thấy tiến trình tín dụng trên cùng một nền tảng.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* CTA band */}
          <section className="relative border-t border-white/30">
            <div className="relative mx-auto max-w-[1440px] px-5 py-10 text-center sm:px-8 sm:py-14">
              <div className="mx-auto flex max-w-2xl flex-col items-center gap-5 rounded-panel bg-white/90 px-6 py-8 shadow-menu backdrop-blur-[2px] sm:px-10">
                <Landmark size={28} className="text-jade-600" />
                <h2 className="text-2xl font-semibold tracking-[-0.02em] text-slate-950">Sẵn sàng cho phiên làm việc hôm nay?</h2>
                <p className="max-w-lg text-[13px] leading-6 text-slate-600">
                  Mở không gian vận hành và tiếp tục đúng vị trí bạn dừng lại: hàng chờ phê duyệt, hồ sơ cần thẩm định hoặc các kỳ thanh toán tới hạn.
                </p>
                <Link
                  to={isAuthenticated ? (firstService?.path || '/dashboard') : '/login'}
                  className="inline-flex h-11 items-center gap-2.5 rounded-control bg-ink px-6 text-sm font-semibold text-white transition-colors hover:bg-navy-700"
                >
                  {isAuthenticated ? 'Mở không gian làm việc' : 'Đăng nhập'}
                  <ArrowRight size={16} />
                </Link>
              </div>
            </div>
          </section>
        </div>
      </main>

      <footer className="border-t border-[#e3eaf2] bg-white">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-5 py-7 text-[13px] sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <span className="flex h-7 w-7 items-center justify-center rounded-control bg-ink text-xs text-white">Q</span>
            QLTD Bank
          </div>
          <p className="text-slate-400">Nền tảng quản lý tín dụng nội bộ · Bảo mật · Hỗ trợ · Phiên bản 1.0.0</p>
        </div>
      </footer>
    </div>
  );
};

export default HomePage;
