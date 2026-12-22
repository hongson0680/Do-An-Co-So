import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle, ArrowDownRight, ArrowRight, ArrowUpRight, CalendarDays,
  CheckCircle2, CircleDollarSign, Clock3, FileCheck2, RefreshCw, ShieldAlert,
  Activity, AlertTriangle, Gauge,
} from 'lucide-react';
import { dashboardApi, HoSoTheoTrangThai, TopKhachHang, DashboardStats, ChartData, RiskHeatmapItem, RiskLevel, CreditPolicyLabResult } from '../../../api/dashboard.api';
import { exportApi } from '../../../api/export.api';
import { formatCurrency } from '../../../utils/formatters';
import ExportButton from '../../../components/common/ExportButton';
import { TRANG_THAI_HO_SO } from '../../../utils/constants';
import { PERM } from '../../../utils/permissions';
import { usePermission } from '../../../hooks/usePermission';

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
  const { can } = usePermission();
  const canPortfolioStress = can(PERM.VIEW_PORTFOLIO_STRESS);
  const canPolicyLab = can(PERM.VIEW_CREDIT_POLICY_LAB);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [hoSoByStatus, setHoSoByStatus] = useState<HoSoTheoTrangThai[]>([]);
  const [giaiNganTheoThang, setGiaiNganTheoThang] = useState<ChartData[]>([]);
  const [topKhachHang, setTopKhachHang] = useState<TopKhachHang[]>([]);
  const [riskHeatmap, setRiskHeatmap] = useState<RiskHeatmapItem[]>([]);
  const [stressScenario, setStressScenario] = useState<'THU_NHAP_GIAM' | 'TSDB_GIAM' | 'LAI_SUAT_TANG'>('THU_NHAP_GIAM');
  const [stressPercent, setStressPercent] = useState(20);
  const [stressLoading, setStressLoading] = useState(false);
  const [stressError, setStressError] = useState('');
  const [stressResult, setStressResult] = useState<import('../../../api/dashboard.api').PortfolioStressResult | null>(null);
  const [stressBrief, setStressBrief] = useState<import('../../../api/dashboard.api').PortfolioStressRiskBriefResult | null>(null);
  const [stressBriefLoading, setStressBriefLoading] = useState(false);
  const [stressBriefError, setStressBriefError] = useState('');
  const [policyValues, setPolicyValues] = useState({ dtiCanhBao: 45, dtiTuChoi: 65, ltvCanhBao: 80, ltvToiDa: 90, hanMucL1: 700_000_000 });
  const [policyLoading, setPolicyLoading] = useState(false);
  const [policyError, setPolicyError] = useState('');
  const [policyResult, setPolicyResult] = useState<CreditPolicyLabResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const [statsRes, statusRes, monthRes, topRes] = await Promise.all([
        dashboardApi.getStats(), dashboardApi.getHoSoByStatus(),
        dashboardApi.getGiaiNganTheoThang(), dashboardApi.getTopKhachHang(10),
      ]);
      setStats(statsRes.data);
      setHoSoByStatus(statusRes.data);
      setGiaiNganTheoThang(monthRes.data);
      setTopKhachHang(topRes.data);
      if (canPortfolioStress) {
        const heatmapRes = await dashboardApi.getRiskHeatmap();
        setRiskHeatmap(heatmapRes.data);
      } else {
        setRiskHeatmap([]);
      }
    } catch (loadError) {
      console.error('Failed to load dashboard:', loadError);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [canPortfolioStress]);

  useEffect(() => { void loadAll(); }, [loadAll]);

  const runStressTest = async () => {
    setStressLoading(true);
    setStressError('');
    try {
      const response = await dashboardApi.runPortfolioStressTest({ kichBan: stressScenario, mucDoPhanTram: stressPercent });
      setStressResult(response.data);
      setStressBrief(null);
      setStressBriefError('');
    } catch (err: unknown) {
      const responseError = err as { response?: { data?: { message?: string } }; message?: string };
      setStressError(responseError.response?.data?.message || responseError.message || 'Không thể chạy stress test.');
      setStressResult(null);
    } finally {
      setStressLoading(false);
    }
  };

  const generateStressBrief = async () => {
    if (!stressResult) return;
    setStressBriefLoading(true);
    setStressBriefError('');
    try {
      const response = await dashboardApi.generatePortfolioStressBrief({ kichBan: stressScenario, mucDoPhanTram: stressPercent });
      setStressBrief(response.data);
    } catch (err: unknown) {
      const responseError = err as { response?: { data?: { message?: string } }; message?: string };
      setStressBriefError(responseError.response?.data?.message || responseError.message || 'Không thể tạo Risk Brief.');
      setStressBrief(null);
    } finally {
      setStressBriefLoading(false);
    }
  };

  const runPolicyLab = async () => {
    setPolicyLoading(true);
    setPolicyError('');
    try {
      const response = await dashboardApi.runCreditPolicyLab({
        dtiCanhBao: policyValues.dtiCanhBao / 100,
        dtiTuChoi: policyValues.dtiTuChoi / 100,
        ltvCanhBao: policyValues.ltvCanhBao / 100,
        ltvToiDa: policyValues.ltvToiDa / 100,
        hanMucL1: policyValues.hanMucL1,
      });
      setPolicyResult(response.data);
    } catch (err: unknown) {
      const responseError = err as { response?: { data?: { message?: string } }; message?: string };
      setPolicyError(responseError.response?.data?.message || responseError.message || 'Không thể chạy mô phỏng chính sách.');
      setPolicyResult(null);
    } finally {
      setPolicyLoading(false);
    }
  };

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
      <header className="flex flex-col justify-between gap-5 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.03em] text-[#123B5D] sm:text-[30px]">Tổng quan danh mục</h1>
          <p className="mt-1.5 text-sm text-slate-600">Bức tranh tín dụng · Cập nhật {new Date().toLocaleDateString('vi-VN')}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/loans" className="hidden h-10 items-center gap-2 rounded-control border border-slate-300 bg-white px-4 text-[13px] font-semibold text-[#123B5D] transition-colors hover:border-[#0F766E] hover:text-[#0F766E] sm:inline-flex">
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
        {canPortfolioStress && (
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
        )}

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

      {canPortfolioStress && <section className="qltd-panel overflow-hidden border border-navy-100 bg-navy-50/20">
        <div className="flex flex-col gap-4 border-b border-navy-100 bg-white/70 px-6 py-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-[#0F766E]"><Activity size={15} /> Sức chịu đựng danh mục</p>
            <h2 className="mt-1.5 text-lg font-semibold tracking-tight text-[#123B5D]">Portfolio Stress Testing</h2>
            <p className="mt-1 max-w-2xl text-[13px] leading-5 text-slate-500">Mô phỏng độ nhạy trên các hợp đồng đang có dữ liệu đầy đủ. Không thay đổi hồ sơ, hợp đồng, thanh toán hay nhật ký.</p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-xs font-semibold text-slate-600">Kịch bản<select value={stressScenario} onChange={(event) => { setStressScenario(event.target.value as typeof stressScenario); setStressResult(null); }} className="mt-1 block h-10 min-w-[210px] rounded-control border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 focus:border-jade-500 focus:outline-none focus:ring-2 focus:ring-jade-200"><option value="THU_NHAP_GIAM">Thu nhập giảm</option><option value="TSDB_GIAM">Giá trị TSBĐ giảm</option><option value="LAI_SUAT_TANG">Lãi suất tăng</option></select></label>
            <label className="text-xs font-semibold text-slate-600">Mức độ (%)<input type="number" min="1" max="80" value={stressPercent} onChange={(event) => { setStressPercent(Number(event.target.value)); setStressResult(null); }} className="mt-1 block h-10 w-24 rounded-control border border-slate-300 bg-white px-3 text-sm font-semibold tabular-nums text-slate-800 focus:border-jade-500 focus:outline-none focus:ring-2 focus:ring-jade-200" /></label>
            <button type="button" onClick={() => void runStressTest()} disabled={stressLoading} className="inline-flex h-10 items-center gap-2 rounded-control bg-[#0F766E] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#0B625D] disabled:cursor-not-allowed disabled:bg-slate-300"><Gauge size={15} />{stressLoading ? 'Đang phân tích...' : 'Chạy mô phỏng'}</button>
          </div>
        </div>
        {stressError && <div role="alert" className="mx-6 mt-4 rounded-control border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{stressError}</div>}
        {stressResult && <div className="p-6 motion-safe:animate-[page-enter_220ms_var(--ease-enter)]">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <div className="rounded-control border border-slate-200 bg-white p-3"><p className="text-xs text-slate-500">Hồ sơ phân tích</p><p className="mt-1 text-xl font-semibold tabular-nums text-slate-950">{stressResult.tongHoSoPhanTich}</p><p className="mt-1 text-[11px] text-slate-400">Đủ dữ liệu: {stressResult.soHoSoDuDuLieu}</p></div>
            <div className="rounded-control border border-amber-200 bg-amber-50 p-3"><p className="text-xs text-amber-700">Bị ảnh hưởng</p><p className="mt-1 text-xl font-semibold tabular-nums text-amber-900">{stressResult.soHoSoBiAnhHuong}</p><p className="mt-1 text-[11px] text-amber-700">{stressResult.mucDoPhanTram}% · {stressResult.tenKichBan}</p></div>
            <div className="rounded-control border border-red-200 bg-red-50 p-3"><p className="text-xs text-red-700">Dư nợ ảnh hưởng</p><p className="mt-1 text-xl font-semibold tabular-nums text-red-900">{moneyCompact(stressResult.tongDuNoBiAnhHuong)}</p><p className="mt-1 text-[11px] text-red-700">Tổng: {moneyCompact(stressResult.tongDuNoPhanTich)}</p></div>
            <div className="rounded-control border border-slate-200 bg-white p-3"><p className="text-xs text-slate-500">DTI bình quân</p><p className="mt-1 text-xl font-semibold tabular-nums text-slate-950">{stressResult.dtiTrungBinhSau == null ? '—' : `${(stressResult.dtiTrungBinhSau * 100).toFixed(1)}%`}</p><p className="mt-1 text-[11px] text-slate-400">Trước: {stressResult.dtiTrungBinhTruoc == null ? '—' : `${(stressResult.dtiTrungBinhTruoc * 100).toFixed(1)}%`}</p></div>
            <div className="rounded-control border border-slate-200 bg-white p-3"><p className="text-xs text-slate-500">LTV bình quân</p><p className="mt-1 text-xl font-semibold tabular-nums text-slate-950">{stressResult.ltvTrungBinhSau == null ? '—' : `${(stressResult.ltvTrungBinhSau * 100).toFixed(1)}%`}</p><p className="mt-1 text-[11px] text-slate-400">Trước: {stressResult.ltvTrungBinhTruoc == null ? '—' : `${(stressResult.ltvTrungBinhTruoc * 100).toFixed(1)}%`}</p></div>
          </div>
          <div className="mt-5 grid gap-5 xl:grid-cols-[1.3fr_0.7fr]">
            <div className="overflow-hidden rounded-panel border border-slate-200 bg-white"><div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3"><div><h3 className="text-sm font-semibold text-slate-950">Hồ sơ cần rà soát</h3><p className="mt-0.5 text-xs text-slate-500">Tối đa 50 hồ sơ có dư nợ lớn nhất trong nhóm bị ảnh hưởng.</p></div><AlertTriangle size={17} className="text-amber-600" /></div><div className="overflow-x-auto"><table className="min-w-[680px] w-full text-xs"><thead><tr className="border-b border-slate-100 bg-slate-50 text-left text-slate-500"><th className="px-4 py-2.5 font-medium">Hồ sơ</th><th className="px-4 py-2.5 font-medium">Chi nhánh</th><th className="px-4 py-2.5 font-medium">Chỉ số</th><th className="px-4 py-2.5 text-right font-medium">Trước → Sau</th><th className="px-4 py-2.5 font-medium">Lý do</th></tr></thead><tbody className="divide-y divide-slate-100">{stressResult.hoSoBiAnhHuong.length === 0 ? <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">Không có hồ sơ vượt ngưỡng trong kịch bản này.</td></tr> : stressResult.hoSoBiAnhHuong.map((loan) => <tr key={loan.maHoSo} className="hover:bg-slate-50"><td className="px-4 py-3"><p className="font-mono font-semibold text-jade-700">{loan.maHoSoHienThi}</p><p className="mt-0.5 text-slate-600">{loan.tenKhachHang}</p></td><td className="px-4 py-3 text-slate-600">{loan.chiNhanh}</td><td className="px-4 py-3 font-semibold text-slate-800">{loan.chiSo}</td><td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">{(loan.giaTriTruoc * 100).toFixed(1)}% → <strong className="text-red-700">{(loan.giaTriSau * 100).toFixed(1)}%</strong></td><td className="max-w-[240px] px-4 py-3 leading-5 text-slate-500">{loan.lyDo}</td></tr>)}</tbody></table></div></div>
            <div className="rounded-panel border border-slate-200 bg-white p-4"><h3 className="text-sm font-semibold text-slate-950">Ảnh hưởng theo chi nhánh</h3><p className="mt-1 text-xs text-slate-500">Xếp theo dư nợ bị ảnh hưởng</p><div className="mt-4 space-y-3">{stressResult.theoChiNhanh.length === 0 ? <p className="text-sm text-slate-500">Chưa có chi nhánh bị ảnh hưởng.</p> : stressResult.theoChiNhanh.map((branch) => <div key={branch.chiNhanh}><div className="flex items-center justify-between gap-3 text-xs"><span className="truncate font-medium text-slate-700">{branch.chiNhanh}</span><span className="shrink-0 font-semibold tabular-nums text-slate-950">{moneyCompact(branch.duNoBiAnhHuong)}</span></div><div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-amber-500" style={{ width: `${Math.max((branch.duNoBiAnhHuong / Math.max(stressResult.tongDuNoBiAnhHuong, 1)) * 100, 3)}%` }} /></div><p className="mt-1 text-[11px] text-slate-400">{branch.soHoSoBiAnhHuong} hồ sơ</p></div>)}</div></div>
          </div>
          <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-slate-500"><ShieldAlert size={15} className="mt-0.5 shrink-0 text-navy-600" />Đây là phân tích độ nhạy dựa trên dữ liệu hệ thống, không phải dự báo xác suất vỡ nợ. Hồ sơ thiếu dữ liệu cần thiết được loại khỏi phép tính, không thay bằng số giả.</p>
          <div className="mt-5 border-t border-slate-200 pt-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div><h3 className="text-sm font-semibold text-slate-950">Gemini Portfolio Risk Brief</h3><p className="mt-1 text-xs text-slate-500">Tạo bản tóm tắt quản trị từ kết quả mô phỏng hiện tại. Chỉ đọc, không thay đổi dữ liệu.</p></div>
              <button type="button" onClick={() => void generateStressBrief()} disabled={stressBriefLoading} className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-control bg-[#123B5D] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#0B253A] disabled:cursor-wait disabled:opacity-60"><Activity size={15} />{stressBriefLoading ? 'Đang tạo Risk Brief...' : 'Tạo Risk Brief'}</button>
            </div>
            {stressBriefError && <div role="alert" className="mt-3 rounded-control border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{stressBriefError}</div>}
            {stressBrief && <div className="mt-4 rounded-panel border border-slate-200 bg-white p-4 motion-safe:animate-[page-enter_220ms_var(--ease-enter)]">
              <div className="flex flex-wrap items-center justify-between gap-2"><span className={`rounded-full border px-2 py-1 text-[10px] font-semibold ${stressBrief.aiEnabled ? 'border-jade-200 bg-jade-50 text-jade-800' : 'border-amber-200 bg-amber-50 text-amber-800'}`}>{stressBrief.aiEnabled ? 'Gemini + Rule Engine' : 'Rule Engine fallback'}</span><span className="text-[11px] text-slate-500">{stressBrief.metadata.processingTimeMs ?? 0} ms · Read-only</span></div>
              <p className="mt-3 text-sm leading-6 text-slate-800">{stressBrief.tomTat}</p>
              {stressBrief.metadata.fallbackReason && <p className="mt-2 text-xs text-amber-700">{stressBrief.metadata.fallbackReason}</p>}
              <div className="mt-4 grid gap-4 lg:grid-cols-3"><div><h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Ưu tiên rà soát</h4><ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-5 text-slate-700">{stressBrief.uuTienRasoat.map((item) => <li key={item}>{item}</li>)}</ul></div><div><h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Chi nhánh cần chú ý</h4><ul className="mt-2 space-y-2 text-xs leading-5 text-slate-700">{stressBrief.chiNhanhCanChuY.map((item) => <li key={item.chiNhanh} className="rounded-control bg-slate-50 p-2"><strong>{item.chiNhanh}</strong><span className="block text-slate-500">{item.nhanDinh}</span></li>)}</ul></div><div><h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Câu hỏi quản trị</h4><ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-5 text-slate-700">{stressBrief.cauHoiQuanTri.map((item) => <li key={item}>{item}</li>)}</ul></div></div>
              <p className="mt-4 border-t border-slate-100 pt-3 text-[11px] text-slate-500">Gemini chỉ diễn giải kết quả stress test do backend tính; kết quả cần cán bộ tín dụng rà soát.</p>
            </div>}
          </div>
        </div>}
      </section>}

      {canPolicyLab && <section className="qltd-panel overflow-hidden border border-jade-200 bg-jade-50/20">
        <div className="flex flex-col gap-4 border-b border-jade-100 bg-white/80 px-6 py-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-jade-700"><Gauge size={14} /> Credit Policy Lab</p>
            <h2 className="mt-1.5 text-lg font-semibold tracking-tight text-slate-950">Phòng thí nghiệm chính sách tín dụng</h2>
            <p className="mt-1 max-w-2xl text-[13px] leading-5 text-slate-500">Mô phỏng tác động của ngưỡng DTI, LTV và hạn mức L1 lên danh mục hiện tại. Chính sách thật không bị thay đổi.</p>
          </div>
          <button type="button" onClick={() => void runPolicyLab()} disabled={policyLoading} className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-control bg-jade-700 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-jade-800 disabled:cursor-not-allowed disabled:bg-slate-300"><Activity size={15} />{policyLoading ? 'Đang mô phỏng...' : 'Chạy mô phỏng chính sách'}</button>
        </div>
        <div className="grid gap-5 p-6 xl:grid-cols-[0.85fr_1.15fr]">
          <div className="rounded-panel border border-slate-200 bg-white p-4"><div className="flex items-start justify-between gap-3"><div><h3 className="text-sm font-semibold text-slate-950">Chính sách mô phỏng</h3><p className="mt-1 text-xs leading-5 text-slate-500">Thay đổi tạm thời để xem tác động, không lưu vào hệ thống.</p></div><ShieldAlert size={17} className="text-jade-700" /></div><div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-1"><label className="text-xs font-semibold text-slate-600">DTI cảnh báo (%)<input type="number" min="1" max="99" value={policyValues.dtiCanhBao} onChange={(event) => { setPolicyValues({ ...policyValues, dtiCanhBao: Number(event.target.value) }); setPolicyResult(null); }} className="mt-1 block h-10 w-full rounded-control border border-slate-300 px-3 text-sm font-semibold tabular-nums focus:border-jade-500 focus:outline-none focus:ring-2 focus:ring-jade-200" /></label><label className="text-xs font-semibold text-slate-600">DTI từ chối (%)<input type="number" min="1" max="100" value={policyValues.dtiTuChoi} onChange={(event) => { setPolicyValues({ ...policyValues, dtiTuChoi: Number(event.target.value) }); setPolicyResult(null); }} className="mt-1 block h-10 w-full rounded-control border border-slate-300 px-3 text-sm font-semibold tabular-nums focus:border-jade-500 focus:outline-none focus:ring-2 focus:ring-jade-200" /></label><label className="text-xs font-semibold text-slate-600">LTV cảnh báo (%)<input type="number" min="1" max="99" value={policyValues.ltvCanhBao} onChange={(event) => { setPolicyValues({ ...policyValues, ltvCanhBao: Number(event.target.value) }); setPolicyResult(null); }} className="mt-1 block h-10 w-full rounded-control border border-slate-300 px-3 text-sm font-semibold tabular-nums focus:border-jade-500 focus:outline-none focus:ring-2 focus:ring-jade-200" /></label><label className="text-xs font-semibold text-slate-600">LTV tối đa (%)<input type="number" min="1" max="100" value={policyValues.ltvToiDa} onChange={(event) => { setPolicyValues({ ...policyValues, ltvToiDa: Number(event.target.value) }); setPolicyResult(null); }} className="mt-1 block h-10 w-full rounded-control border border-slate-300 px-3 text-sm font-semibold tabular-nums focus:border-jade-500 focus:outline-none focus:ring-2 focus:ring-jade-200" /></label><label className="text-xs font-semibold text-slate-600 sm:col-span-2 xl:col-span-1">Hạn mức APPROVER_L1 (đ)<input type="number" min="1" value={policyValues.hanMucL1} onChange={(event) => { setPolicyValues({ ...policyValues, hanMucL1: Number(event.target.value) }); setPolicyResult(null); }} className="mt-1 block h-10 w-full rounded-control border border-slate-300 px-3 text-sm font-semibold tabular-nums focus:border-jade-500 focus:outline-none focus:ring-2 focus:ring-jade-200" /></label></div></div>
          <div>{policyError && <div role="alert" className="mb-4 rounded-control border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{policyError}</div>}{policyResult ? <div className="space-y-4 motion-safe:animate-[page-enter_220ms_var(--ease-enter)]"><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><div className="rounded-control border border-slate-200 bg-white p-3"><p className="text-xs text-slate-500">Hồ sơ phân tích</p><p className="mt-1 text-xl font-semibold tabular-nums">{policyResult.tongHoSoPhanTich}</p><p className="mt-1 text-[11px] text-slate-400">Đủ dữ liệu: {policyResult.soHoSoDuDuLieu}</p></div><div className="rounded-control border border-jade-200 bg-jade-50 p-3"><p className="text-xs text-jade-700">Cải thiện</p><p className="mt-1 text-xl font-semibold tabular-nums text-jade-900">{policyResult.soHoSoCaiThien}</p><p className="mt-1 text-[11px] text-jade-700">Hồ sơ có thể được xem xét lại</p></div><div className="rounded-control border border-amber-200 bg-amber-50 p-3"><p className="text-xs text-amber-700">Xấu đi</p><p className="mt-1 text-xl font-semibold tabular-nums text-amber-900">{policyResult.soHoSoXauDi}</p><p className="mt-1 text-[11px] text-amber-700">Cần kiểm tra tác động</p></div><div className="rounded-control border border-navy-200 bg-navy-50 p-3"><p className="text-xs text-navy-700">Dư nợ thay đổi</p><p className="mt-1 text-xl font-semibold tabular-nums text-navy-900">{moneyCompact(policyResult.tongDuNoThayDoi)}</p><p className="mt-1 text-[11px] text-navy-700">{policyResult.soHoSoThayDoi} hồ sơ thay đổi</p></div></div><div className="overflow-hidden rounded-panel border border-slate-200 bg-white"><div className="border-b border-slate-100 px-4 py-3"><h3 className="text-sm font-semibold text-slate-950">Các hồ sơ thay đổi kết quả</h3><p className="mt-1 text-xs text-slate-500">So sánh chính sách hiện tại với chính sách mô phỏng.</p></div><div className="max-h-[340px] overflow-auto"><table className="min-w-[680px] w-full text-xs"><thead className="sticky top-0 bg-slate-50"><tr className="border-b border-slate-100 text-left text-slate-500"><th className="px-4 py-2.5 font-medium">Hồ sơ</th><th className="px-4 py-2.5 font-medium">Hiện tại</th><th className="px-4 py-2.5 font-medium">Mô phỏng</th><th className="px-4 py-2.5 font-medium">Giải thích</th></tr></thead><tbody className="divide-y divide-slate-100">{policyResult.hoSoThayDoi.length === 0 ? <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">Không có hồ sơ thay đổi kết quả.</td></tr> : policyResult.hoSoThayDoi.map((loan) => <tr key={loan.maHoSo} className="align-top hover:bg-slate-50"><td className="px-4 py-3"><p className="font-mono font-semibold text-jade-700">{loan.maHoSoHienThi}</p><p className="mt-0.5 text-slate-600">{loan.tenKhachHang}</p><p className="mt-0.5 text-[11px] text-slate-400">{formatCurrency(loan.soTienDeNghi)}</p></td><td className="px-4 py-3 font-semibold text-slate-700">{loan.ketQuaHienTai}</td><td className={`px-4 py-3 font-semibold ${loan.ketQuaMoPhong === 'DUYET' ? 'text-jade-700' : loan.ketQuaMoPhong === 'TU_CHOI' ? 'text-red-700' : 'text-amber-700'}`}>{loan.ketQuaMoPhong}</td><td className="max-w-[260px] px-4 py-3 leading-5 text-slate-500">{loan.lyDoThayDoi}<br/><span className="text-[11px] text-slate-400">{loan.chiTiet}</span></td></tr>)}</tbody></table></div></div></div> : <div className="flex min-h-[280px] items-center justify-center rounded-panel border border-dashed border-slate-300 bg-slate-50 p-6 text-center"><div><Gauge className="mx-auto text-jade-600" size={28}/><p className="mt-3 text-sm font-semibold text-slate-800">Chưa chạy mô phỏng chính sách</p><p className="mt-1 max-w-sm text-xs leading-5 text-slate-500">Điều chỉnh các ngưỡng bên trái rồi chạy mô phỏng để xem hồ sơ nào thay đổi kết quả.</p></div></div>}</div>
        </div>
        <p className="border-t border-jade-100 px-6 py-4 text-xs leading-5 text-slate-500"><ShieldAlert size={14} className="mr-1 inline text-jade-700" />Kết quả chỉ là phân tích what-if trên dữ liệu hiện tại. Không cập nhật chính sách thật, không thay đổi quyết định hoặc trạng thái hồ sơ.</p>
      </section>}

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
