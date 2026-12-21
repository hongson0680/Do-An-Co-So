import { AlertTriangle, Check, CheckCircle2, Info, Sparkles, XCircle } from 'lucide-react';
import type { ApprovalAdvisor, AdvisorCheck, AdvisorVerdict } from '../../../api/pheduyet.api';
import { formatCurrency } from '../../../utils/formatters';

const verdictConfig: Record<AdvisorVerdict, {
  label: string;
  tone: string;
  badge: string;
  icon: typeof CheckCircle2;
}> = {
  DUYET: {
    label: 'Đề nghị phê duyệt',
    tone: 'border-jade-200 bg-jade-50/70',
    badge: 'bg-jade-600 text-white',
    icon: CheckCircle2,
  },
  XEM_XET: {
    label: 'Cần xem xét thêm',
    tone: 'border-amber-200 bg-amber-50/70',
    badge: 'bg-amber-500 text-white',
    icon: AlertTriangle,
  },
  TU_CHOI: {
    label: 'Chưa nên phê duyệt',
    tone: 'border-red-200 bg-red-50/70',
    badge: 'bg-red-600 text-white',
    icon: XCircle,
  },
};

const checkIcon = (status: AdvisorCheck['trangThai']) => {
  if (status === 'PASS') return <Check size={13} />;
  if (status === 'FAIL') return <XCircle size={13} />;
  return <AlertTriangle size={13} />;
};

const checkTone = (status: AdvisorCheck['trangThai']) => {
  if (status === 'PASS') return 'text-jade-700 bg-jade-50 border-jade-200';
  if (status === 'FAIL') return 'text-red-700 bg-red-50 border-red-200';
  return 'text-amber-700 bg-amber-50 border-amber-200';
};

interface Props {
  advisor: ApprovalAdvisor | null;
  loading: boolean;
  onApply: (advisor: ApprovalAdvisor) => void;
  disabled?: boolean;
}

/**
 * Trợ lý quyết định tín dụng: gom các kiểm tra nghiệp vụ của hồ sơ thành
 * một khuyến nghị duy nhất. Nút "Áp dụng" điền sẵn số tiền và lãi suất
 * vào form quyết định — người phê duyệt vẫn phải bấm xác nhận.
 */
const assuranceConfig = {
  DAT_KIEM_SOAT: { label: 'Đạt kiểm soát', tone: 'border-jade-200 bg-jade-50/70 text-jade-900', icon: CheckCircle2 },
  CAN_XEM_XET: { label: 'Cần xem xét', tone: 'border-amber-200 bg-amber-50/70 text-amber-950', icon: AlertTriangle },
  KHONG_NHAT_QUAN: { label: 'Không nhất quán', tone: 'border-red-200 bg-red-50/70 text-red-950', icon: XCircle },
  CHUA_DU_DU_LIEU: { label: 'Chưa đủ dữ liệu', tone: 'border-slate-200 bg-slate-50 text-slate-900', icon: Info },
} as const;

const ApprovalAdvisorPanel = ({ advisor, loading, onApply, disabled }: Props) => {
  if (loading) {
    return (
      <div className="qltd-advisor-panel rounded-panel border border-slate-200 bg-slate-50 p-5" aria-busy="true">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <Sparkles size={16} className="text-jade-600" /> Trợ lý quyết định
        </div>
        <div className="mt-4 space-y-2">
          <div className="h-9 animate-pulse rounded bg-slate-200" />
          <div className="h-9 animate-pulse rounded bg-slate-200" />
          <div className="h-9 animate-pulse rounded bg-slate-200" />
        </div>
      </div>
    );
  }

  if (!advisor) return null;

  const config = verdictConfig[advisor.khangKhuyenDinh];
  const assurance = advisor.decisionAssurance ?? {
    trangThai: 'CHUA_DU_DU_LIEU' as const,
    nhan: 'Chưa đủ dữ liệu',
    mucDo: 'HIGH' as const,
    coTheChotQuyetDinh: false,
    canEscalate: false,
    viPham: [],
    khoangTrongBangChung: [],
    cauHoiCanLamRo: [],
    nguonKiemTra: 'APPROVAL_ADVISOR_RULE_ENGINE',
  };
  const assuranceView = assuranceConfig[assurance.trangThai] ?? assuranceConfig.CHUA_DU_DU_LIEU;
  const AssuranceIcon = assuranceView.icon;
  const Icon = config.icon;
  const passCount = advisor.kiemTra.filter((c) => c.trangThai === 'PASS').length;
  const warnCount = advisor.kiemTra.filter((c) => c.trangThai === 'WARN').length;
  const failCount = advisor.kiemTra.filter((c) => c.trangThai === 'FAIL').length;

  return (
    <div className={`qltd-advisor-panel rounded-panel border p-5 motion-safe:animate-[fade-scale-in_240ms_var(--ease-enter)] ${config.tone}`}>
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Sparkles size={16} className="text-jade-600" /> Trợ lý quyết định
        </span>
        <span className="rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
          Độ tin cậy {advisor.diemTinDong}%
        </span>
      </div>

      <div className="mt-4 flex items-start gap-3">
        <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-panel ${config.badge}`}>
          <Icon size={17} />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-950">{config.label}</p>
          <p className="mt-1 text-[13px] leading-5 text-slate-600">{advisor.tomTat}</p>
        </div>
      </div>

      <div className={`mt-4 rounded-control border p-3 ${assuranceView.tone}`} role="status" aria-label="Kiểm soát quyết định tín dụng">
        <div className="flex items-start gap-2">
          <AssuranceIcon size={16} className="mt-0.5 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold">Kiểm soát quyết định: {assuranceView.label}</p>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-semibold">{assurance.coTheChotQuyetDinh ? 'Có thể chốt sau kiểm tra' : 'Chưa thể chốt'}</span>
                {assurance.canEscalate && <span className="rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-semibold">Cần escalation</span>}
              </div>
            </div>
            <p className="mt-1 text-[10px] opacity-75">Nguồn: {assurance.nguonKiemTra}</p>
            {assurance.viPham.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-4 text-[11px] leading-4">{assurance.viPham.map((item) => <li key={item}>{item}</li>)}</ul>}
            {assurance.khoangTrongBangChung.length > 0 && <p className="mt-2 text-[11px] leading-4"><strong>Khoảng trống bằng chứng:</strong> {assurance.khoangTrongBangChung.join(' · ')}</p>}
            {assurance.cauHoiCanLamRo.length > 0 && <details className="mt-2"><summary className="cursor-pointer text-[11px] font-semibold">Câu hỏi cần làm rõ ({assurance.cauHoiCanLamRo.length})</summary><ul className="mt-1 list-disc space-y-1 pl-4 text-[11px] leading-4">{assurance.cauHoiCanLamRo.map((item) => <li key={item}>{item}</li>)}</ul></details>}</div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] font-semibold">
        <span className="inline-flex items-center gap-1 rounded border border-jade-200 bg-jade-50 px-2 py-0.5 text-jade-700">
          <Check size={12} /> {passCount} đạt
        </span>
        {warnCount > 0 && (
          <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-amber-700">
            <AlertTriangle size={12} /> {warnCount} cần xem xét
          </span>
        )}
        {failCount > 0 && (
          <span className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-0.5 text-red-700">
            <XCircle size={12} /> {failCount} vi phạm
          </span>
        )}
      </div>

      <ul className="mt-4 space-y-2">
        {advisor.kiemTra.map((check) => (
          <li key={check.ma} className="qltd-advisor-detail rounded-control border border-white/70 bg-white/70 p-3">
            <div className="flex items-start gap-2.5">
              <span className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border ${checkTone(check.trangThai)}`}>
                {checkIcon(check.trangThai)}
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-slate-900">{check.nhan}</p>
                <p className="mt-0.5 text-xs leading-5 text-slate-500">{check.chiTiet}</p>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {advisor.khangKhuyenDinh !== 'TU_CHOI' && advisor.soTienDeNghiDuyet > 0 && (
        <div className="qltd-advisor-detail mt-4 rounded-control border border-white/70 bg-white/70 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Thông số đề xuất</p>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-1">
            <p className="text-sm font-semibold tabular-nums text-slate-950">
              {formatCurrency(advisor.soTienDeNghiDuyet)}
            </p>
            {advisor.laiSuatDeNghi != null && (
              <p className="text-sm font-semibold tabular-nums text-slate-950">
                {advisor.laiSuatDeNghi.toFixed(2)}%/năm
              </p>
            )}
          </div>
        </div>
      )}

      <button
        type="button"
        disabled={disabled || advisor.khangKhuyenDinh === 'TU_CHOI'}
        onClick={() => onApply(advisor)}
        className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-control bg-ink text-[13px] font-semibold text-white transition-colors hover:bg-navy-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
      >
        {advisor.khangKhuyenDinh === 'TU_CHOI' ? (
          <>
            <Info size={15} /> Không thể điền sẵn khi còn điểm vi phạm
          </>
        ) : (
          <>
            <Sparkles size={15} /> Áp dụng thông số vào quyết định
          </>
        )}
      </button>
      <p className="mt-2 text-center text-[11px] leading-4 text-slate-500">
        Đây là gợi ý dựa trên dữ liệu hồ sơ. Quyết định cuối cùng vẫn thuộc phê duyệt viên.
      </p>
    </div>
  );
};

export default ApprovalAdvisorPanel;
