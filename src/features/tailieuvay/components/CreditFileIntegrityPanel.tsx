import { AlertTriangle, CheckCircle2, FileCheck2, Loader2, ShieldAlert, Sparkles, UserCheck } from 'lucide-react';
import type { CreditFileIntegrityResult, IntegrityCheck, IntegrityIssue } from '../../../api/credit-file-integrity.api';
import Button from '../../../components/common/Button';

interface Props {
  result: CreditFileIntegrityResult | null;
  loading: boolean;
  error: string;
  onAnalyze: () => void;
}

const statusLabel: Record<string, string> = {
  PASS: 'Đạt',
  WARN: 'Cần rà soát',
  FAIL: 'Chưa đạt',
};

const checkTone: Record<string, string> = {
  PASS: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  WARN: 'border-amber-200 bg-amber-50 text-amber-800',
  FAIL: 'border-red-200 bg-red-50 text-red-800',
};

const assuranceTone: Record<string, string> = {
  DAT_KIEM_SOAT: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  CAN_XEM_XET: 'border-amber-200 bg-amber-50 text-amber-950',
  KHONG_NHAT_QUAN: 'border-red-200 bg-red-50 text-red-950',
  CHUA_DU_DU_LIEU: 'border-slate-200 bg-slate-50 text-slate-900',
};

const assuranceLabel: Record<string, string> = {
  DAT_KIEM_SOAT: 'Đạt kiểm soát',
  CAN_XEM_XET: 'Cần xem xét',
  KHONG_NHAT_QUAN: 'Không nhất quán',
  CHUA_DU_DU_LIEU: 'Chưa đủ dữ liệu',
};

function CheckIcon({ status }: { status: string }) {
  if (status === 'PASS') return <CheckCircle2 size={16} aria-hidden="true" />;
  if (status === 'FAIL') return <ShieldAlert size={16} aria-hidden="true" />;
  return <AlertTriangle size={16} aria-hidden="true" />;
}

function CheckRow({ check }: { check: IntegrityCheck }) {
  return (
    <li className={`rounded-control border px-3 py-2 text-sm ${checkTone[check.trangThai] || checkTone.WARN}`}>
      <div className="flex items-start gap-2">
        <span className="mt-0.5 shrink-0"><CheckIcon status={check.trangThai} /></span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{check.nhan}</span>
          <span className="mt-0.5 block text-xs opacity-85">{check.chiTiet}</span>
        </span>
        <span className="shrink-0 text-[11px] font-bold">{statusLabel[check.trangThai] || check.trangThai}</span>
      </div>
    </li>
  );
}

function IssueRow({ issue }: { issue: IntegrityIssue }) {
  return (
    <li className="border-b border-slate-200 py-3 last:border-0 dark:border-slate-700">
      <div className="flex items-start gap-2">
        <span className={`mt-0.5 rounded-full p-1 ${issue.mucDo === 'FAIL' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
          {issue.mucDo === 'FAIL' ? <ShieldAlert size={14} aria-hidden="true" /> : <AlertTriangle size={14} aria-hidden="true" />}
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{issue.tieuDe}</p>
          <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">{issue.chiTiet}</p>
          {issue.hanhDong && <p className="mt-1 text-xs font-medium text-[#0F766E] dark:text-[#4fd1b9]">Tiếp theo: {issue.hanhDong}</p>}
        </div>
      </div>
    </li>
  );
}

export default function CreditFileIntegrityPanel({ result, loading, error, onAnalyze }: Props) {
  return (
    <section className="qltd-panel overflow-hidden" aria-labelledby="integrity-gate-title">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-700 sm:px-6">
        <div className="flex items-start gap-3">
          <span className="rounded-control bg-[#123B5D] p-2 text-white" aria-hidden="true"><FileCheck2 size={18} /></span>
          <div>
            <h2 id="integrity-gate-title" className="text-[15px] font-semibold text-[#123B5D] dark:text-slate-100">Cổng kiểm tra tính toàn vẹn hồ sơ</h2>
            <p className="mt-1 max-w-2xl text-[13px] leading-5 text-slate-600 dark:text-slate-300">Kiểm tra metadata, tài liệu bắt buộc và dữ liệu cốt lõi trước khi chuyển sang thẩm định.</p>
          </div>
        </div>
        <Button size="sm" onClick={onAnalyze} loading={loading} leftIcon={<Sparkles size={16} />}>
          {loading ? 'Đang kiểm tra' : 'Kiểm tra hồ sơ bằng AI'}
        </Button>
      </div>

      <div className="px-5 py-5 sm:px-6">
        {error && <div role="alert" className="mb-4 rounded-control border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</div>}
        {!result && !loading && !error && <p className="text-sm text-slate-600 dark:text-slate-300">Chọn hồ sơ ở bộ lọc phía trên, sau đó chạy kiểm tra để xem mức độ sẵn sàng.</p>}
        {loading && !result && <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300"><Loader2 size={16} className="animate-spin" /> Đang tổng hợp các kiểm tra read-only...</div>}
        {result && (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_180px] sm:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-slate-500">{result.maHoSoHienThi}</span>
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{result.tenKhachHang}</span>
                  <span className={`rounded-full px-2 py-1 text-[11px] font-bold ${result.trangThai === 'SAN_SANG_THAM_DINH' ? 'bg-emerald-100 text-emerald-800' : result.trangThai === 'CAN_RASOAT' ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-800'}`}>{result.trangThai.replace(/_/g, ' ')}</span>
                </div>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-700 dark:text-slate-200">{result.tomTat}</p>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{result.nguonPhanTich === 'GEMINI_HYBRID' ? 'Gemini đã diễn giải báo cáo rule engine.' : 'Đang dùng rule engine nội bộ; Gemini không làm gián đoạn quy trình.'}</p>
              </div>
              <div className="rounded-control border border-slate-200 bg-slate-50 px-4 py-3 text-center dark:border-slate-700 dark:bg-slate-800">
                <span className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400">Mức sẵn sàng</span>
                <strong className="mt-1 block text-3xl tabular-nums text-[#123B5D] dark:text-teal-300">{result.diemSanSang}<span className="text-sm text-slate-500">/100</span></strong>
              </div>
            </div>

            <div className={`rounded-control border p-4 ${assuranceTone[result.decisionAssurance.trangThai] || assuranceTone.CHUA_DU_DU_LIEU}`} role="status" aria-label="Kiểm soát quyết định tín dụng">
              <div className="flex items-start gap-2">
                <UserCheck size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold">Kiểm soát quyết định: {assuranceLabel[result.decisionAssurance.trangThai] || result.decisionAssurance.nhan}</h3>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                      <span className="rounded-full bg-white/70 px-2 py-1">{result.decisionAssurance.coTheChotQuyetDinh ? 'Có thể chốt sau kiểm tra' : 'Chưa thể chốt'}</span>
                      {result.decisionAssurance.canEscalate && <span className="rounded-full bg-white/70 px-2 py-1">Cần escalation</span>}
                    </div>
                  </div>
                  {result.decisionAssurance.viPham.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-5">{result.decisionAssurance.viPham.map((item) => <li key={item}>{item}</li>)}</ul>}
                  {result.decisionAssurance.khoangTrongBangChung.length > 0 && <p className="mt-2 text-xs leading-5"><strong>Khoảng trống bằng chứng:</strong> {result.decisionAssurance.khoangTrongBangChung.join(' · ')}</p>}
                  {result.decisionAssurance.cauHoiCanLamRo.length > 0 && <details className="mt-2"><summary className="cursor-pointer text-xs font-semibold">Câu hỏi cần làm rõ ({result.decisionAssurance.cauHoiCanLamRo.length})</summary><ul className="mt-1 list-disc space-y-1 pl-4 text-xs leading-5">{result.decisionAssurance.cauHoiCanLamRo.map((item) => <li key={item}>{item}</li>)}</ul></details>}
                  <p className="mt-2 text-[11px] opacity-75">Nguồn: {result.decisionAssurance.nguonKiemTra} · {result.metadata.processingTimeMs ?? 0} ms</p>
                </div>
              </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(280px,0.9fr)]">
              <div>
                <h3 className="mb-2 text-sm font-semibold text-slate-900 dark:text-slate-100">Các điểm kiểm tra</h3>
                <ul className="grid gap-2 sm:grid-cols-2">{result.kiemTra.map((check) => <CheckRow key={check.ma} check={check} />)}</ul>
              </div>
              <div>
                <h3 className="mb-2 text-sm font-semibold text-slate-900 dark:text-slate-100">Việc cần xử lý</h3>
                {result.vanDe.length > 0 ? <ul>{result.vanDe.map((issue, index) => <IssueRow key={`${issue.ma}-${index}`} issue={issue} />)}</ul> : <p className="rounded-control border border-emerald-200 bg-emerald-50 px-3 py-3 text-sm text-emerald-800">Chưa phát hiện vấn đề cần xử lý.</p>}
              </div>
            </div>

            <div className="border-t border-slate-200 pt-4 dark:border-slate-700">
              <p className="text-xs text-slate-500 dark:text-slate-400">Nguồn: hồ sơ vay, metadata tài liệu và rule engine. Gemini không được gửi nội dung file và không có quyền ghi dữ liệu.</p>
              <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">{result.metadata.fallbackUsed ? (result.metadata.fallbackReason || 'Đang dùng fallback nội bộ') : 'Gemini đã diễn giải'} · {result.metadata.processingTimeMs ?? 0} ms · Rule {result.metadata.ruleVersion}</p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
