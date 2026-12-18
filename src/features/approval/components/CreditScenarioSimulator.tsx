import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight, RotateCcw, Sparkles } from 'lucide-react';
import type {
  ApprovalAdvisor,
  ApprovalScenarioComparison,
  ApprovalScenarioRequest,
  ApprovalScenarioSnapshot,
} from '../../../api/pheduyet.api';
import { formatCurrency } from '../../../utils/formatters';
import Input from '../../../components/common/Input';
import Button from '../../../components/common/Button';

interface Props {
  open: boolean;
  snapshot: ApprovalScenarioSnapshot | null;
  loadingSnapshot: boolean;
  running: boolean;
  error: string;
  onClose: () => void;
  onRun: (request: ApprovalScenarioRequest) => Promise<ApprovalScenarioComparison | null>;
  onApply: (advisor: ApprovalAdvisor, values: ApprovalScenarioRequest) => void;
}

const verdictLabels: Record<ApprovalAdvisor['khangKhuyenDinh'], string> = {
  DUYET: 'Đề nghị phê duyệt',
  XEM_XET: 'Cần xem xét thêm',
  TU_CHOI: 'Chưa nên phê duyệt',
};

const verdictTone: Record<ApprovalAdvisor['khangKhuyenDinh'], string> = {
  DUYET: 'border-jade-200 bg-jade-50 text-jade-800',
  XEM_XET: 'border-amber-200 bg-amber-50 text-amber-800',
  TU_CHOI: 'border-red-200 bg-red-50 text-red-800',
};

const formatPercent = (value?: number) => value == null ? '—' : `${(value * 100).toFixed(1)}%`;

const MetricChange = ({ label, current, simulated, format = (value: number) => value.toLocaleString('vi-VN') }: {
  label: string;
  current: number;
  simulated: number;
  format?: (value: number) => string;
}) => {
  const delta = simulated - current;
  const isPositive = delta > 0;
  return (
    <div className="rounded-control border border-slate-200 bg-white p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
      <div className="mt-2 flex items-end justify-between gap-2">
        <div>
          <p className="text-xs text-slate-500">Hiện tại</p>
          <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-700">{format(current)}</p>
        </div>
        <ArrowRight size={14} className="mb-1 shrink-0 text-slate-300" aria-hidden="true" />
        <div className="text-right">
          <p className="text-xs text-slate-500">Mô phỏng</p>
          <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-950">{format(simulated)}</p>
        </div>
      </div>
      {delta !== 0 && (
        <p className={`mt-2 flex items-center justify-end gap-1 text-[11px] font-semibold ${isPositive ? 'text-amber-700' : 'text-jade-700'}`}>
          {isPositive ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
          {format(Math.abs(delta))}
        </p>
      )}
    </div>
  );
};

const CreditScenarioSimulator = ({ open, snapshot, loadingSnapshot, running, error, onClose, onRun, onApply }: Props) => {
  const [values, setValues] = useState<ApprovalScenarioRequest | null>(null);
  const [comparison, setComparison] = useState<ApprovalScenarioComparison | null>(null);

  useEffect(() => {
    if (!open || !snapshot) return;
    const current = snapshot.giaTriHienTai;
    setValues({
      soTienDeNghi: current.soTienDeNghi,
      kyHanThang: current.kyHanThang,
      thuNhapThang: current.thuNhapThang,
      chiPhiHangThang: current.chiPhiHangThang,
      giaTriTaiSanBaoDam: current.giaTriTaiSanBaoDam,
      laiSuatNam: current.laiSuatNam,
    });
    setComparison(null);
  }, [open, snapshot]);

  const currentRequest = useMemo(() => {
    if (!snapshot) return null;
    const current = snapshot.giaTriHienTai;
    return {
      soTienDeNghi: current.soTienDeNghi,
      kyHanThang: current.kyHanThang,
      thuNhapThang: current.thuNhapThang,
      chiPhiHangThang: current.chiPhiHangThang,
      giaTriTaiSanBaoDam: current.giaTriTaiSanBaoDam,
      laiSuatNam: current.laiSuatNam,
    };
  }, [snapshot]);

  if (!open) return null;

  const update = (field: keyof ApprovalScenarioRequest, raw: string) => {
    setValues((previous) => previous ? { ...previous, [field]: Number(raw) } : previous);
    setComparison(null);
  };

  const reset = () => {
    if (currentRequest) setValues({ ...currentRequest });
    setComparison(null);
  };

  const simulation = comparison?.moPhong;
  const baseline = comparison?.hienTai;
  const changedCheckCount = baseline && simulation
    ? simulation.khuyenNghi.kiemTra.filter((check) => {
      const before = baseline.khuyenNghi.kiemTra.find((item) => item.ma === check.ma);
      return before?.trangThai !== check.trangThai;
    }).length
    : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-3 motion-safe:animate-[backdrop-in_180ms_var(--ease-enter)]" role="dialog" aria-modal="true" aria-labelledby="scenario-title">
      <div className="qltd-panel flex max-h-[min(94vh,960px)] w-full max-w-5xl flex-col overflow-hidden motion-safe:animate-[modal-in_220ms_var(--ease-enter)]">
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#eef2f7] bg-ink px-5 py-4 text-white sm:px-7">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-jade-300"><Sparkles size={14} /> Credit Scenario Simulator</div>
            <h2 id="scenario-title" className="mt-1.5 text-lg font-semibold">Mô phỏng phương án tín dụng</h2>
            <p className="mt-1 text-xs text-slate-300">{snapshot ? `${snapshot.maHoSoHienThi} · ${snapshot.tenKhachHang}` : 'Đang tải dữ liệu hồ sơ...'}</p>
          </div>
          <button type="button" onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-control text-slate-300 transition-colors hover:bg-white/10 hover:text-white" aria-label="Đóng mô phỏng">×</button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-7">
          <div className="mb-5 flex items-start gap-3 rounded-panel border border-navy-200 bg-navy-50 px-4 py-3 text-[13px] text-navy-800">
            <AlertTriangle size={17} className="mt-0.5 shrink-0 text-navy-600" />
            <div><p className="font-semibold">Dữ liệu mô phỏng — không thay đổi hồ sơ thật</p><p className="mt-0.5 leading-5 text-navy-700">Các thay đổi chỉ dùng để so sánh phương án. Hệ thống không lưu, không ghi nhật ký và không gửi thông báo.</p></div>
          </div>

          {loadingSnapshot || !values ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true"><div className="h-24 animate-pulse rounded-panel bg-slate-100" /><div className="h-24 animate-pulse rounded-panel bg-slate-100" /><div className="h-24 animate-pulse rounded-panel bg-slate-100" /></div>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Input label="Số tiền đề nghị (đ)" type="number" min="0" value={values.soTienDeNghi} onChange={(event) => update('soTienDeNghi', event.target.value)} helperText="Thử tăng/giảm để xem ngưỡng rủi ro." />
                <Input label="Kỳ hạn (tháng)" type="number" min="1" value={values.kyHanThang} onChange={(event) => update('kyHanThang', event.target.value)} />
                <Input label="Lãi suất (%/năm)" type="number" min="0" step="0.01" value={values.laiSuatNam} onChange={(event) => update('laiSuatNam', event.target.value)} />
                <Input label="Thu nhập tháng (đ)" type="number" min="0" value={values.thuNhapThang} onChange={(event) => update('thuNhapThang', event.target.value)} />
                <Input label="Chi phí tháng (đ)" type="number" min="0" value={values.chiPhiHangThang} onChange={(event) => update('chiPhiHangThang', event.target.value)} />
                <Input label="Giá trị TSBĐ (đ)" type="number" min="0" value={values.giaTriTaiSanBaoDam} onChange={(event) => update('giaTriTaiSanBaoDam', event.target.value)} />
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <button type="button" onClick={reset} className="inline-flex h-10 items-center gap-2 rounded-control border border-slate-300 bg-white px-4 text-[13px] font-semibold text-slate-700 transition-colors hover:border-jade-400 hover:text-jade-700"><RotateCcw size={15} /> Đặt lại theo hồ sơ</button>
                <Button loading={running} onClick={async () => { const result = await onRun(values); if (result) setComparison(result); }} leftIcon={<Sparkles size={15} />}>Chạy mô phỏng</Button>
              </div>
            </>
          )}

          {error && <div role="alert" className="mt-4 rounded-panel border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}

          {comparison && baseline && simulation && (
            <div className="mt-7 border-t border-slate-200 pt-6 motion-safe:animate-[page-enter_240ms_var(--ease-enter)]">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div><p className="text-xs font-semibold text-jade-700">Kết quả so sánh</p><h3 className="mt-1 text-lg font-semibold text-slate-950">Phương án thay đổi như thế nào?</h3></div>
                <span className="text-xs font-medium text-slate-500">{changedCheckCount} kiểm tra thay đổi</span>
              </div>

              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                <div className={`rounded-panel border p-4 ${verdictTone[baseline.khuyenNghi.khangKhuyenDinh]}`}><p className="text-xs font-semibold uppercase tracking-wide opacity-70">Hiện tại</p><p className="mt-2 text-base font-semibold">{verdictLabels[baseline.khuyenNghi.khangKhuyenDinh]}</p><p className="mt-1 text-xs leading-5">Độ tin cậy: {baseline.khuyenNghi.diemTinDong}% · {baseline.khuyenNghi.tomTat}</p></div>
                <div className={`rounded-panel border p-4 ${verdictTone[simulation.khuyenNghi.khangKhuyenDinh]}`}><p className="text-xs font-semibold uppercase tracking-wide opacity-70">Sau mô phỏng</p><p className="mt-2 text-base font-semibold">{verdictLabels[simulation.khuyenNghi.khangKhuyenDinh]}</p><p className="mt-1 text-xs leading-5">Độ tin cậy: {simulation.khuyenNghi.diemTinDong}% · {simulation.khuyenNghi.tomTat}</p></div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <MetricChange label="Khoản trả/tháng" current={baseline.giaTri.khoanTraHangThang} simulated={simulation.giaTri.khoanTraHangThang} format={formatCurrency} />
                <MetricChange label="DTI" current={baseline.giaTri.tyLeNoThuNhap ?? 0} simulated={simulation.giaTri.tyLeNoThuNhap ?? 0} format={formatPercent} />
                <MetricChange label="LTV" current={baseline.giaTri.tyLeVayGiaTriTS ?? 0} simulated={simulation.giaTri.tyLeVayGiaTriTS ?? 0} format={formatPercent} />
                <MetricChange label="Số tiền vay" current={baseline.giaTri.soTienDeNghi} simulated={simulation.giaTri.soTienDeNghi} format={formatCurrency} />
              </div>

              <div className="mt-4 rounded-panel border border-slate-200 bg-slate-50 p-4"><p className="text-xs font-semibold text-slate-500">Các kiểm tra sau mô phỏng</p><div className="mt-3 grid gap-2 sm:grid-cols-2">{simulation.khuyenNghi.kiemTra.map((check) => <div key={check.ma} className="rounded-control border border-white bg-white px-3 py-2"><div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold text-slate-800">{check.nhan}</span><span className={`text-[10px] font-bold ${check.trangThai === 'PASS' ? 'text-jade-700' : check.trangThai === 'WARN' ? 'text-amber-700' : 'text-red-700'}`}>{check.trangThai}</span></div><p className="mt-1 text-[11px] leading-4 text-slate-500">{check.chiTiet}</p></div>)}</div></div>

              {simulation.khuyenNghi.khangKhuyenDinh !== 'TU_CHOI' && values && <div className="mt-5 flex justify-end"><Button variant="secondary" onClick={() => onApply(simulation.khuyenNghi, values)} leftIcon={<ArrowRight size={15} />}>Áp dụng vào form quyết định</Button></div>}
            </div>
          )}
        </div>
        <div className="flex shrink-0 justify-end border-t border-[#eef2f7] bg-slate-50/60 px-5 py-4 sm:px-7"><Button variant="outline" onClick={onClose}>Đóng</Button></div>
      </div>
    </div>
  );
};

export default CreditScenarioSimulator;
