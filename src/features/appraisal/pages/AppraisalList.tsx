import { useState, useEffect, useMemo } from 'react';
import {
  AlertTriangle, CheckCircle2, Clock3, FileText, RefreshCw, Scale, ShieldAlert, ShieldCheck, User,
} from 'lucide-react';
import { thamDinhApi, ThamDinhTinDung, CreateThamDinhDTO } from '../../../api/thamdinh.api';
import { hoSoVayApi, HoSoVay } from '../../../api/hosovay.api';
import Table from '../../../components/common/Table';
import Button from '../../../components/common/Button';
import Input from '../../../components/common/Input';
import Select from '../../../components/common/Select';
import Modal from '../../../components/common/Modal';
import StatusBadge from '../../../components/common/StatusBadge';
import PageHeader from '../../../components/common/PageHeader';
import SectionCard from '../../../components/common/SectionCard';
import StatTile from '../../../components/common/StatTile';
import { formatCurrency, formatDate, formatPercent } from '../../../utils/formatters';

type AppraisalRow = ThamDinhTinDung & {
  tenKhachHang?: string;
  maHoSoHienThi?: string;
  tenCanBoThamDinh?: string;
};

/** Các khuyến nghị bắt buộc phải có ghi chú giải trình (không "duyệt sạch"). */
const GHI_CHU_BAT_BUOC = ['CAN_BO_SUNG', 'DE_NGHI_TU_CHOI', 'CHUYEN_HOI_DONG_RUI_RO'];

/**
 * Tailwind chỉ generate class xuất hiện LITERAL trong source → không dùng
 * template interpolation (`text-${color}-600`) vì class động sẽ không được
 * build ra CSS (mất màu phân loại rủi ro). Trả về sẵn class cụ thể.
 */
const getTyLeRating = (tyLe: number) => {
  if (tyLe <= 0.3)
    return {
      label: 'Tốt',
      text: 'text-emerald-600',
      badge: 'bg-emerald-50 text-emerald-700',
      panel: 'border-emerald-200 bg-emerald-50',
      panelText: 'text-emerald-700',
      panelBadge: 'bg-emerald-100 text-emerald-800',
    };
  if (tyLe <= 0.5)
    return {
      label: 'Trung bình',
      text: 'text-amber-600',
      badge: 'bg-amber-50 text-amber-700',
      panel: 'border-amber-200 bg-amber-50',
      panelText: 'text-amber-700',
      panelBadge: 'bg-amber-100 text-amber-800',
    };
  if (tyLe <= 0.7)
    return {
      label: 'Cao',
      text: 'text-orange-600',
      badge: 'bg-orange-50 text-orange-700',
      panel: 'border-orange-200 bg-orange-50',
      panelText: 'text-orange-700',
      panelBadge: 'bg-orange-100 text-orange-800',
    };
  return {
    label: 'Rất cao',
    text: 'text-red-600',
    badge: 'bg-red-50 text-red-700',
    panel: 'border-red-200 bg-red-50',
    panelText: 'text-red-700',
    panelBadge: 'bg-red-100 text-red-800',
  };
};

const getRiskScoreClass = (score: number) =>
  score <= 30 ? 'text-emerald-600' : score <= 70 ? 'text-amber-600' : 'text-red-600';

const AppraisalList = () => {
  const [appraisals, setAppraisals] = useState<AppraisalRow[]>([]);
  const [pendingLoans, setPendingLoans] = useState<HoSoVay[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [pendingError, setPendingError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedLoan, setSelectedLoan] = useState<HoSoVay | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formData, setFormData] = useState<CreateThamDinhDTO>({
    maHoSo: 0,
    thuNhapXacMinh: 0,
    chiPhiHangThang: 0,
    diemThuNhap: 0,
    diemTaiSanBaoDam: 0,
    diemCic: 0,
    diemRuiRo: 50,
    khuyenNgh: 'DE_NGHI_DUYET',
    ghiChu: '',
  });

  // Tỷ lệ nợ / thu nhập realtime khi user nhập (khớp công thức backend:
  // soTienDeNghi / (thuNhapThang * 12)).
  const tyLeNoThuNhap = useMemo(() => {
    if (!selectedLoan || !formData.thuNhapXacMinh || formData.thuNhapXacMinh <= 0) return null;
    return selectedLoan.soTienDeNghi / (formData.thuNhapXacMinh * 12);
  }, [selectedLoan, formData.thuNhapXacMinh]);

  const highRiskCount = useMemo(
    () =>
      appraisals.filter((a) => a.diemRuiRo > 70 || a.khuyenNgh === 'DE_NGHI_TU_CHOI').length,
    [appraisals],
  );

  const loadAppraisals = async () => {
    setListError('');
    try {
      const response = await thamDinhApi.getAll({ pageSize: 100 });
      setAppraisals(response.data.items);
    } catch (error) {
      console.error('Failed to load appraisals:', error);
      setListError('Không thể tải kết quả thẩm định. Kiểm tra kết nối và thử lại.');
    }
  };

  const loadPendingLoans = async () => {
    setPendingError('');
    try {
      const response = await hoSoVayApi.getAll({ pageSize: 100, trangThai: 'DANG_THAM_DINH' });
      setPendingLoans(response.data.items);
    } catch (error) {
      console.error('Failed to load pending loans:', error);
      setPendingError('Không thể tải hồ sơ chờ thẩm định.');
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      await Promise.allSettled([loadAppraisals(), loadPendingLoans()]);
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const reload = () => {
    setLoading(true);
    Promise.allSettled([loadAppraisals(), loadPendingLoans()]).finally(() => setLoading(false));
  };

  const validate = () => {
    const errors: Record<string, string> = {};
    if (!selectedLoan) errors.hoSo = 'Vui lòng chọn một hồ sơ để thẩm định.';
    if (formData.thuNhapXacMinh != null && formData.thuNhapXacMinh < 0)
      errors.thuNhapXacMinh = 'Thu nhập không được âm.';
    if (formData.chiPhiHangThang != null && formData.chiPhiHangThang < 0)
      errors.chiPhiHangThang = 'Chi phí không được âm.';
    for (const key of ['diemThuNhap', 'diemTaiSanBaoDam', 'diemCic', 'diemRuiRo'] as const) {
      const value = formData[key];
      if (value != null && (value < 0 || value > 100))
        errors[key] = 'Điểm phải nằm trong khoảng 0–100.';
    }
    if (!formData.khuyenNgh) errors.khuyenNgh = 'Vui lòng chọn khuyến nghị.';
    if (formData.khuyenNgh && GHI_CHU_BAT_BUOC.includes(formData.khuyenNgh) && !formData.ghiChu?.trim())
      errors.ghiChu = 'Khuyến nghị này cần ghi chú giải trình cụ thể.';
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate() || !selectedLoan) return;
    setSaving(true);
    setSaveError('');
    try {
      await thamDinhApi.create(formData);
      await hoSoVayApi.updateStatus(selectedLoan.maHoSo, 'CHO_PHE_DUYET');
      setModalOpen(false);
      setPendingLoans((prev) => prev.filter((l) => l.maHoSo !== selectedLoan.maHoSo));
      loadAppraisals();
      loadPendingLoans();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } };
      setSaveError(
        error.response?.data?.message ||
          'Không thể lưu thẩm định. Vui lòng kiểm tra dữ liệu và thử lại.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleNewAppraisal = (loan: HoSoVay) => {
    setSelectedLoan(loan);
    setFieldErrors({});
    setSaveError('');
    setFormData({
      maHoSo: loan.maHoSo,
      thuNhapXacMinh: 0,
      chiPhiHangThang: 0,
      diemThuNhap: 0,
      diemTaiSanBaoDam: 0,
      diemCic: 0,
      diemRuiRo: 50,
      khuyenNgh: 'DE_NGHI_DUYET',
      ghiChu: '',
    });
    setModalOpen(true);
  };

  const clearFieldError = (key: string) =>
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });

  const columns = [
    {
      key: 'maHoSoHienThi',
      title: 'Hồ sơ',
      render: (r: AppraisalRow) => (
        <div>
          <p className="font-medium text-jade-700">{r.maHoSoHienThi || `#${r.maHoSo}`}</p>
          <p className="text-xs text-slate-500">{r.tenKhachHang || `KH#${r.maHoSo}`}</p>
        </div>
      ),
    },
    {
      key: 'tyLeNoThuNhap',
      title: 'Tỷ lệ nợ / TN',
      render: (r: AppraisalRow) => {
        if (!r.tyLeNoThuNhap) return <span className="text-slate-400">—</span>;
        const rating = getTyLeRating(r.tyLeNoThuNhap);
        return (
          <div className="flex items-center gap-2">
            <span className={`font-mono font-medium tabular-nums ${rating.text}`}>
              {formatPercent(r.tyLeNoThuNhap)}
            </span>
            <span className={`rounded px-1.5 py-0.5 text-xs ${rating.badge}`}>{rating.label}</span>
          </div>
        );
      },
    },
    {
      key: 'diemRuiRo',
      title: 'Điểm rủi ro',
      align: 'center' as const,
      render: (r: AppraisalRow) => (
        <span className={`font-mono font-medium tabular-nums ${getRiskScoreClass(r.diemRuiRo)}`}>
          {r.diemRuiRo}
        </span>
      ),
    },
    {
      key: 'khuyenNgh',
      title: 'Khuyến nghị',
      render: (r: AppraisalRow) => {
        if (!r.khuyenNgh) return <span className="text-slate-400">—</span>;
        const label: Record<string, string> = {
          DE_NGHI_DUYET: 'Đề nghị duyệt',
          DE_NGHI_TU_CHOI: 'Đề nghị từ chối',
          CAN_BO_SUNG: 'Cần bổ sung',
          CHUYEN_HOI_DONG_RUI_RO: 'Chuyển hội đồng',
        };
        const color =
          r.khuyenNgh === 'DE_NGHI_DUYET'
            ? ('green' as const)
            : r.khuyenNgh === 'DE_NGHI_TU_CHOI'
              ? ('red' as const)
              : ('yellow' as const);
        return <StatusBadge status={r.khuyenNgh} label={label[r.khuyenNgh] ?? r.khuyenNgh} color={color} />;
      },
    },
    {
      key: 'tenCanBoThamDinh',
      title: 'Cán bộ thẩm định',
      render: (r: AppraisalRow) => r.tenCanBoThamDinh || <span className="text-slate-400">—</span>,
    },
    { key: 'ngayThamDinh', title: 'Ngày thẩm định', render: (r: AppraisalRow) => formatDate(r.ngayThamDinh) },
  ];

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center text-sm text-slate-500">
        <RefreshCw size={16} className="mr-2 animate-spin text-jade-600" />
        Đang tải hàng chờ và kết quả thẩm định...
      </div>
    );
  }

  const anyError = !!(listError || pendingError);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Rủi ro tín dụng"
        eyebrowIcon={<Scale size={15} />}
        title="Thẩm định tín dụng"
        subtitle="Đánh giá khả năng tài chính, tài sản bảo đảm và CIC trước khi chuyển phê duyệt."
        actions={
          <span className="inline-flex items-center gap-2 rounded-control border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">
            <Clock3 size={15} /> {pendingLoans.length} hồ sơ cần thẩm định
          </span>
        }
      />

      <section aria-label="Chỉ số thẩm định" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Chờ thẩm định" value={pendingLoans.length} hint="Hồ sơ sẵn sàng đánh giá" icon={<Clock3 size={15} />} variant="amber" />
        <StatTile label="Đã thẩm định" value={appraisals.length} hint="Kết quả ghi nhận" icon={<CheckCircle2 size={15} />} variant="success" animateDelayMs={40} />
        <StatTile label="Rủi ro cao / từ chối" value={highRiskCount} hint="Trong các kết quả hiện tại" icon={<ShieldAlert size={15} />} variant={highRiskCount > 0 ? 'danger' : 'neutral'} animateDelayMs={80} />
        <StatTile label="Chỉ số DTI theo dõi" value={tyLeNoThuNhap !== null ? formatPercent(tyLeNoThuNhap) : '—'} hint="Tự động khi mở hồ sơ" icon={<Scale size={15} />} variant="navy" animateDelayMs={120} />
      </section>

      {anyError && (
        <div role="alert" className="flex flex-col items-center justify-center rounded-panel border border-red-200 bg-red-50 px-5 py-10 text-center">
          <p className="text-sm font-semibold text-[#8f1d14]">{listError || pendingError}</p>
          <button type="button" onClick={reload} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-md bg-[#b42318] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#8f1d14]">
            <RefreshCw size={15} /> Thử lại
          </button>
        </div>
      )}

      {/* Pending queue */}
      {pendingLoans.length > 0 ? (
        <SectionCard
          title="Hồ sơ chờ thẩm định"
          description="Rà soát các hồ sơ đã đủ điều kiện để đánh giá rủi ro"
          meta={<span className="rounded-control bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900 tabular-nums">{pendingLoans.length}</span>}
          className="border-amber-200/70 bg-amber-50/40"
        >
          <div className="grid grid-cols-1 gap-3 p-5 md:grid-cols-2 lg:grid-cols-3">
            {pendingLoans.map((loan) => (
              <div key={loan.maHoSo} className="rounded-lg border border-[#e3eaf2] bg-white p-4 transition-[border-color,box-shadow] motion-transition hover:border-amber-300">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono text-xs text-jade-700">{loan.maHoSoHienThi}</p>
                    <p className="mt-0.5 truncate text-sm font-medium text-slate-900">{loan.tenKhachHang}</p>
                    <p className="truncate text-xs text-slate-500">{loan.tenSanPham}</p>
                  </div>
                  <FileText size={16} className="shrink-0 text-slate-400" />
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-2 text-[13px]">
                  <div>
                    <dt className="text-xs text-slate-500">Số tiền</dt>
                    <dd className="font-medium tabular-nums text-slate-800">{formatCurrency(loan.soTienDeNghi)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Kỳ hạn</dt>
                    <dd className="font-medium tabular-nums text-slate-800">{loan.kyHanThang} tháng</dd>
                  </div>
                </dl>
                <div className="mt-3 flex justify-end">
                  <Button size="sm" variant="outline" onClick={() => handleNewAppraisal(loan)} leftIcon={<ShieldCheck size={14} />}>
                    Thẩm định
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      ) : (
        !anyError && (
          <SectionCard title="Hồ sơ chờ thẩm định" description="Không có hồ sơ nào sẵn sàng để đánh giá ngay lúc này">
            <div className="flex flex-col items-center justify-center px-5 py-10 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-500">
                <CheckCircle2 size={20} />
              </div>
              <p className="mt-3 text-sm font-medium text-slate-700">Không còn hồ sơ chờ thẩm định</p>
              <p className="mt-1 text-xs text-slate-400">Các hồ sơ mới đủ điều kiện sẽ xuất hiện tại đây.</p>
            </div>
          </SectionCard>
        )
      )}

      {/* History table */}
      <SectionCard
        title="Kết quả thẩm định"
        description="Lịch sử đánh giá tín dụng đã hoàn tất"
        meta={<span className="text-xs font-medium text-slate-400">{appraisals.length} kết quả</span>}
      >
        <Table columns={columns} data={appraisals} emptyText="Chưa có kết quả thẩm định" emptyDescription="Tạo thẩm định từ hàng chờ để ghi nhận kết quả đầu tiên." />
      </SectionCard>

      {/* Appraisal modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Thẩm định tín dụng"
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Hủy</Button>
            <Button loading={saving} onClick={handleSubmit}>Lưu kết quả</Button>
          </>
        }
      >
        {saveError && (
          <div role="alert" className="mb-4 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" />
            <span>{saveError}</span>
          </div>
        )}

        {selectedLoan && (
          <div className="mb-4 rounded-lg border border-jade-200 bg-jade-50 p-3">
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-jade-800">
              <User size={15} /> {selectedLoan.maHoSoHienThi} · {selectedLoan.tenKhachHang}
            </div>
            <div className="grid grid-cols-2 gap-3 text-[13px] sm:grid-cols-4">
              <div>
                <p className="text-xs text-slate-500">Số tiền đề nghị</p>
                <p className="font-semibold tabular-nums text-emerald-700">{formatCurrency(selectedLoan.soTienDeNghi)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Kỳ hạn</p>
                <p className="font-medium tabular-nums text-slate-800">{selectedLoan.kyHanThang} tháng</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Sản phẩm</p>
                <p className="truncate font-medium text-slate-800" title={selectedLoan.tenSanPham}>{selectedLoan.tenSanPham}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Cán bộ tạo</p>
                <p className="truncate font-medium text-slate-800" title={selectedLoan.tenCanBo}>{selectedLoan.tenCanBo}</p>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          {/* Nhóm 1: khả năng tài chính */}
          <div className="col-span-2">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">Khả năng tài chính</p>
          </div>
          <Input
            label="Thu nhập xác minh (tháng)"
            type="number"
            min={0}
            value={formData.thuNhapXacMinh || 0}
            onChange={(e) => { clearFieldError('thuNhapXacMinh'); setFormData({ ...formData, thuNhapXacMinh: Number(e.target.value) }); }}
            error={fieldErrors.thuNhapXacMinh}
          />
          <Input
            label="Chi phí hàng tháng"
            type="number"
            min={0}
            value={formData.chiPhiHangThang || 0}
            onChange={(e) => { clearFieldError('chiPhiHangThang'); setFormData({ ...formData, chiPhiHangThang: Number(e.target.value) }); }}
            error={fieldErrors.chiPhiHangThang}
          />

          {tyLeNoThuNhap !== null && (() => {
            const rating = getTyLeRating(tyLeNoThuNhap);
            return (
              <div className={`col-span-2 rounded-lg border p-3 ${rating.panel}`}>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-1.5 text-xs text-slate-600">
                      <Scale size={13} /> Tỷ lệ nợ / thu nhập (tự động)
                    </p>
                    <p className={`mt-1 text-2xl font-bold tabular-nums ${rating.panelText}`}>{formatPercent(tyLeNoThuNhap)}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      = {formatCurrency(selectedLoan?.soTienDeNghi || 0)} / ({formatCurrency(formData.thuNhapXacMinh || 0)} × 12 tháng)
                    </p>
                  </div>
                  <div className={`rounded-md px-3 py-2 text-sm font-medium ${rating.panelBadge}`}>{rating.label}</div>
                </div>
              </div>
            );
          })()}

          {/* Nhóm 2: điểm thành phần */}
          <div className="col-span-2 mt-2">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">Điểm thành phần (0–100)</p>
          </div>
          <Input label="Điểm thu nhập" type="number" min={0} max={100} value={formData.diemThuNhap || 0}
            onChange={(e) => { clearFieldError('diemThuNhap'); setFormData({ ...formData, diemThuNhap: Number(e.target.value) }); }}
            error={fieldErrors.diemThuNhap} />
          <Input label="Điểm TSBĐ" type="number" min={0} max={100} value={formData.diemTaiSanBaoDam || 0}
            onChange={(e) => { clearFieldError('diemTaiSanBaoDam'); setFormData({ ...formData, diemTaiSanBaoDam: Number(e.target.value) }); }}
            error={fieldErrors.diemTaiSanBaoDam} />
          <Input label="Điểm CIC" type="number" min={0} max={100} value={formData.diemCic || 0}
            onChange={(e) => { clearFieldError('diemCic'); setFormData({ ...formData, diemCic: Number(e.target.value) }); }}
            error={fieldErrors.diemCic} />
          <Input label="Điểm rủi ro tổng hợp" type="number" min={0} max={100} value={formData.diemRuiRo}
            onChange={(e) => { clearFieldError('diemRuiRo'); setFormData({ ...formData, diemRuiRo: Number(e.target.value) }); }}
            error={fieldErrors.diemRuiRo} />

          {/* Nhóm 3: kết luận */}
          <div className="col-span-2 mt-2">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">Kết luận</p>
          </div>
          <Select
            label="Khuyến nghị"
            value={formData.khuyenNgh || ''}
            onChange={(value) => { clearFieldError('khuyenNgh'); setFormData({ ...formData, khuyenNgh: value as CreateThamDinhDTO['khuyenNgh'] }); }}
            options={[
              { value: 'DE_NGHI_DUYET', label: 'Đề nghị duyệt' },
              { value: 'DE_NGHI_TU_CHOI', label: 'Đề nghị từ chối' },
              { value: 'CAN_BO_SUNG', label: 'Cần bổ sung' },
              { value: 'CHUYEN_HOI_DONG_RUI_RO', label: 'Chuyển hội đồng rủi ro' },
            ]}
            error={fieldErrors.khuyenNgh}
            className="col-span-2"
          />
          <Input
            label={GHI_CHU_BAT_BUOC.includes(formData.khuyenNgh ?? '') ? 'Ghi chú (bắt buộc)' : 'Ghi chú'}
            value={formData.ghiChu || ''}
            onChange={(e) => { clearFieldError('ghiChu'); setFormData({ ...formData, ghiChu: e.target.value }); }}
            className="col-span-2"
            error={fieldErrors.ghiChu}
          />
        </div>
      </Modal>
    </div>
  );
};

export default AppraisalList;
