import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle, ArrowDownRight, ArrowRight, ArrowUpRight, CalendarDays,
  CheckCircle2, CircleDollarSign, Clock3, FileCheck2, RefreshCw, ShieldAlert,
} from 'lucide-react';
import { dashboardApi, HoSoTheoTrangThai, TopKhachHang, DashboardStats, ChartData, RiskHeatmapItem, RiskLevel } from '../../../api/dashboard.api';
import { exportApi } from '../../../api/export.api';
import { formatCurrency } from '../../../utils/formatters';
import ExportButton from '../../../components/common/ExportButton';
import { TRANG_THAI_HO_SO } from '../../../utils/constants';

const statusColor: Record<string, string> = {
  MOI: '#3b82f6', DA_NOP: '#06b6d4', DANG_XEM_XET: '#eab308', DU_TAI_LIEU: '#14b8a6',
  DANG_THAM_DINH: '#f97316', CHO_PHE_DUYET: '#8b5cf6', DA_PHE_DUYET: '#22c55e',
  TU_CHOI: '#ef4444', DA_LAP_HOP_DONG: '#10b981', DA_GIAI_NGAN: '#0d9488', DA_DONG: '#94a3b8',
};

const moneyCompact = (amount: number) => {
  if (amount >= 1_000_000_000) return `${(amount / 1_000_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tỷ`;
  if (amount >= 1_000_000) return `${(amount / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 0 })} tr`;
  return formatCurrency(amount);
};

const Dashboard = () => {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [hoSoByStatus, setHoSoByStatus] = useState<HoSoTheoTrangThai[]>([]);
  const [giaiNganTheoThang, setGiaiNganTheoThang] = useState<ChartData[]>([]);
  const [topKhachHang, setTopKhachHang] = useState<TopKhachHang[]>([]);
  const [riskHeatmap, setRiskHeatmap] = useState<RiskHeatmapItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const [statsRes, statusRes, monthRes, topRes, heatmapRes] = await Promise.all([
        dashboardApi.getStats(), dashboardApi.getHoSoByStatus(),
        dashboardApi.getGiaiNganTheoThang(), dashboardApi.getTopKhachHang(10),
        dashboardApi.getRiskHeatmap(),
      ]);
      setStats(statsRes.data);
      setHoSoByStatus(statusRes.data);
      setGiaiNganTheoThang(monthRes.data);
      setTopKhachHang(topRes.data);
      setRiskHeatmap(heatmapRes.data);
    } catch (loadError) {
      console.error('Failed to load dashboard:', loadError);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadAll(); }, [loadAll]);

  const stageTotal = useMemo(() => hoSoByStatus.reduce((sum, stage) => sum + stage.soLuong, 0), [hoSoByStatus]);
  const maxMonth = Math.max(...giaiNganTheoThang.map((item) => item.value), 1);
  const currentMonth = giaiNganTheoThang[giaiNganTheoThang.length - 1];
  const previousMonth = giaiNganTheoThang[giaiNganTheoThang.length - 2];
  const trend = currentMonth && previousMonth && previousMonth.value > 0
    ? ((currentMonth.value - previousMonth.value) / previousMonth.value) * 100
    : null;
  const attentionStages = hoSoByStatus.filter((item) => ['MOI', 'DA_NOP', 'DANG_XEM_XET', 'DU_TAI_LIEU', 'DANG_THAM_DINH', 'CHO_PHE_DUYET'].includes(item.trangThai));
  const totalAttention = attentionStages.reduce((sum, item) => sum + item.soLuong, 0);
  const peakMonth = giaiNganTheoThang.reduce<ChartData | null>((peak, item) => !peak || item.value > peak.value ? item : peak, null);

  if (loading) return (
    <div className="space-y-6" aria-busy="true" aria-label="Đang tải tổng quan">
      <div className="motion-shimmer h-24 rounded-lg" />
      <div className="grid gap-5 xl:grid-cols-[1.55fr_0.8fr]"><div className="motion-shimmer h-[280px] rounded-lg ring-1 ring-slate-200" /><div className="motion-shimmer h-[280px] rounded-lg ring-1 ring-slate-200" /></div>
      <div className="grid gap-5 xl:grid-cols-2"><div className="motion-shimmer h-[300px] rounded-lg ring-1 ring-slate-200" /><div className="motion-shimmer h-[300px] rounded-lg ring-1 ring-slate-200" /></div>
    </div>
  );

  if (error) return (
    <div role="alert" className="flex min-h-[420px] flex-col items-center justify-center rounded-lg border border-red-200 bg-red-50/50 px-6 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#b42318]"><AlertCircle size={22} /></div>
      <h1 className="text-lg font-semibold text-[#8f1d14]">Không tải được dữ liệu tổng quan</h1>
      <p className="mt-1.5 max-w-md text-sm leading-6 text-red-700">Kiểm tra kết nối đến hệ thống rồi thử tải lại. Dữ liệu chưa tải được sẽ không hiển thị như số 0.</p>
      <button type="button" onClick={() => void loadAll()} className="mt-6 inline-flex h-10 items-center gap-2 rounded-md bg-[#b42318] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#8f1d14]"><RefreshCw size={15} />Thử tải lại</button>
    </div>
  );

  return (
    <div className="space-y-6 pb-8">
      <header className="flex flex-col justify-between gap-5 border-b border-[#e3eaf2] pb-6 sm:flex-row sm:items-end">
        <div className="motion-safe:animate-[page-enter_240ms_var(--ease-enter)]">
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-slate-950 sm:text-[28px]">Tổng quan danh mục</h1>
          <p className="mt-1.5 text-[13px] text-slate-500">Bức tranh tín dụng · Cập nhật {new Date().toLocaleDateString('vi-VN')}</p>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/loans" className="hidden h-10 items-center gap-2 rounded-md border border-[#c3cfd9] bg-white px-4 text-[13px] font-semibold text-slate-700 transition-colors hover:border-jade-400 hover:text-jade-700 sm:inline-flex">
            <FileCheck2 size={15} /> Mở hồ sơ vay
          </Link>
          <ExportButton label="Xuất báo cáo" onExport={(format) => exportApi.exportDashboard(format)} />
        </div>
      </header>

      <section className="grid gap-5 xl:grid-cols-[1.55fr_0.8fr]">
        <article className="relative overflow-hidden rounded-panel bg-ink p-6 text-white shadow-panel sm:p-7 motion-safe:animate-[page-enter_260ms_var(--ease-enter)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 rounded border border-white/15 bg-white/[0.06] px-2.5 py-1 text-xs font-medium text-slate-300">
              <CircleDollarSign size={13} /> Quy mô giải ngân tích lũy
            </span>
            <span className="flex items-center gap-2 text-xs text-slate-400">
              <span className="h-2 w-2 rounded-full bg-emerald-400 motion-safe:animate-pulse" /> Dữ liệu hệ thống
            </span>
          </div>
          <div className="mt-9">
            <p className="text-[13px] text-slate-400">Tổng giá trị đã giải ngân</p>
            <p className="mt-2.5 break-words text-4xl font-semibold leading-none tracking-[-0.04em] tabular-nums sm:text-5xl">
              {formatCurrency(stats?.tongGiaiNgan ?? 0)}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="inline-flex items-center gap-2 rounded bg-white/10 px-2.5 py-1 text-[13px] font-medium text-white">
                <CalendarDays size={14} className="text-jade-400" /> Tháng này {formatCurrency(stats?.tienGiaiNganThangNay ?? 0)}
              </span>
              {trend !== null && (
                <span className={`inline-flex items-center gap-1 text-[13px] font-semibold ${trend >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {trend >= 0 ? <ArrowUpRight size={15} /> : <ArrowDownRight size={15} />}
                  {Math.abs(trend).toFixed(1)}% so tháng trước
                </span>
              )}
            </div>
          </div>
          <div className="mt-9 grid grid-cols-2 gap-x-5 gap-y-4 border-t border-white/12 pt-5 sm:grid-cols-4">
            <div><p className="text-xs text-slate-400">Khách hàng</p><p className="mt-1.5 text-lg font-semibold tabular-nums">{(stats?.tongKhachHang ?? 0).toLocaleString('vi-VN')}</p></div>
            <div><p className="text-xs text-slate-400">Hồ sơ vay</p><p className="mt-1.5 text-lg font-semibold tabular-nums">{(stats?.tongHoSoVay ?? 0).toLocaleString('vi-VN')}</p></div>
            <div><p className="text-xs text-slate-400">Hợp đồng</p><p className="mt-1.5 text-lg font-semibold tabular-nums">{(stats?.tongHopDong ?? 0).toLocaleString('vi-VN')}</p></div>
            <div><p className="text-xs text-slate-400">Tỷ lệ quá hạn</p><p className="mt-1.5 text-lg font-semibold tabular-nums text-amber-300">{(stats?.tiLeQuaHan ?? 0).toFixed(2)}%</p></div>
          </div>
        </article>

        <article className="qltd-panel flex flex-col justify-between p-6">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-semibold text-slate-950">Hàng chờ xử lý</p>
              <p className="mt-3 text-5xl font-semibold leading-none tracking-[-0.04em] text-slate-950 tabular-nums">{totalAttention.toLocaleString('vi-VN')}</p>
              <p className="mt-2 text-[13px] text-slate-500">hồ sơ đang ở các bước xử lý</p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-md bg-amber-50 text-amber-600"><Clock3 size={18} /></span>
          </div>
          <div className="mt-6 space-y-1">
            {attentionStages.length ? attentionStages.slice(0, 4).map((stage) => { const config = TRANG_THAI_HO_SO[stage.trangThai as keyof typeof TRANG_THAI_HO_SO]; return <div key={stage.trangThai} className="flex items-center justify-between gap-3 border-t border-[#f0f4f8] py-2.5 text-[13px]"><span className="flex min-w-0 items-center gap-2.5 text-slate-600"><span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: statusColor[stage.trangThai] || '#64748b' }} /><span className="truncate">{config?.label || stage.trangThai}</span></span><strong className="tabular-nums text-slate-950">{stage.soLuong}</strong></div>; }) : <p className="border-t border-[#f0f4f8] py-4 text-[13px] text-slate-500">Chưa có dữ liệu hàng chờ.</p>}
          </div>
          <Link to="/loans" className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-jade-700 transition-colors hover:text-jade-800">Mở hàng đợi hồ sơ <ArrowRight size={15} /></Link>
        </article>
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.35fr_0.85fr_0.85fr]">
        <article className="qltd-panel p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-slate-950">Nhịp giải ngân</h2>
              <p className="mt-1 text-[13px] text-slate-500">Giá trị giải ngân theo tháng</p>
            </div>
            {peakMonth && (
              <div className="rounded-md bg-navy-50 px-3 py-2 text-right">
                <p className="text-xs font-semibold text-navy-500">Đỉnh kỳ</p>
                <p className="mt-0.5 text-[13px] font-semibold text-navy-800">{peakMonth.label}</p>
                <p className="text-xs text-slate-500">{moneyCompact(peakMonth.value)}</p>
              </div>
            )}
          </div>
          {giaiNganTheoThang.length === 0 ? (
            <div className="flex h-52 items-center justify-center text-[13px] text-slate-500">Chưa có dữ liệu giải ngân.</div>
          ) : (
            <div className="relative mt-7">
              <div className="pointer-events-none absolute inset-0 mb-7 flex flex-col justify-between" aria-hidden="true">
                <span className="border-t border-dashed border-slate-100" /><span className="border-t border-dashed border-slate-100" /><span className="border-t border-dashed border-slate-100" />
              </div>
              <div className="relative flex h-52 items-end gap-2 sm:gap-3">
                {giaiNganTheoThang.map((item, index) => {
                  const height = item.value ? Math.max((item.value / maxMonth) * 100, 3) : 0;
                  const isLast = index === giaiNganTheoThang.length - 1;
                  return (
                    <div key={`${item.label}-${index}`} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
                      <div className="relative flex h-full w-full items-end">
                        <div
                          className={`w-full origin-bottom rounded-t-[4px] motion-safe:animate-[chart-rise_var(--motion-data)_var(--ease-enter)_both] ${isLast ? 'bg-jade-600' : 'bg-navy-500'}`}
                          style={{ height: `${height}%`, animationDelay: `${index * 40}ms` }}
                          title={`${item.label}: ${formatCurrency(item.value)}`}
                          aria-label={`${item.label}: ${formatCurrency(item.value)}`}
                        />
                      </div>
                      <span className={`max-w-full truncate text-[10px] sm:text-[11px] ${isLast ? 'font-semibold text-jade-700' : 'text-slate-400'}`}>{item.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </article>

        {/* Risk Heatmap */}
        <article className="qltd-panel overflow-hidden border border-navy-100 bg-navy-50/30">
          <div className="flex items-start justify-between gap-4 border-b border-navy-100 bg-slate-50/60 px-6 py-4">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-slate-950 flex items-center gap-2">
                <ShieldAlert size={18} className="text-navy-600" /> Bản đồ rủi ro tín dụng
              </h2>
              <p className="mt-1 text-[13px] text-slate-500">Chi nhánh × Trạng thái hồ sơ vay</p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-[500px] w-full text-[13px]">
              <thead>
                <tr className="border-y border-navy-100 bg-navy-50/50 text-xs font-semibold text-navy-700">
                  <th className="px-4 py-3 text-left">Chi nhánh</th>
                  <th className="px-4 py-3 text-left">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Số lượng</th>
                  <th className="px-4 py-3 text-right">Tổng nợ</th>
                  <th className="px-4 py-3 text-center">Rủi ro</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-100">
                {riskHeatmap.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-4 text-center text-slate-500">
                      Chưa có dữ liệu rủi ro
                    </td>
                  </tr>
                ) : (
                  riskHeatmap.map((item, idx) => {
                    const riskColors: Record<RiskLevel, string> = {
                      Low: 'bg-emerald-100 text-emerald-700',
                      Medium: 'bg-amber-100 text-amber-700',
                      High: 'bg-amber-200 text-amber-800',
                      Critical: 'bg-rose-100 text-rose-700',
                    };
                    const riskLabels: Record<RiskLevel, string> = {
                      Low: 'Thấp', Medium: 'Trung bình', High: 'Cao', Critical: 'Rất cao',
                    };
                    return (
                      <tr key={`${item.chiNhanh}-${item.trangThai}-${idx}`} className="group transition-colors hover:bg-slate-50/50">
                        <td className="px-4 py-3 font-medium text-slate-900">{item.chiNhanh}</td>
                        <td className="px-4 py-3 text-slate-600">{item.trangThai}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-slate-950">{item.soLuong}</td>
                        <td className="px-4 py-3 text-right font-mono text-slate-950">{item.tongNo.toLocaleString('vi-VN')}</td>
                        <td className="px-4 py-3 text-center">
                          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${riskColors[item.level]}`}>
                            {riskLabels[item.level]}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </article>

        <article className="qltd-panel p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-slate-950">Phân bổ hồ sơ</h2>
              <p className="mt-1 text-[13px] text-slate-500">Theo trạng thái xử lý hiện tại</p>
            </div>
            <span className="text-xs font-medium text-slate-400">{stageTotal.toLocaleString('vi-VN')} hồ sơ</span>
          </div>
          {hoSoByStatus.length === 0 ? (
            <div className="flex h-48 items-center justify-center text-[13px] text-slate-500">Chưa có dữ liệu hồ sơ.</div>
          ) : (
            <div className="mt-6 space-y-4">
              {hoSoByStatus.slice(0, 6).map((stage) => {
                const config = TRANG_THAI_HO_SO[stage.trangThai as keyof typeof TRANG_THAI_HO_SO];
                const width = stageTotal ? (stage.soLuong / stageTotal) * 100 : 0;
                const color = statusColor[stage.trangThai] || '#64748b';
                return (
                  <div key={stage.trangThai}>
                    <div className="mb-1.5 flex items-center justify-between gap-4 text-[13px]">
                      <span className="flex min-w-0 items-center gap-2 text-slate-600"><span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} /><span className="truncate">{config?.label || stage.trangThai}</span></span>
                      <span className="shrink-0 font-semibold tabular-nums text-slate-950">{stage.soLuong}<span className="ml-2 text-xs font-normal text-slate-400">{width.toFixed(0)}%</span></span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full origin-left rounded-full motion-safe:animate-[progress-in_520ms_var(--ease-enter)_both]" style={{ width: `${width}%`, backgroundColor: color }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <Link to="/loans" className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-jade-700 transition-colors hover:text-jade-800">Xem toàn bộ hồ sơ <ArrowRight size={15} /></Link>
        </article>
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.35fr_0.85fr]">
        <article className="qltd-panel overflow-hidden">
          <div className="flex items-start justify-between gap-4 p-6">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-slate-950">Khách hàng dư nợ lớn</h2>
              <p className="mt-1 text-[13px] text-slate-500">Top khách hàng theo tổng giá trị vay</p>
            </div>
          </div>
          {topKhachHang.length === 0 ? (
            <div className="px-6 pb-7 text-[13px] text-slate-500">Chưa có dữ liệu khách hàng.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-[620px] w-full text-[13px]">
                <thead><tr className="border-y border-[#eef2f7] bg-slate-50/80 text-xs font-semibold text-slate-600"><th className="px-6 py-3 text-left">#</th><th className="px-4 py-3 text-left">Khách hàng</th><th className="px-4 py-3 text-right">Hợp đồng</th><th className="px-6 py-3 text-right">Tổng giá trị vay</th></tr></thead>
                <tbody className="divide-y divide-[#f0f4f8]">
                  {topKhachHang.slice(0, 6).map((customer, index) => (
                    <tr key={customer.maKhachHang} className="group transition-colors hover:bg-navy-50/50">
                      <td className="px-6 py-3.5 font-mono text-xs text-slate-400">{String(index + 1).padStart(2, '0')}</td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 items-center justify-center rounded-md bg-slate-100 text-xs font-semibold text-slate-600 transition-colors group-hover:bg-navy-50 group-hover:text-navy-700">{customer.tenKh.slice(0, 1).toUpperCase()}</span>
                          <div>
                            <p className="font-semibold text-slate-900">{customer.tenKh}</p>
                            <p className="mt-0.5 text-xs text-slate-500">{customer.soGiayTo}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-slate-600">{customer.soHopDong}</td>
                      <td className="px-6 py-3.5 text-right font-semibold tabular-nums text-slate-950">{formatCurrency(customer.tongVay)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>

        <article className="rounded-lg border border-amber-200 bg-amber-50/40 p-6">
          <h2 className="text-lg font-semibold tracking-tight text-slate-950">Theo dõi danh mục</h2>
          <p className="mt-1 text-[13px] text-slate-500">Tỷ lệ quá hạn hiện tại</p>
          <div className="mt-7 flex items-end gap-2.5">
            <span className="text-5xl font-semibold leading-none tracking-[-0.05em] text-slate-950 tabular-nums">{(stats?.tiLeQuaHan ?? 0).toFixed(2)}</span>
            <span className="mb-1 text-lg font-medium text-slate-500">%</span>
            <span className="mb-1 ml-auto inline-flex items-center gap-1.5 rounded border border-amber-200 bg-white px-2.5 py-1 text-xs font-semibold text-amber-700"><AlertCircle size={12} /> Cần theo dõi</span>
          </div>
          <div className="mt-6 border-t border-amber-200/70 pt-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-amber-100 text-amber-700"><CheckCircle2 size={15} /></span>
              <div>
                <p className="text-[13px] font-semibold text-slate-900">Giải ngân tháng này</p>
                <p className="mt-0.5 text-[13px] text-slate-500">{formatCurrency(stats?.tienGiaiNganThangNay ?? 0)}</p>
              </div>
            </div>
            <p className="mt-4 text-xs leading-5 text-slate-500">Chỉ số tổng hợp từ dữ liệu hiện có. Vui lòng mở báo cáo để xem chi tiết danh mục.</p>
          </div>
          <Link to="/dashboard" className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-amber-800 transition-colors hover:text-amber-700">Mở báo cáo danh mục <ArrowRight size={15} /></Link>
        </article>
      </section>
    </div>
  );
};

export default Dashboard;
