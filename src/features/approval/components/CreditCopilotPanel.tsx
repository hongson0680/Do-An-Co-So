import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Database, Sparkles, XCircle } from 'lucide-react';
import type { CreditCopilotResult } from '../../../api/pheduyet.api';
import { formatDate } from '../../../utils/formatters';

interface Props {
  result: CreditCopilotResult | null;
  loading: boolean;
  error?: string;
  onAnalyze: () => void;
}

const statusIcon = (status: string) => {
  if (status === 'PASS') return <CheckCircle2 size={14} className="text-jade-700" />;
  if (status === 'FAIL') return <XCircle size={14} className="text-red-700" />;
  return <AlertTriangle size={14} className="text-amber-700" />;
};

const CreditCopilotPanel = ({ result, loading, error, onAnalyze }: Props) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <section className="credit-copilot-panel rounded-panel border border-violet-200 bg-gradient-to-br from-violet-50 via-white to-jade-50/50 p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-violet-600 text-white shadow-sm">
            <Sparkles size={17} />
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-950">AI Credit Copilot</p>
            <p className="mt-1 max-w-xl text-xs leading-5 text-slate-600">Trợ lý hybrid giải thích kết quả rule engine bằng dữ liệu hồ sơ có kiểm chứng.</p>
          </div>
        </div>
        <button type="button" onClick={onAnalyze} disabled={loading} className="inline-flex min-h-10 items-center gap-2 rounded-control bg-violet-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-violet-800 disabled:cursor-wait disabled:opacity-60">
          <Sparkles size={14} /> {loading ? 'Đang phân tích…' : result ? 'Phân tích lại' : 'AI phân tích hồ sơ'}
        </button>
      </div>

      {error && <p role="alert" className="mt-4 rounded-control border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">{error}</p>}

      {loading && <div className="mt-4 space-y-2" aria-busy="true"><div className="h-4 animate-pulse rounded bg-violet-100" /><div className="h-4 w-4/5 animate-pulse rounded bg-violet-100" /><div className="h-16 animate-pulse rounded bg-violet-100" /></div>}

      {result && !loading && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
            <span className="rounded-full bg-violet-100 px-2.5 py-1 text-violet-800">{result.aiEnabled ? 'Gemini + Rule Engine' : 'Rule Engine fallback'}</span>
            <span className="rounded-full bg-white px-2.5 py-1 text-slate-600 ring-1 ring-slate-200">Kết luận nghiệp vụ: {result.ketLuanRule}</span>
            <span className="rounded-full bg-white px-2.5 py-1 text-slate-600 ring-1 ring-slate-200">Độ tin cậy {result.diemTinCay}%</span>
            <span className="rounded-full bg-white px-2.5 py-1 text-slate-600 ring-1 ring-slate-200">
              {result.metadata.provider} · {result.metadata.isReadOnly ? 'Chỉ đọc' : 'Có tác động'}
            </span>
            <span className={`rounded-full px-2.5 py-1 ring-1 ${result.metadata.fallbackUsed ? 'bg-amber-50 text-amber-800 ring-amber-200' : 'bg-emerald-50 text-emerald-800 ring-emerald-200'}`}>
              {result.metadata.fallbackUsed ? 'Fallback nội bộ' : 'Gemini hoạt động'}
            </span>
          </div>
          <p className="text-[11px] text-slate-500">
            {result.metadata.requiresHumanReview ? 'Bắt buộc người dùng xem xét trước khi quyết định.' : 'Không yêu cầu người dùng xem xét.'}
            {' '}Model: {result.metadata.modelVersion} · Rule: {result.metadata.ruleVersion}
            {result.metadata.processingTimeMs != null && ` · ${result.metadata.processingTimeMs} ms`}.
          </p>
          {result.metadata.fallbackReason && <p className="text-[11px] text-amber-700">Lý do fallback: {result.metadata.fallbackReason}</p>}

          <div className="credit-copilot-summary rounded-control border border-violet-200 bg-white/80 p-4">
            <p className="text-sm leading-6 text-slate-800">{result.tomTat}</p>
          </div>

          <div className="rounded-control border border-sky-200 bg-sky-50/70 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-sky-800">Mô hình ML tự huấn luyện</p>
              <span className="rounded-full bg-white px-2 py-1 text-[11px] font-semibold text-sky-800 ring-1 ring-sky-200">{result.moHinhRuiRo.available ? result.moHinhRuiRo.riskBand : 'CHƯA ĐỦ DỮ LIỆU'}</span>
            </div>
            <p className="mt-2 text-xs leading-5 text-sky-950">{result.moHinhRuiRo.available ? `Xác suất quá hạn: ${(result.moHinhRuiRo.probabilityOfDefault * 100).toFixed(1)}% · Điểm mô hình: ${result.moHinhRuiRo.defaultRiskScore}/100 · Độ chính xác huấn luyện: ${(result.moHinhRuiRo.trainingAccuracy * 100).toFixed(1)}%` : result.moHinhRuiRo.message}</p>
            {result.moHinhRuiRo.available && <p className="mt-1 text-[11px] text-sky-800">Huấn luyện từ {result.moHinhRuiRo.trainingSamples} mẫu lịch sử ({result.moHinhRuiRo.positiveSamples} mẫu quá hạn, {result.moHinhRuiRo.negativeSamples} mẫu không quá hạn).</p>}
            {result.moHinhRuiRo.available && <p className="mt-1 text-[11px] text-sky-800">Validation: {(result.moHinhRuiRo.evaluation.validationAccuracy * 100).toFixed(1)}% accuracy · Precision {(result.moHinhRuiRo.evaluation.precision * 100).toFixed(1)}% · Recall {(result.moHinhRuiRo.evaluation.recall * 100).toFixed(1)}% · F1 {(result.moHinhRuiRo.evaluation.f1Score * 100).toFixed(1)}% · {result.moHinhRuiRo.evaluation.dataBalanceStatus}</p>}
            {result.moHinhRuiRo.mainRiskFactors.length > 0 && <p className="mt-2 text-[11px] text-sky-900"><strong>Yếu tố chính:</strong> {result.moHinhRuiRo.mainRiskFactors.join(' · ')}</p>}
          </div>

          {result.diemCanLuuY.length > 0 && <div><p className="text-xs font-semibold uppercase tracking-wide text-red-700">Điểm cần lưu ý</p><div className="mt-2 space-y-2">{result.diemCanLuuY.map((item) => <div key={item.ma} className="flex items-start gap-2 rounded-control border border-red-100 bg-red-50/70 p-3 text-xs"><span className="mt-0.5">{statusIcon(item.mucDo)}</span><div><p className="font-semibold text-red-950">{item.tieuDe}</p><p className="mt-1 leading-5 text-red-900/80">{item.chiTiet}</p></div></div>)}</div></div>}

          {result.diemTichCuc.length > 0 && <div><p className="text-xs font-semibold uppercase tracking-wide text-jade-700">Điểm tích cực</p><div className="mt-2 grid gap-2 sm:grid-cols-2">{result.diemTichCuc.map((item) => <div key={item.ma} className="rounded-control border border-jade-100 bg-jade-50/60 p-3 text-xs"><p className="font-semibold text-jade-950">{item.tieuDe}</p><p className="mt-1 leading-5 text-jade-900/80">{item.chiTiet}</p></div>)}</div></div>}

          {result.hanhDongDeXuat.length > 0 && <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Hành động đề xuất</p><ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-5 text-slate-700">{result.hanhDongDeXuat.map((action) => <li key={action}>{action}</li>)}</ul></div>}

          {result.khoangTrongDuLieu.length > 0 && <div className="rounded-control border border-amber-200 bg-amber-50/70 p-3"><p className="text-xs font-semibold uppercase tracking-wide text-amber-800">Khoảng trống dữ liệu</p><ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-5 text-amber-900">{result.khoangTrongDuLieu.map((gap) => <li key={gap}>{gap}</li>)}</ul></div>}

          <button type="button" onClick={() => setExpanded((value) => !value)} className="text-xs font-semibold text-violet-700 hover:text-violet-900">{expanded ? 'Ẩn căn cứ và kiểm tra' : 'Xem căn cứ dữ liệu và kiểm tra rule'}</button>
          {expanded && <div className="credit-copilot-evidence space-y-3 rounded-control border border-slate-200 bg-white/70 p-3"><div><p className="flex items-center gap-2 text-xs font-semibold text-slate-800"><Database size={14} /> Nguồn dữ liệu</p><ul className="mt-2 space-y-1 text-[11px] leading-5 text-slate-600">{result.nguonDuLieu.map((source) => <li key={source.loai}><strong>{source.loai}:</strong> {source.moTa}</li>)}</ul></div><div><p className="text-xs font-semibold text-slate-800">Kiểm tra quyết định</p><ul className="mt-2 space-y-1">{result.kiemTraQuyTac.map((check) => <li key={check.ma} className="flex items-start gap-2 text-[11px] leading-5 text-slate-600">{statusIcon(check.trangThai)}<span><strong>{check.nhan}:</strong> {check.chiTiet}</span></li>)}</ul></div><p className="text-[11px] text-slate-400">Sinh lúc {formatDate(result.generatedAt)} · {result.maHoSoHienThi}</p></div>}

          <div className="rounded-control border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-5 text-amber-900"><strong>Lưu ý:</strong> AI chỉ hỗ trợ diễn giải. Rule engine là nguồn sự thật cho ngưỡng nghiệp vụ; phê duyệt viên chịu trách nhiệm quyết định cuối cùng. Không có dữ liệu nào bị thay đổi.</div>
        </div>
      )}
    </section>
  );
};

export default CreditCopilotPanel;
