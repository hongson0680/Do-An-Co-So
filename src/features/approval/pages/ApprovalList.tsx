import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Activity,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock3,
  Eye,
  FileSearch,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { hoSoVayApi, HoSoVay } from '../../../api/hosovay.api';
import { aiGovernanceApi, AiGovernanceSnapshot } from '../../../api/ai-governance.api';
import { thamDinhApi, ThamDinhTinDung } from '../../../api/thamdinh.api';
import { pheDuyetApi, ApprovalAdvisor, ApprovalScenarioRequest, ApprovalScenarioSnapshot } from '../../../api/pheduyet.api';
import ApprovalAdvisorPanel from '../components/ApprovalAdvisorPanel';
import CreditScenarioSimulator from '../components/CreditScenarioSimulator';
import CreditCopilotPanel from '../components/CreditCopilotPanel';
import DecisionEvidencePack from '../components/DecisionEvidencePack';
import Button from '../../../components/common/Button';
import Input from '../../../components/common/Input';
import Modal from '../../../components/common/Modal';
import StatusBadge from '../../../components/common/StatusBadge';
import Loading from '../../../components/common/Loading';
import PageHeader from '../../../components/common/PageHeader';
import StatTile from '../../../components/common/StatTile';
import { formatCurrency, formatDate } from '../../../utils/formatters';
import { PERM } from '../../../utils/permissions';
import { usePermission } from '../../../hooks/usePermission';

const decisions = [
  { value: 'DA_PHE_DUYET', label: 'Đồng ý duyệt', description: 'Cho phép hồ sơ chuyển sang bước hợp đồng.', icon: CheckCircle2 },
  { value: 'TU_CHOI', label: 'Từ chối', description: 'Đóng hồ sơ với một lý do rõ ràng.', icon: X },
  { value: 'YEU_CAU_BO_SUNG', label: 'Yêu cầu bổ sung', description: 'Trả hồ sơ về để hoàn thiện thông tin.', icon: FileSearch },
] as const;

type Decision = (typeof decisions)[number]['value'];

const getAgeInDays = (date: string) => Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 86_400_000));

const getPriority = (date: string) => {
  const age = getAgeInDays(date);
  if (age > 7) return { label: 'Cần xử lý sớm', tone: 'text-red-700 bg-red-50 border-red-200', bar: 'bg-red-500', width: 'w-full' };
  if (age > 3) return { label: 'Đang chờ', tone: 'text-amber-800 bg-amber-50 border-amber-200', bar: 'bg-amber-500', width: 'w-2/3' };
  return { label: 'Trong SLA', tone: 'text-jade-700 bg-jade-50 border-jade-200', bar: 'bg-jade-500', width: 'w-1/3' };
};

const ApprovalList = () => {
  const { can } = usePermission();
  const [loans, setLoans] = useState<HoSoVay[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [selectedLoan, setSelectedLoan] = useState<HoSoVay | null>(null);
  const [appraisal, setAppraisal] = useState<ThamDinhTinDung | null>(null);
  const [appraisalLoading, setAppraisalLoading] = useState(false);
  const [advisor, setAdvisor] = useState<ApprovalAdvisor | null>(null);
  const [advisorLoading, setAdvisorLoading] = useState(false);
  const [copilot, setCopilot] = useState<import('../../../api/pheduyet.api').CreditCopilotResult | null>(null);
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [copilotError, setCopilotError] = useState('');
  const [governance, setGovernance] = useState<AiGovernanceSnapshot | null>(null);
  const [scenarioOpen, setScenarioOpen] = useState(false);
  const [scenarioSnapshot, setScenarioSnapshot] = useState<ApprovalScenarioSnapshot | null>(null);
  const [scenarioLoading, setScenarioLoading] = useState(false);
  const [scenarioRunning, setScenarioRunning] = useState(false);
  const [scenarioError, setScenarioError] = useState('');
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    quyetDinh: 'DA_PHE_DUYET' as Decision,
    soTienDuocDuyet: 0,
    laiSuatDuocDuyet: 0,
    dieuKienPheDuyet: '',
    lyDoTuChoi: '',
  });

  const loadPendingLoans = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const response = await hoSoVayApi.getAll({ pageSize: 100, trangThai: 'CHO_PHE_DUYET' });
      setLoans(response.data.items);
      setSelectedLoan((current) => current && response.data.items.some((loan) => loan.maHoSo === current.maHoSo)
        ? current
        : response.data.items[0] ?? null);
    } catch (err) {
      console.error('Failed to load approval queue:', err);
      setLoadError('Không thể tải hàng chờ phê duyệt. Kiểm tra kết nối và thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const refreshGovernance = async () => {
    try {
      const response = await aiGovernanceApi.getSnapshot();
      setGovernance(response.data);
    } catch {
      setGovernance(null);
    }
  };

  useEffect(() => {
    void loadPendingLoans();
    void refreshGovernance();
  }, []);

  const loadAppraisal = async (loan: HoSoVay, openModal = false) => {
    setSelectedLoan(loan);
    setAppraisal(null);
    setAppraisalLoading(true);
    setAdvisor(null);
    setAdvisorLoading(true);
    setCopilot(null);
    setCopilotError('');
    if (openModal) setModalOpen(true);
    // Thẩm định và trợ lý quyết định tải song song. Lỗi ở trợ lý không
    // chặn việc xem kết quả thẩm định.
    const [appraisalResult, advisorResult] = await Promise.allSettled([
      thamDinhApi.getByHoSo(loan.maHoSo),
      pheDuyetApi.getAdvisor(loan.maHoSo),
    ]);

    if (appraisalResult.status === 'fulfilled') setAppraisal(appraisalResult.value.data);
    else console.error('Failed to load appraisal:', appraisalResult.reason);

    if (advisorResult.status === 'fulfilled') setAdvisor(advisorResult.value.data);
    else console.error('Failed to load advisor:', advisorResult.reason);

    setAppraisalLoading(false);
    setAdvisorLoading(false);
  };

  const handleSelectLoan = (loan: HoSoVay) => {
    void loadAppraisal(loan);
  };

  const handleOpenDecision = (loan: HoSoVay) => {
    setError('');
    setFormData({
      quyetDinh: 'DA_PHE_DUYET',
      soTienDuocDuyet: loan.soTienDeNghi,
      laiSuatDuocDuyet: 12,
      dieuKienPheDuyet: '',
      lyDoTuChoi: '',
    });
    void loadAppraisal(loan, true);
  };

  const handleViewDetail = (loan: HoSoVay) => {
    setError('');
    void loadAppraisal(loan);
    setDetailModalOpen(true);
  };

  const handleOpenScenario = async (loan: HoSoVay) => {
    setSelectedLoan(loan);
    setScenarioOpen(true);
    setScenarioLoading(true);
    setScenarioError('');
    try {
      const response = await pheDuyetApi.getScenarioSnapshot(loan.maHoSo);
      setScenarioSnapshot(response.data);
    } catch (err: unknown) {
      const responseError = err as { response?: { data?: { message?: string } }; message?: string };
      setScenarioError(responseError.response?.data?.message || responseError.message || 'Không thể tải dữ liệu mô phỏng.');
      setScenarioSnapshot(null);
    } finally {
      setScenarioLoading(false);
    }
  };

  const handleRunCopilot = async () => {
    if (!selectedLoan) return;
    setCopilotLoading(true);
    setCopilotError('');
    try {
      const response = await pheDuyetApi.getCreditCopilot(selectedLoan.maHoSo);
      setCopilot(response.data);
      void refreshGovernance();
    } catch (err: unknown) {
      const responseError = err as { response?: { data?: { message?: string } }; message?: string };
      setCopilotError(responseError.response?.data?.message || responseError.message || 'Không thể phân tích hồ sơ bằng AI.');
    } finally {
      setCopilotLoading(false);
    }
  };

  const handleRunScenario = async (request: ApprovalScenarioRequest) => {
    if (!selectedLoan) return null;
    setScenarioRunning(true);
    setScenarioError('');
    try {
      const response = await pheDuyetApi.runScenario(selectedLoan.maHoSo, request);
      setScenarioError('');
      return response.data;
    } catch (err: unknown) {
      const responseError = err as { response?: { data?: { message?: string } }; message?: string };
      setScenarioError(responseError.response?.data?.message || responseError.message || 'Không thể chạy mô phỏng.');
      return null;
    } finally {
      setScenarioRunning(false);
    }
  };

  /**
   * Điền sẵn thông số từ trợ lý quyết định vào form quyết định.
   * Không tự ghi quyết định — người phê duyệt vẫn phải bấm "Xác nhận duyệt".
   */
  const handleApplyAdvisor = (suggestion: ApprovalAdvisor) => {
    const loan = selectedLoan;
    if (!loan) return;

    const soTien = suggestion.soTienDeNghiDuyet > 0
      ? Math.min(suggestion.soTienDeNghiDuyet, loan.soTienDeNghi)
      : loan.soTienDeNghi;

    setFormData((prev) => ({
      ...prev,
      quyetDinh: 'DA_PHE_DUYET',
      soTienDuocDuyet: soTien,
      laiSuatDuocDuyet: suggestion.laiSuatDeNghi != null
        ? Number(suggestion.laiSuatDeNghi.toFixed(2))
        : prev.laiSuatDuocDuyet,
      dieuKienPheDuyet: prev.dieuKienPheDuyet,
    }));
    setError('');
    setModalOpen(true);
  };

  const handleApplyScenario = (_suggestion: ApprovalAdvisor, values: ApprovalScenarioRequest) => {
    setFormData((previous) => ({
      ...previous,
      quyetDinh: 'DA_PHE_DUYET',
      soTienDuocDuyet: Math.min(values.soTienDeNghi, selectedLoan?.soTienDeNghi ?? values.soTienDeNghi),
      laiSuatDuocDuyet: values.laiSuatNam,
    }));
    setScenarioOpen(false);
    setModalOpen(true);
    setError('');
  };

  const validateDecision = () => {
    if (formData.quyetDinh === 'DA_PHE_DUYET') {
      if (formData.soTienDuocDuyet <= 0) return 'Số tiền được duyệt phải lớn hơn 0.';
      if (formData.soTienDuocDuyet > (selectedLoan?.soTienDeNghi ?? 0)) return 'Số tiền được duyệt không được vượt số tiền đề nghị.';
      if (formData.laiSuatDuocDuyet <= 0 || formData.laiSuatDuocDuyet > 30) return 'Lãi suất phải lớn hơn 0% và không vượt quá 30%.';
    }
    if (formData.quyetDinh === 'TU_CHOI' && !formData.lyDoTuChoi.trim()) return 'Vui lòng nhập lý do từ chối.';
    if (formData.quyetDinh === 'YEU_CAU_BO_SUNG' && !formData.dieuKienPheDuyet.trim()) return 'Vui lòng nêu rõ thông tin hoặc tài liệu cần bổ sung.';
    return '';
  };

  const handleDecision = async () => {
    if (!selectedLoan) return;
    const validationError = validateDecision();
    if (validationError) {
      setError(validationError);
      return;
    }
    setSaving(true);
    setError('');
    try {
      await pheDuyetApi.create({
        maHoSo: selectedLoan.maHoSo,
        quyetDinh: formData.quyetDinh,
        soTienDuocDuyet: formData.soTienDuocDuyet,
        laiSuatDuocDuyet: formData.laiSuatDuocDuyet / 100,
        dieuKienPheDuyet: formData.dieuKienPheDuyet || undefined,
        lyDoTuChoi: formData.lyDoTuChoi || undefined,
      });
      setModalOpen(false);
      await loadPendingLoans();
    } catch (err: unknown) {
      const responseError = err as { response?: { data?: { message?: string } }; message?: string };
      setError(responseError.response?.data?.message || responseError.message || 'Không thể lưu quyết định. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  const totalRequested = useMemo(() => loans.reduce((sum, loan) => sum + loan.soTienDeNghi, 0), [loans]);
  const priorityCount = loans.filter((loan) => getAgeInDays(loan.ngayTao) > 3).length;
  const assurance = advisor?.decisionAssurance;
  const lineageChecks = advisor?.kiemTra.filter((check) => check.trangThai !== 'PASS') ?? [];
  if (loading && loans.length === 0) return <Loading text="Đang tải hàng chờ phê duyệt..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Decision desk"
        subtitle="Rà soát kết quả thẩm định, bằng chứng và đưa ra quyết định tín dụng có kiểm soát."
        actions={(
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-control border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">
              <Clock3 size={15} /> {loans.length} hồ sơ chờ
            </span>
            <Button variant="outline" size="sm" onClick={() => void loadPendingLoans()} leftIcon={<RefreshCw size={15} />}>Làm mới</Button>
          </div>
        )}
      />

      {loadError && <div role="alert" className="flex items-center gap-3 rounded-panel border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"><AlertTriangle size={17} /><span>{loadError}</span></div>}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Chờ quyết định" value={loans.length} hint="Hồ sơ đã chuyển duyệt" icon={<Clock3 size={15} />} variant="amber" animateDelayMs={0} />
        <StatTile label="Tổng đề nghị vay" value={formatCurrency(totalRequested)} hint="Trong hàng chờ hiện tại" icon={<Sparkles size={15} />} variant="navy" animateDelayMs={50} />
        <StatTile label="Đã có thẩm định" value="—" hint="Sẽ xác nhận khi mở hồ sơ" icon={<FileSearch size={15} />} variant="jade" animateDelayMs={100} />
        <StatTile label="Cần chú ý" value={priorityCount} hint="Chờ trên 3 ngày" icon={<AlertTriangle size={15} />} variant={priorityCount ? 'danger' : 'success'} animateDelayMs={150} />
      </section>

      <section className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(360px,0.85fr)]">
        <div className="qltd-panel min-w-0 overflow-hidden motion-safe:animate-[page-enter_220ms_var(--ease-enter)]">
          <div className="flex items-end justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
            <div><h2 className="text-base font-semibold text-[#123B5D]">Hàng chờ quyết định</h2><p className="mt-1 text-[13px] text-slate-600">Chọn một hồ sơ để mở decision brief và các bằng chứng liên quan.</p></div>
            <span className="text-xs font-medium text-slate-400">{loans.length} hồ sơ</span>
          </div>
          <div className="space-y-2 p-3 sm:p-4">
            {loading && loans.length > 0 && <div className="space-y-2" aria-label="Đang cập nhật"><div className="h-24 animate-pulse rounded-panel bg-slate-100" /><div className="h-24 animate-pulse rounded-panel bg-slate-100" /></div>}
            {!loading && loans.length === 0 && <div className="flex flex-col items-center justify-center px-6 py-16 text-center"><span className="flex h-12 w-12 items-center justify-center rounded-full bg-jade-50 text-jade-700"><CheckCircle2 size={22} /></span><p className="mt-4 text-sm font-semibold text-slate-800">Hàng chờ đang trống</p><p className="mt-1 max-w-xs text-xs leading-5 text-slate-500">Không có hồ sơ nào cần quyết định ở thời điểm này.</p></div>}
            {!loading && loans.map((loan, index) => {
              const priority = getPriority(loan.ngayTao);
              const active = selectedLoan?.maHoSo === loan.maHoSo;
              return <button key={loan.maHoSo} type="button" aria-selected={active} onClick={() => handleSelectLoan(loan)} className={`group relative block w-full overflow-hidden rounded-panel border p-4 text-left transition-[border-color,background-color,box-shadow,transform] duration-200 motion-transition motion-safe:animate-[page-enter_220ms_var(--ease-enter)] hover:-translate-y-0.5 hover:shadow-panel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade-600 ${active ? 'border-jade-500 bg-jade-50/30 shadow-panel' : 'border-slate-200 bg-white hover:border-jade-300'}`} style={{ animationDelay: `${Math.min(index * 40, 320)}ms` }}>
                <span className={`absolute inset-y-0 left-0 w-1 ${priority.bar}`} />
                <div className="flex flex-wrap items-start justify-between gap-3 pl-2"><div><span className="font-mono text-xs font-semibold text-jade-700">{loan.maHoSoHienThi}</span><h3 className="mt-1 text-sm font-semibold text-slate-950">{loan.tenKhachHang}</h3><p className="mt-0.5 text-xs text-slate-500">{loan.tenSanPham || 'Sản phẩm vay'} · {loan.kyHanThang} tháng</p></div><div className="text-right"><p className="text-base font-semibold tabular-nums tracking-tight text-slate-950">{formatCurrency(loan.soTienDeNghi)}</p><p className="mt-1 text-[11px] text-slate-400">Tạo {formatDate(loan.ngayTao)}</p></div></div>
                <div className="mt-3 flex items-center justify-between gap-3 pl-2"><span className={`rounded border px-2 py-1 text-[11px] font-semibold ${priority.tone}`}>{priority.label}</span><span className="inline-flex items-center gap-1 text-xs text-slate-400">{getAgeInDays(loan.ngayTao)} ngày chờ <ArrowRight size={13} className={`transition-transform group-hover:translate-x-0.5 ${active ? 'text-jade-600' : ''}`} /></span></div>
                <div className="mt-3 h-1 overflow-hidden rounded-full bg-slate-100"><span className={`block h-full rounded-full transition-[width] duration-500 ${priority.bar} ${priority.width}`} /></div>
              </button>;
            })}
          </div>
        </div>

        <div className="min-w-0">
          {selectedLoan ? (
            <div key={selectedLoan.maHoSo} className="qltd-panel overflow-hidden motion-safe:animate-[fade-scale-in_220ms_var(--ease-enter)] lg:sticky lg:top-5">
              <div className="border-b border-slate-100 bg-ink px-5 py-5 text-white sm:px-6"><div className="flex items-start justify-between gap-3"><div><p className="font-mono text-xs text-jade-300">{selectedLoan.maHoSoHienThi}</p><h2 className="mt-2 text-lg font-semibold tracking-tight">Decision brief</h2><p className="mt-1 text-sm text-slate-300">{selectedLoan.tenKhachHang}</p></div><StatusBadge status={selectedLoan.trangThai} label="Chờ duyệt" color="yellow" size="sm" /></div><p className="mt-6 text-3xl font-semibold tracking-tight tabular-nums">{formatCurrency(selectedLoan.soTienDeNghi)}</p><p className="mt-1 text-xs text-slate-400">Số tiền đề nghị · {selectedLoan.kyHanThang} tháng</p></div>
              <div className="space-y-5 p-5 sm:p-6"><div className="grid grid-cols-2 gap-4"><div><p className="text-xs text-slate-400">Sản phẩm vay</p><p className="mt-1 text-sm font-semibold text-slate-900">{selectedLoan.tenSanPham || '—'}</p></div><div><p className="text-xs text-slate-400">Cán bộ xử lý</p><p className="mt-1 text-sm font-semibold text-slate-900">{selectedLoan.tenCanBo || '—'}</p></div><div><p className="text-xs text-slate-400">Mục đích vay</p><p className="mt-1 text-sm font-semibold text-slate-900">{selectedLoan.mucDich || '—'}</p></div><div><p className="text-xs text-slate-400">Thời gian chờ</p><p className="mt-1 text-sm font-semibold text-slate-900">{getAgeInDays(selectedLoan.ngayTao)} ngày</p></div></div>
                <div className="rounded-panel border border-amber-200 bg-amber-50/70 p-4"><div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold text-amber-950">Kết quả thẩm định</h3>{appraisal && <span className="text-xs font-semibold text-amber-800">{appraisal.khuyenNgh === 'DE_NGHI_DUYET' ? 'Đề nghị duyệt' : appraisal.khuyenNgh || 'Đã hoàn tất'}</span>}</div>{appraisalLoading ? <div className="mt-3 h-10 animate-pulse rounded bg-amber-100" /> : appraisal ? <div className="mt-3 grid grid-cols-2 gap-3 text-xs text-amber-900"><div><span className="text-amber-700">Điểm rủi ro</span><strong className="mt-1 block text-base">{appraisal.diemRuiRo}</strong></div><div><span className="text-amber-700">Tỷ lệ nợ/thu nhập</span><strong className="mt-1 block text-base">{appraisal.tyLeNoThuNhap != null ? `${(appraisal.tyLeNoThuNhap * 100).toFixed(1)}%` : '—'}</strong></div></div> : <p className="mt-2 text-xs leading-5 text-amber-800">Chưa có dữ liệu thẩm định. Hãy xem chi tiết trước khi quyết định.</p>}</div>
                <ApprovalAdvisorPanel advisor={advisor} loading={advisorLoading} onApply={handleApplyAdvisor} />
                <section className="rounded-panel border border-slate-200 bg-slate-50 p-4" aria-labelledby="control-tower-title">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-slate-500"><Activity size={14} /> AI Credit Decision Control Tower</p>
                      <h3 id="control-tower-title" className="mt-1 text-sm font-semibold text-slate-900">Bằng chứng, kiểm soát và sức khỏe AI</h3>
                    </div>
                    <span className="rounded-full border border-jade-200 bg-jade-50 px-2 py-1 text-[10px] font-semibold text-jade-800">Read-only</span>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold text-slate-500" aria-label="Luồng kiểm soát AI"><span className="rounded-full bg-slate-200 px-2 py-1">Evidence Context</span><ArrowRight size={12} /><span className="rounded-full bg-slate-200 px-2 py-1">Rule Engine</span><ArrowRight size={12} /><span className="rounded-full bg-jade-100 px-2 py-1 text-jade-800">Decision Assurance</span><ArrowRight size={12} /><span className="rounded-full bg-amber-100 px-2 py-1 text-amber-800">Human review</span></div>
                  <p className="mt-3 text-[11px] text-slate-500">Telemetry là số liệu runtime trong bộ nhớ của backend, không phải lịch sử production; sẽ reset khi backend khởi động lại.</p>
                  <div className="mt-4 grid gap-2 sm:grid-cols-3">
                    <div className="rounded-control border border-slate-200 bg-white p-3"><p className="text-[10px] uppercase tracking-wide text-slate-400">Decision Assurance</p><p className="mt-1 text-sm font-semibold text-slate-900">{assurance?.nhan ?? 'Chưa chạy'}</p><p className="mt-1 text-[11px] text-slate-500">{assurance?.coTheChotQuyetDinh ? 'Có thể chốt sau kiểm tra' : 'Cần người xem xét'}</p></div>
                    <div className="rounded-control border border-slate-200 bg-white p-3"><p className="text-[10px] uppercase tracking-wide text-slate-400">Evidence lineage</p><p className="mt-1 text-sm font-semibold text-slate-900">{lineageChecks.length === 0 ? 'Chưa có cảnh báo' : `${lineageChecks.length} điểm cần truy vết`}</p><p className="mt-1 text-[11px] text-slate-500">Rule Engine · thẩm định · hồ sơ gốc</p></div>
                    <div className="rounded-control border border-slate-200 bg-white p-3"><div className="flex items-start justify-between gap-2"><p className="text-[10px] uppercase tracking-wide text-slate-400">AI governance</p><button type="button" onClick={() => void refreshGovernance()} className="text-[10px] font-semibold text-jade-700 hover:text-jade-900">Làm mới</button></div><p className="mt-1 text-sm font-semibold text-slate-900">{governance ? `${governance.geminiSuccesses}/${governance.geminiRequests} Gemini` : 'Chưa có telemetry'}</p><p className="mt-1 text-[11px] text-slate-500">{governance ? `P95 ${Math.round(governance.p95LatencyMs)} ms · fallback ${governance.fallbacks}` : 'Số liệu runtime trong bộ nhớ'}</p></div>
                  </div>
                  {lineageChecks.length > 0 && <details className="mt-3"><summary className="cursor-pointer text-xs font-semibold text-slate-700">Mở evidence lineage ({lineageChecks.length})</summary><ul className="mt-2 space-y-2">{lineageChecks.map((check) => <li key={check.ma} className="rounded-control border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950"><strong>{check.nhan}</strong><p className="mt-1 leading-5">{check.chiTiet}</p><p className="mt-1 text-[10px] text-amber-800">Nguồn: ApprovalAdvisor Rule Engine · cần đối chiếu hồ sơ gốc · trạng thái {check.trangThai}</p></li>)}</ul></details>}
                </section>
                {can(PERM.APPROVE_LOAN) && <CreditCopilotPanel result={copilot} loading={copilotLoading} error={copilotError} onAnalyze={() => void handleRunCopilot()} />}
                <div className="grid gap-2 sm:grid-cols-2">
                  <Button variant="outline" onClick={() => selectedLoan && void handleOpenScenario(selectedLoan)} leftIcon={<Sparkles size={16} />}>Mô phỏng phương án</Button>
                  {can(PERM.EXPORT_DATA) && <Button variant="outline" onClick={() => setEvidenceOpen(true)} leftIcon={<FileSearch size={16} />}>Xem bộ hồ sơ quyết định</Button>}
                </div>
                <div className="flex flex-col gap-2 sm:flex-row"><Button className="flex-1" disabled={!can(PERM.APPROVE_LOAN)} onClick={() => handleOpenDecision(selectedLoan)} leftIcon={<Check size={16} />}>Mở quyết định</Button><Button variant="outline" className="flex-1" onClick={() => handleViewDetail(selectedLoan)} leftIcon={<Eye size={16} />}>Xem chi tiết</Button></div>
              </div>
            </div>
          ) : <div className="flex min-h-[360px] items-center justify-center rounded-panel border border-dashed border-slate-300 bg-slate-50 p-8 text-center"><div><FileSearch className="mx-auto text-slate-400" size={28} /><p className="mt-3 text-sm font-semibold text-slate-700">Chọn một hồ sơ trong hàng chờ</p><p className="mt-1 text-xs text-slate-500">Decision brief sẽ xuất hiện ở đây.</p></div></div>}
        </div>
      </section>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Ra quyết định tín dụng" size="lg" footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Hủy</Button><Button variant={formData.quyetDinh === 'TU_CHOI' ? 'danger' : 'primary'} onClick={() => void handleDecision()} loading={saving}>{formData.quyetDinh === 'DA_PHE_DUYET' ? 'Xác nhận duyệt' : formData.quyetDinh === 'TU_CHOI' ? 'Xác nhận từ chối' : 'Gửi yêu cầu bổ sung'}</Button></>}>
        {error && <div role="alert" className="mb-4 flex items-start gap-2 rounded-control border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"><AlertTriangle size={16} className="mt-0.5 shrink-0" />{error}</div>}
        {selectedLoan && <div className="space-y-5"><div className="rounded-panel border border-slate-200 bg-slate-50 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-mono text-xs font-semibold text-jade-700">{selectedLoan.maHoSoHienThi}</p><p className="mt-1 text-base font-semibold text-slate-950">{selectedLoan.tenKhachHang}</p><p className="mt-1 text-xs text-slate-500">{selectedLoan.tenSanPham} · {selectedLoan.kyHanThang} tháng</p></div><p className="text-lg font-semibold tabular-nums text-slate-950">{formatCurrency(selectedLoan.soTienDeNghi)}</p></div></div>
          {appraisal && <div className="rounded-panel border border-amber-200 bg-amber-50 p-4"><div className="flex items-center gap-2 text-sm font-semibold text-amber-950"><ShieldCheck size={16} /> Kết quả thẩm định</div><div className="mt-3 grid grid-cols-2 gap-3 text-xs text-amber-900"><p>Điểm rủi ro <strong className="ml-1">{appraisal.diemRuiRo}</strong></p><p>Khuyến nghị <strong className="ml-1">{appraisal.khuyenNgh || '—'}</strong></p><p>Thu nhập <strong className="ml-1">{formatCurrency(appraisal.thuNhapXacMinh || 0)}</strong></p><p>Chi phí/tháng <strong className="ml-1">{formatCurrency(appraisal.chiPhiHangThang || 0)}</strong></p></div></div>}
          <fieldset><legend className="text-sm font-semibold text-slate-900">Quyết định</legend><div className="mt-2 grid gap-2 sm:grid-cols-3">{decisions.map((decision) => { const Icon = decision.icon; const active = formData.quyetDinh === decision.value; return <button key={decision.value} type="button" onClick={() => { setError(''); setFormData({ ...formData, quyetDinh: decision.value }); }} className={`rounded-panel border p-3 text-left transition-[border-color,background-color,box-shadow] duration-200 motion-transition ${active ? decision.value === 'TU_CHOI' ? 'border-red-400 bg-red-50 shadow-sm' : 'border-jade-500 bg-jade-50 shadow-sm' : 'border-slate-200 bg-white hover:border-slate-300'}`}><Icon size={17} className={active ? decision.value === 'TU_CHOI' ? 'text-red-700' : 'text-jade-700' : 'text-slate-400'} /><span className="mt-2 block text-xs font-semibold text-slate-900">{decision.label}</span><span className="mt-1 block text-[11px] leading-4 text-slate-500">{decision.description}</span></button>; })}</div></fieldset>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{formData.quyetDinh === 'DA_PHE_DUYET' && <><Input label="Số tiền được duyệt" type="number" min="1" value={formData.soTienDuocDuyet} onChange={(event) => setFormData({ ...formData, soTienDuocDuyet: Number(event.target.value) })} helperText={`Không vượt quá ${formatCurrency(selectedLoan.soTienDeNghi)}`} /><Input label="Lãi suất được duyệt (%/năm)" type="number" min="0.01" max="30" step="0.01" value={formData.laiSuatDuocDuyet} onChange={(event) => setFormData({ ...formData, laiSuatDuocDuyet: Number(event.target.value) })} helperText="Từ 0.01% đến 30%" /></>}{formData.quyetDinh === 'YEU_CAU_BO_SUNG' && <Input label="Thông tin cần bổ sung" value={formData.dieuKienPheDuyet} onChange={(event) => setFormData({ ...formData, dieuKienPheDuyet: event.target.value })} className="sm:col-span-2" />}{formData.quyetDinh === 'TU_CHOI' && <Input label="Lý do từ chối" value={formData.lyDoTuChoi} onChange={(event) => setFormData({ ...formData, lyDoTuChoi: event.target.value })} className="sm:col-span-2" />}</div>
        </div>}
      </Modal>

      <CreditScenarioSimulator
        open={scenarioOpen}
        snapshot={scenarioSnapshot}
        loadingSnapshot={scenarioLoading}
        running={scenarioRunning}
        error={scenarioError}
        onClose={() => setScenarioOpen(false)}
        onRun={handleRunScenario}
        onApply={handleApplyScenario}
      />

      <DecisionEvidencePack open={evidenceOpen} hoSoId={selectedLoan?.maHoSo ?? null} onClose={() => setEvidenceOpen(false)} />

      <Modal open={detailModalOpen} onClose={() => setDetailModalOpen(false)} title="Chi tiết hồ sơ vay" size="lg" footer={<Button variant="outline" onClick={() => setDetailModalOpen(false)}>Đóng</Button>}>
        {selectedLoan && <div className="space-y-5"><div className="grid grid-cols-2 gap-x-5 gap-y-4 rounded-panel border border-slate-200 bg-slate-50 p-4 text-sm"><div><p className="text-xs text-slate-400">Mã hồ sơ</p><p className="mt-1 font-mono font-semibold text-jade-700">{selectedLoan.maHoSoHienThi}</p></div><div><p className="text-xs text-slate-400">Khách hàng</p><p className="mt-1 font-semibold text-slate-900">{selectedLoan.tenKhachHang}</p></div><div><p className="text-xs text-slate-400">Sản phẩm vay</p><p className="mt-1 font-semibold text-slate-900">{selectedLoan.tenSanPham}</p></div><div><p className="text-xs text-slate-400">Số tiền đề nghị</p><p className="mt-1 font-semibold tabular-nums text-slate-900">{formatCurrency(selectedLoan.soTienDeNghi)}</p></div><div className="col-span-2"><p className="text-xs text-slate-400">Mục đích vay</p><p className="mt-1 font-semibold text-slate-900">{selectedLoan.mucDich}</p></div></div><div><h3 className="text-sm font-semibold text-slate-900">Tiến trình hồ sơ</h3><div className="mt-3 grid gap-3 sm:grid-cols-3">{['Tạo hồ sơ', 'Thẩm định', 'Chờ phê duyệt'].map((step, index) => <div key={step} className="relative flex items-start gap-3"><span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${index === 2 ? 'bg-amber-100 text-amber-800 ring-4 ring-amber-50' : 'bg-jade-100 text-jade-700'}`}>{index === 2 ? <Clock3 size={14} /> : <Check size={14} />}</span><div><p className="text-xs font-semibold text-slate-900">{step}</p><p className="mt-0.5 text-[11px] text-slate-500">{index === 2 ? 'Đang chờ quyết định' : 'Đã hoàn tất'}</p></div>{index < 2 && <ArrowRight className="absolute -right-2 top-1.5 hidden text-slate-300 sm:block" size={14} />}</div>)}</div></div>{appraisal && <div className="rounded-panel border border-amber-200 bg-amber-50 p-4"><h3 className="text-sm font-semibold text-amber-950">Tóm tắt thẩm định</h3><div className="mt-3 grid grid-cols-2 gap-3 text-xs text-amber-900"><p>Điểm rủi ro <strong className="ml-1">{appraisal.diemRuiRo}</strong></p><p>Khuyến nghị <strong className="ml-1">{appraisal.khuyenNgh || '—'}</strong></p><p>Tỷ lệ nợ/thu nhập <strong className="ml-1">{appraisal.tyLeNoThuNhap != null ? `${(appraisal.tyLeNoThuNhap * 100).toFixed(2)}%` : '—'}</strong></p><p>Ngày thẩm định <strong className="ml-1">{formatDate(appraisal.ngayThamDinh)}</strong></p></div></div>}</div>}
      </Modal>
    </div>
  );
};

export default ApprovalList;
