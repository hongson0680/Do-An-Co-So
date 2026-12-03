import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle, CheckCircle2, ChevronRight, Clock3, CreditCard,
  Eye, FileText, Plus, RefreshCw, Wallet, X,
} from 'lucide-react';
import { hopDongApi, HopDongVay } from '../../../api/hopdong.api';
import { hoSoVayApi, HoSoVay } from '../../../api/hosovay.api';
import { thanhToanApi } from '../../../api/thanhtoan.api';
import { exportApi } from '../../../api/export.api';
import Table from '../../../components/common/Table';
import Button from '../../../components/common/Button';
import Input from '../../../components/common/Input';
import Select from '../../../components/common/Select';
import Modal from '../../../components/common/Modal';
import StatusBadge from '../../../components/common/StatusBadge';
import ExportButton from '../../../components/common/ExportButton';
import PageHeader from '../../../components/common/PageHeader';
import SectionCard from '../../../components/common/SectionCard';
import StatTile from '../../../components/common/StatTile';
import FilterBar from '../../../components/common/FilterBar';
import { formatCurrency, formatDate } from '../../../utils/formatters';
import { TRANG_THAI_HOP_DONG } from '../../../utils/constants';
import { PERM } from '../../../utils/permissions';
import { usePermission } from '../../../hooks/usePermission';

interface ContractFormData {
  maHoSo: number;
  ngayBatDau: string;
  ngayDaoHan: string;
  ghiChu?: string;
}

interface ContractRow extends HopDongVay {
  maHoSoHienThi?: string;
}

interface LichTraNoItem {
  maLichTraNo: number;
  maHopDong: number;
  kyThanhToan: number;
  ngayDenHan: string;
  gocPhaiTra: number;
  laiPhaiTra: number;
  phiPhat: number;
  trangThai: string;
}

type FormErrors = Partial<Record<'maHoSo' | 'ngayBatDau' | 'ngayDaoHan', string>>;
type PaymentErrors = Partial<Record<'soTienApGoc' | 'soTienApLai' | 'soTienApPhi' | 'ngayThanhToan', string>>;

const getStatusConfig = (status: string) => {
  const config = TRANG_THAI_HOP_DONG[status as keyof typeof TRANG_THAI_HOP_DONG];
  return { label: config?.label || status || 'Không xác định', color: (config?.color || 'gray') as 'blue' | 'green' | 'yellow' | 'red' | 'purple' | 'gray' | 'cyan' | 'teal' | 'orange' | 'emerald' };
};

const getPaymentStatusConfig = (status: string) => {
  switch (status) {
    case 'DA_THANH_TOAN': return { label: 'Đã thanh toán', color: 'green' as const };
    case 'THANH_TOAN_MOT_PHAN': return { label: 'Thanh toán 1 phần', color: 'blue' as const };
    case 'TRE_HAN': return { label: 'Trễ hạn', color: 'red' as const };
    default: return { label: 'Chưa thanh toán', color: 'yellow' as const };
  }
};

const getMaturityState = (date: string, disbursed?: string) => {
  if (!disbursed) return { label: 'Chưa giải ngân', color: 'yellow' as const };
  const days = Math.ceil((new Date(date).getTime() - Date.now()) / 86400000);
  if (days < 0) return { label: 'Đã đáo hạn', color: 'red' as const };
  if (days <= 30) return { label: `Còn ${days} ngày`, color: 'yellow' as const };
  return { label: formatDate(date), color: 'gray' as const };
};

const ContractList = () => {
  const { can } = usePermission();
  const [searchParams, setSearchParams] = useSearchParams();
  const [contracts, setContracts] = useState<ContractRow[]>([]);
  const [approvedLoans, setApprovedLoans] = useState<HoSoVay[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [loanLoading, setLoanLoading] = useState(true);
  const [loanError, setLoanError] = useState('');

  const [filterStatus, setFilterStatus] = useState('');
  const [search, setSearch] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [formData, setFormData] = useState<ContractFormData>({ maHoSo: 0, ngayBatDau: '', ngayDaoHan: '', ghiChu: '' });
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const [createError, setCreateError] = useState('');

  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState<ContractRow | null>(null);
  const [lichTraNo, setLichTraNo] = useState<LichTraNoItem[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  const [disbursementTarget, setDisbursementTarget] = useState<ContractRow | null>(null);
  const [disbursing, setDisbursing] = useState(false);
  const [disbursementError, setDisbursementError] = useState('');

  const [paymentOpen, setPaymentOpen] = useState(false);
  const [payingSchedule, setPayingSchedule] = useState<LichTraNoItem | null>(null);
  const [paymentSaving, setPaymentSaving] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [paymentErrors, setPaymentErrors] = useState<PaymentErrors>({});
  const [paymentForm, setPaymentForm] = useState({
    soTienApGoc: 0,
    soTienApLai: 0,
    soTienApPhi: 0,
    ngayThanhToan: new Date().toISOString().split('T')[0],
    phuongThucThanhToan: 'TIEN_MAT',
    ghiChu: '',
  });

  const loadContracts = async () => {
    setLoading(true);
    setListError('');
    try {
      const response = await hopDongApi.getAll({ pageSize: 500 });
      setContracts(response.data.items as ContractRow[]);
    } catch (err) {
      console.error('Failed to load contracts:', err);
      setListError('Không thể tải danh sách hợp đồng. Kiểm tra kết nối và thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const loadApprovedLoans = async () => {
    setLoanLoading(true);
    setLoanError('');
    try {
      const response = await hoSoVayApi.getAll({ pageSize: 500, trangThai: 'DA_PHE_DUYET' });
      setApprovedLoans(response.data.items);
    } catch (err) {
      console.error('Failed to load approved loans:', err);
      setLoanError('Không thể tải hồ sơ đã phê duyệt.');
    } finally {
      setLoanLoading(false);
    }
  };

  useEffect(() => {
    void Promise.allSettled([loadContracts(), loadApprovedLoans()]);
  }, []);

  useEffect(() => {
    const id = Number(searchParams.get('maHopDong'));
    if (!id) return;
    const openDeepLink = async () => {
      try {
        const response = await hopDongApi.getById(id);
        await handleViewDetail(response.data as ContractRow);
      } catch (err) {
        console.error('Không mở được hợp đồng từ deep-link:', err);
      }
    };
    void openDeepLink();
    searchParams.delete('maHopDong');
    setSearchParams(searchParams, { replace: true });
    // Chỉ xử lý deep-link một lần khi trang được mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!detailOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDetailOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [detailOpen]);

  const filteredContracts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contracts.filter((contract) => {
      if (filterStatus && contract.trangThai !== filterStatus) return false;
      if (!q) return true;
      return [contract.soHopDong, contract.maHoSoHienThi, String(contract.maHoSo)]
        .some((value) => String(value || '').toLowerCase().includes(q));
    });
  }, [contracts, filterStatus, search]);

  const stats = useMemo(() => ({
    total: filteredContracts.length,
    active: filteredContracts.filter((c) => c.trangThai === 'HOAT_DONG').length,
    pendingDisbursement: filteredContracts.filter((c) => !c.ngayGiaiNgan).length,
    overdue: filteredContracts.filter((c) => ['QUA_HAN', 'QUA_HAN_30', 'QUA_HAN_60'].includes(c.trangThai)).length,
    principal: filteredContracts.reduce((sum, c) => sum + (c.tienGoc || 0), 0),
    receivable: filteredContracts.reduce((sum, c) => sum + (c.tongPhaiTra || 0), 0),
  }), [filteredContracts]);

  const openCreate = () => {
    setFormData({ maHoSo: 0, ngayBatDau: '', ngayDaoHan: '', ghiChu: '' });
    setFormErrors({});
    setCreateError('');
    setCreateOpen(true);
  };

  const validateContractForm = () => {
    const errors: FormErrors = {};
    if (!formData.maHoSo) errors.maHoSo = 'Vui lòng chọn hồ sơ đã phê duyệt.';
    if (!formData.ngayBatDau) errors.ngayBatDau = 'Vui lòng chọn ngày bắt đầu.';
    if (!formData.ngayDaoHan) errors.ngayDaoHan = 'Vui lòng chọn ngày đáo hạn.';
    if (formData.ngayBatDau && formData.ngayDaoHan && formData.ngayDaoHan <= formData.ngayBatDau) errors.ngayDaoHan = 'Ngày đáo hạn phải sau ngày bắt đầu.';
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSave = async () => {
    if (!validateContractForm()) return;
    setSaving(true);
    setCreateError('');
    try {
      await hopDongApi.create(formData);
      setCreateOpen(false);
      await Promise.all([loadContracts(), loadApprovedLoans()]);
    } catch (err: unknown) {
      const responseError = err as { response?: { data?: { message?: string } } };
      setCreateError(responseError.response?.data?.message || 'Không thể tạo hợp đồng. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  const handleViewDetail = async (contract: ContractRow) => {
    setSelectedDetail(contract);
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailError('');
    setLichTraNo([]);
    try {
      const response = await hopDongApi.getLichTraNo(contract.maHopDong);
      setLichTraNo(response.data as LichTraNoItem[]);
    } catch (err) {
      console.error('Failed to load repayment schedule:', err);
      setDetailError('Không thể tải lịch trả nợ. Vui lòng thử lại.');
    } finally {
      setDetailLoading(false);
    }
  };

  const reloadSchedule = async () => {
    if (!selectedDetail) return;
    setDetailLoading(true);
    setDetailError('');
    try {
      const response = await hopDongApi.getLichTraNo(selectedDetail.maHopDong);
      setLichTraNo(response.data as LichTraNoItem[]);
    } catch (err) {
      setDetailError('Không thể tải lịch trả nợ. Vui lòng thử lại.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleDisbursement = async () => {
    if (!disbursementTarget) return;
    setDisbursing(true);
    setDisbursementError('');
    try {
      await hopDongApi.giaiNgan(disbursementTarget.maHopDong);
      const updated = { ...disbursementTarget, ngayGiaiNgan: new Date().toISOString(), trangThai: 'HOAT_DONG' as const };
      setContracts((prev) => prev.map((contract) => contract.maHopDong === updated.maHopDong ? updated : contract));
      if (selectedDetail?.maHopDong === updated.maHopDong) setSelectedDetail(updated);
      setDisbursementTarget(null);
      await loadContracts();
    } catch (err: unknown) {
      const responseError = err as { response?: { data?: { message?: string } } };
      setDisbursementError(responseError.response?.data?.message || 'Không thể giải ngân hợp đồng. Vui lòng thử lại.');
    } finally {
      setDisbursing(false);
    }
  };

  const openPayment = (item: LichTraNoItem) => {
    if (!selectedDetail) return;
    setPayingSchedule(item);
    setPaymentErrors({});
    setPaymentError('');
    setPaymentForm({
      soTienApGoc: item.gocPhaiTra,
      soTienApLai: item.laiPhaiTra,
      soTienApPhi: item.phiPhat || 0,
      ngayThanhToan: new Date().toISOString().split('T')[0],
      phuongThucThanhToan: 'TIEN_MAT',
      ghiChu: '',
    });
    setPaymentOpen(true);
  };

  const validatePayment = () => {
    const errors: PaymentErrors = {};
    if (paymentForm.soTienApGoc < 0) errors.soTienApGoc = 'Số tiền không được âm.';
    if (paymentForm.soTienApLai < 0) errors.soTienApLai = 'Số tiền không được âm.';
    if (paymentForm.soTienApPhi < 0) errors.soTienApPhi = 'Số tiền không được âm.';
    if (!paymentForm.ngayThanhToan) errors.ngayThanhToan = 'Vui lòng chọn ngày thanh toán.';
    if (paymentForm.soTienApGoc + paymentForm.soTienApLai + paymentForm.soTienApPhi <= 0) errors.soTienApGoc = 'Tổng tiền thanh toán phải lớn hơn 0.';
    setPaymentErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const submitPayment = async () => {
    if (!selectedDetail || !payingSchedule || !validatePayment()) return;
    setPaymentSaving(true);
    setPaymentError('');
    try {
      const total = paymentForm.soTienApGoc + paymentForm.soTienApLai + paymentForm.soTienApPhi;
      await thanhToanApi.create({
        maLichTraNo: payingSchedule.maLichTraNo,
        maHopDong: selectedDetail.maHopDong,
        maHoSo: selectedDetail.maHoSo,
        soTienDaTra: total,
        soTienApGoc: paymentForm.soTienApGoc,
        soTienApLai: paymentForm.soTienApLai,
        soTienApPhi: paymentForm.soTienApPhi,
        ngayThanhToan: paymentForm.ngayThanhToan,
        phuongThucThanhToan: paymentForm.phuongThucThanhToan,
        ghiChu: paymentForm.ghiChu || undefined,
      });
      setPaymentOpen(false);
      await Promise.all([reloadSchedule(), loadContracts()]);
    } catch (err: unknown) {
      const responseError = err as { response?: { data?: { message?: string } } };
      setPaymentError(responseError.response?.data?.message || 'Không thể lưu thanh toán. Vui lòng thử lại.');
    } finally {
      setPaymentSaving(false);
    }
  };

  const columns = [
    {
      key: 'soHopDong',
      title: 'Hợp đồng',
      render: (r: ContractRow) => <div><p className="font-medium text-jade-700">{r.soHopDong || 'Chưa có số'}</p><p className="mt-0.5 text-xs text-slate-500">{r.maHoSoHienThi || `HS#${r.maHoSo}`}</p></div>,
    },
    { key: 'tienGoc', title: 'Tiền gốc', align: 'right' as const, render: (r: ContractRow) => <span className="font-semibold tabular-nums">{formatCurrency(r.tienGoc || 0)}</span> },
    { key: 'laiSuat', title: 'Lãi suất', align: 'center' as const, render: (r: ContractRow) => <span className="font-mono tabular-nums">{((r.laiSuat || 0) * 100).toFixed(2)}%</span> },
    { key: 'ngayDaoHan', title: 'Đáo hạn', render: (r: ContractRow) => { const state = getMaturityState(r.ngayDaoHan, r.ngayGiaiNgan); return <div><StatusBadge status={state.label} label={state.label} color={state.color} size="sm" />{state.label !== 'Chưa giải ngân' && <p className="mt-1 text-xs text-slate-500">{formatDate(r.ngayDaoHan)}</p>}</div>; } },
    { key: 'trangThai', title: 'Trạng thái', render: (r: ContractRow) => { const config = getStatusConfig(r.trangThai); return <StatusBadge status={r.trangThai} label={config.label} color={config.color} />; } },
    { key: 'actions', title: '', width: '160px', render: (r: ContractRow) => <div className="flex items-center justify-end gap-2">{!r.ngayGiaiNgan && r.trangThai === 'HOAT_DONG' && can(PERM.DISBURSE) && <Button size="sm" onClick={(event) => { event.stopPropagation(); setDisbursementError(''); setDisbursementTarget(r); }}>Giải ngân</Button>}<button type="button" onClick={(event) => { event.stopPropagation(); void handleViewDetail(r); }} className="rounded-md p-1.5 text-jade-700 hover:bg-slate-100" title="Xem chi tiết" aria-label="Xem chi tiết hợp đồng"><Eye size={16} /></button></div> },
  ];

  const scheduleTotals = useMemo(() => ({
    principal: lichTraNo.reduce((sum, item) => sum + item.gocPhaiTra, 0),
    interest: lichTraNo.reduce((sum, item) => sum + item.laiPhaiTra, 0),
    fees: lichTraNo.reduce((sum, item) => sum + (item.phiPhat || 0), 0),
  }), [lichTraNo]);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Servicing · Danh mục tín dụng" eyebrowIcon={<Wallet size={15} />} title="Hợp đồng vay" subtitle="Theo dõi hiệu lực, giải ngân và lịch trả nợ của danh mục hợp đồng." actions={<><ExportButton label="HĐ" onExport={(format) => exportApi.exportHopDong({ format })} />{can(PERM.CREATE_CONTRACT) && <Button leftIcon={<Plus size={18} />} onClick={openCreate}>Tạo hợp đồng</Button>}</>} />

      <section aria-label="Chỉ số hợp đồng" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Tổng hợp đồng" value={stats.total} hint="Theo bộ lọc hiện tại" icon={<FileText size={15} />} />
        <StatTile label="Đang hoạt động" value={stats.active} hint="Hợp đồng đã ghi nhận" icon={<CheckCircle2 size={15} />} variant="success" animateDelayMs={40} />
        <StatTile label="Chưa giải ngân" value={stats.pendingDisbursement} hint="Cần xử lý tiếp" icon={<Clock3 size={15} />} variant={stats.pendingDisbursement > 0 ? 'amber' : 'neutral'} animateDelayMs={80} />
        <StatTile label="Quá hạn" value={stats.overdue} hint={`Gốc danh mục ${formatCurrency(stats.principal)}`} icon={<AlertTriangle size={15} />} variant={stats.overdue > 0 ? 'danger' : 'navy'} animateDelayMs={120} />
      </section>

      <FilterBar eyebrow="Tìm kiếm & lọc hợp đồng">
        <div className="grid min-w-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
          <Input label="Tìm hợp đồng / hồ sơ" placeholder="Nhập số HĐ hoặc mã HS" value={search} onChange={(event) => setSearch(event.target.value)} />
          <Select label="Trạng thái" value={filterStatus} onChange={(value) => setFilterStatus(String(value))} options={[{ value: '', label: 'Tất cả trạng thái' }, ...Object.entries(TRANG_THAI_HOP_DONG).map(([value, config]) => ({ value, label: config.label }))]} />
        </div>
        {(search || filterStatus) && <button type="button" onClick={() => { setSearch(''); setFilterStatus(''); }} className="inline-flex min-h-10 items-center gap-2 rounded-md px-3 text-sm font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-900"><X size={15} />Xóa lọc</button>}
      </FilterBar>

      {listError ? <div role="alert" className="flex flex-col items-center justify-center rounded-panel border border-red-200 bg-red-50 px-5 py-14 text-center"><p className="text-sm font-semibold text-[#8f1d14]">{listError}</p><button type="button" onClick={() => void loadContracts()} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-md bg-[#b42318] px-4 text-sm font-semibold text-white hover:bg-[#8f1d14]"><RefreshCw size={15} />Thử lại</button></div> : <SectionCard title="Danh mục hợp đồng" description={`${filteredContracts.length} hợp đồng theo bộ lọc`} meta={<span className="text-xs font-medium tabular-nums text-slate-500">Tổng phải trả: {formatCurrency(stats.receivable)}</span>}><Table columns={columns} data={filteredContracts} loading={loading} emptyText="Chưa có hợp đồng" emptyDescription="Tạo hợp đồng từ hồ sơ đã phê duyệt hoặc thử thay đổi bộ lọc." onRowClick={(contract) => void handleViewDetail(contract)} /></SectionCard>}

      <Modal open={createOpen} onClose={() => !saving && setCreateOpen(false)} title="Tạo hợp đồng vay" size="md" footer={<><Button variant="outline" onClick={() => setCreateOpen(false)} disabled={saving}>Hủy</Button><Button loading={saving} onClick={handleSave} rightIcon={<ChevronRight size={15} />}>Lưu hợp đồng</Button></>}>
        <div className="space-y-4">
          {createError && <div role="alert" className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"><AlertTriangle size={16} className="mt-0.5 shrink-0" />{createError}</div>}
          <div><p className="mb-2 text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">Hồ sơ đã phê duyệt</p><Select label="Hồ sơ vay" value={formData.maHoSo} onChange={(value) => { setFormErrors((prev) => ({ ...prev, maHoSo: undefined })); setFormData({ ...formData, maHoSo: Number(value) }); }} options={approvedLoans.map((loan) => ({ value: loan.maHoSo, label: `${loan.maHoSoHienThi} · ${loan.tenKhachHang} · ${formatCurrency(loan.soTienDeNghi)}` }))} placeholder={loanLoading ? 'Đang tải hồ sơ...' : loanError ? 'Không tải được hồ sơ' : 'Chọn hồ sơ'} disabled={loanLoading || approvedLoans.length === 0} error={formErrors.maHoSo} />{loanError && <p className="mt-1.5 text-xs text-red-700">{loanError} <button type="button" onClick={() => void loadApprovedLoans()} className="font-semibold underline">Thử lại</button></p>}{!loanLoading && !loanError && approvedLoans.length === 0 && <p className="mt-1.5 text-xs text-slate-500">Chưa có hồ sơ ở trạng thái đã phê duyệt.</p>}</div>
          <div className="grid grid-cols-2 gap-4"><Input label="Ngày bắt đầu" type="date" value={formData.ngayBatDau} onChange={(event) => { setFormErrors((prev) => ({ ...prev, ngayBatDau: undefined })); setFormData({ ...formData, ngayBatDau: event.target.value }); }} error={formErrors.ngayBatDau} /><Input label="Ngày đáo hạn" type="date" value={formData.ngayDaoHan} onChange={(event) => { setFormErrors((prev) => ({ ...prev, ngayDaoHan: undefined })); setFormData({ ...formData, ngayDaoHan: event.target.value }); }} error={formErrors.ngayDaoHan} /></div>
          <Input label="Ghi chú" value={formData.ghiChu || ''} onChange={(event) => setFormData({ ...formData, ghiChu: event.target.value })} helperText="Ngày đáo hạn phải sau ngày bắt đầu theo quy tắc backend." />
        </div>
      </Modal>

      <Modal open={disbursementTarget !== null} onClose={() => !disbursing && setDisbursementTarget(null)} title="Xác nhận giải ngân" size="md" footer={<><Button variant="outline" onClick={() => setDisbursementTarget(null)} disabled={disbursing}>Hủy</Button><Button loading={disbursing} onClick={() => void handleDisbursement()} leftIcon={<Wallet size={15} />}>Xác nhận giải ngân</Button></>}>
        {disbursementTarget && <div className="space-y-4">{disbursementError && <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{disbursementError}</div>}<div className="rounded-lg border border-amber-200 bg-amber-50 p-4"><p className="text-sm font-semibold text-amber-950">Kiểm tra trước khi giải ngân</p><dl className="mt-3 grid grid-cols-2 gap-3 text-sm"><div><dt className="text-xs text-amber-800">Số hợp đồng</dt><dd className="mt-0.5 font-semibold text-slate-900">{disbursementTarget.soHopDong}</dd></div><div><dt className="text-xs text-amber-800">Hồ sơ liên kết</dt><dd className="mt-0.5 font-semibold text-slate-900">{disbursementTarget.maHoSoHienThi || `HS#${disbursementTarget.maHoSo}`}</dd></div><div className="col-span-2"><dt className="text-xs text-amber-800">Số tiền giải ngân</dt><dd className="mt-0.5 text-lg font-bold tabular-nums text-emerald-700">{formatCurrency(disbursementTarget.tienGoc)}</dd></div></dl></div><p className="text-sm leading-6 text-slate-600">Thao tác này sẽ ghi nhận ngày giải ngân và chuyển hồ sơ vay sang trạng thái đã giải ngân.</p></div>}
      </Modal>

      <Modal open={paymentOpen} onClose={() => !paymentSaving && setPaymentOpen(false)} title="Tạo thanh toán" size="md" footer={<><Button variant="outline" onClick={() => setPaymentOpen(false)} disabled={paymentSaving}>Hủy</Button><Button loading={paymentSaving} onClick={() => void submitPayment()}>Lưu thanh toán</Button></>}>
        {payingSchedule && selectedDetail && <div className="space-y-4">{paymentError && <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{paymentError}</div>}<div className="rounded-lg border border-jade-200 bg-jade-50/60 p-4 text-sm"><div className="flex justify-between"><span className="text-slate-600">Hợp đồng</span><strong className="text-jade-700">{selectedDetail.soHopDong}</strong></div><div className="mt-1 flex justify-between"><span className="text-slate-600">Kỳ {payingSchedule.kyThanhToan} · Đến hạn</span><strong>{formatDate(payingSchedule.ngayDenHan)}</strong></div><div className="mt-2 flex justify-between border-t border-jade-200 pt-2"><span className="text-slate-600">Theo lịch</span><strong className="tabular-nums text-jade-700">{formatCurrency(payingSchedule.gocPhaiTra + payingSchedule.laiPhaiTra + (payingSchedule.phiPhat || 0))}</strong></div></div><div className="grid grid-cols-2 gap-4"><Input label="Áp gốc" type="number" min={0} value={paymentForm.soTienApGoc} onChange={(event) => setPaymentForm({ ...paymentForm, soTienApGoc: Number(event.target.value) })} error={paymentErrors.soTienApGoc} /><Input label="Áp lãi" type="number" min={0} value={paymentForm.soTienApLai} onChange={(event) => setPaymentForm({ ...paymentForm, soTienApLai: Number(event.target.value) })} error={paymentErrors.soTienApLai} /><Input label="Phí phạt" type="number" min={0} value={paymentForm.soTienApPhi} onChange={(event) => setPaymentForm({ ...paymentForm, soTienApPhi: Number(event.target.value) })} error={paymentErrors.soTienApPhi} /><Input label="Ngày thanh toán" type="date" value={paymentForm.ngayThanhToan} onChange={(event) => setPaymentForm({ ...paymentForm, ngayThanhToan: event.target.value })} error={paymentErrors.ngayThanhToan} /><Select label="Phương thức" value={paymentForm.phuongThucThanhToan} onChange={(value) => setPaymentForm({ ...paymentForm, phuongThucThanhToan: String(value) })} options={[{ value: 'TIEN_MAT', label: 'Tiền mặt' }, { value: 'CHUYEN_KHOAN', label: 'Chuyển khoản' }, { value: 'THE', label: 'Thẻ' }]} className="col-span-2" /><Input label="Ghi chú" value={paymentForm.ghiChu} onChange={(event) => setPaymentForm({ ...paymentForm, ghiChu: event.target.value })} className="col-span-2" /></div><div className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-3 text-sm"><span className="text-slate-600">Tổng thanh toán</span><strong className="text-lg tabular-nums text-emerald-700">{formatCurrency(paymentForm.soTienApGoc + paymentForm.soTienApLai + paymentForm.soTienApPhi)}</strong></div></div>}
      </Modal>

      {detailOpen && selectedDetail && <div className="fixed inset-0 z-[60] flex justify-end"><button type="button" aria-label="Đóng hồ sơ hợp đồng" onClick={() => setDetailOpen(false)} className="absolute inset-0 bg-ink/55 motion-safe:animate-[backdrop-in_180ms_var(--ease-enter)]" /><aside role="dialog" aria-modal="true" aria-labelledby="contract-detail-title" className="relative flex h-full w-full max-w-[780px] flex-col border-l border-[#dfe6ee] bg-white shadow-menu motion-safe:animate-[drawer-in_300ms_var(--ease-enter)]"><div className="flex shrink-0 items-center justify-between border-b border-[#eef2f7] px-5 py-4 sm:px-6"><div><p className="text-xs font-medium text-jade-700">Contract servicing</p><h2 id="contract-detail-title" className="mt-1 text-base font-semibold text-slate-950">{selectedDetail.soHopDong}</h2></div><button type="button" aria-label="Đóng" onClick={() => setDetailOpen(false)} className="flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"><X size={18} /></button></div><div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6"><div className="rounded-panel bg-ink p-5 text-white"><div className="flex items-start justify-between gap-3"><div><p className="font-mono text-xs text-slate-400">{selectedDetail.maHoSoHienThi || `HS#${selectedDetail.maHoSo}`}</p><p className="mt-1 text-xl font-semibold">{formatCurrency(selectedDetail.tienGoc)}</p><p className="mt-1 text-xs text-slate-400">Tiền gốc · lãi suất {((selectedDetail.laiSuat || 0) * 100).toFixed(2)}%/năm</p></div><StatusBadge status={selectedDetail.trangThai} label={getStatusConfig(selectedDetail.trangThai).label} color={getStatusConfig(selectedDetail.trangThai).color} /></div><div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4"><div><p className="text-xs text-slate-400">Bắt đầu</p><p className="mt-1 text-sm font-medium">{formatDate(selectedDetail.ngayBatDau)}</p></div><div><p className="text-xs text-slate-400">Đáo hạn</p><p className="mt-1 text-sm font-medium">{formatDate(selectedDetail.ngayDaoHan)}</p></div><div><p className="text-xs text-slate-400">Giải ngân</p><p className="mt-1 text-sm font-medium">{selectedDetail.ngayGiaiNgan ? formatDate(selectedDetail.ngayGiaiNgan) : 'Chưa có'}</p></div><div><p className="text-xs text-slate-400">Tổng phải trả</p><p className="mt-1 text-sm font-medium text-jade-300">{selectedDetail.tongPhaiTra ? formatCurrency(selectedDetail.tongPhaiTra) : '—'}</p></div></div></div>{!selectedDetail.ngayGiaiNgan && selectedDetail.trangThai === 'HOAT_DONG' && can(PERM.DISBURSE) && <Button className="mt-4 w-full" onClick={() => { setDisbursementError(''); setDisbursementTarget(selectedDetail); }} leftIcon={<Wallet size={15} />}>Giải ngân hợp đồng</Button>}<section className="mt-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-jade-700">Repayment schedule</p><h3 className="mt-1 text-base font-semibold text-slate-950">Lịch trả nợ <span className="text-sm font-normal text-slate-500">({lichTraNo.length} kỳ)</span></h3></div>{lichTraNo.length > 0 && <ExportButton label="lịch trả nợ" size="sm" onExport={(format) => exportApi.exportLichTraNo(selectedDetail.maHopDong, format)} />}</div>{detailError && <div role="alert" className="mt-3 flex items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 px-3 py-3 text-sm text-red-800"><span>{detailError}</span><button type="button" onClick={() => void reloadSchedule()} className="font-semibold underline">Thử lại</button></div>}{detailLoading ? <div className="flex items-center justify-center py-12 text-sm text-slate-500"><RefreshCw size={16} className="mr-2 animate-spin text-jade-600" />Đang tải lịch trả nợ...</div> : lichTraNo.length === 0 ? <div className="mt-3 rounded-lg bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">Hợp đồng chưa có lịch trả nợ.</div> : <div className="mt-3 overflow-hidden rounded-lg border border-slate-200"><div className="max-h-[420px] overflow-auto"><table className="min-w-[680px] w-full divide-y divide-slate-200 text-sm"><thead className="sticky top-0 bg-slate-50"><tr><th className="px-3 py-2 text-left text-xs font-semibold text-slate-600">Kỳ</th><th className="px-3 py-2 text-left text-xs font-semibold text-slate-600">Đến hạn</th><th className="px-3 py-2 text-right text-xs font-semibold text-slate-600">Gốc</th><th className="px-3 py-2 text-right text-xs font-semibold text-slate-600">Lãi</th><th className="px-3 py-2 text-right text-xs font-semibold text-slate-600">Tổng</th><th className="px-3 py-2 text-center text-xs font-semibold text-slate-600">Trạng thái</th><th className="px-3 py-2 text-center text-xs font-semibold text-slate-600">Thao tác</th></tr></thead><tbody className="divide-y divide-slate-100 bg-white">{lichTraNo.map((item) => { const status = getPaymentStatusConfig(item.trangThai); return <tr key={item.maLichTraNo} className="hover:bg-slate-50"><td className="px-3 py-2 font-medium tabular-nums">Kỳ {item.kyThanhToan}</td><td className="px-3 py-2">{formatDate(item.ngayDenHan)}</td><td className="px-3 py-2 text-right tabular-nums">{formatCurrency(item.gocPhaiTra)}</td><td className="px-3 py-2 text-right tabular-nums text-amber-700">{formatCurrency(item.laiPhaiTra)}</td><td className="px-3 py-2 text-right font-semibold tabular-nums">{formatCurrency(item.gocPhaiTra + item.laiPhaiTra + (item.phiPhat || 0))}</td><td className="px-3 py-2 text-center"><StatusBadge status={item.trangThai} label={status.label} color={status.color} size="sm" /></td><td className="px-3 py-2 text-center">{item.trangThai !== 'DA_THANH_TOAN' && <button type="button" onClick={() => openPayment(item)} className="inline-flex items-center gap-1 rounded-md bg-jade-600 px-2 py-1 text-xs font-semibold text-white hover:bg-jade-700"><CreditCard size={12} />Thanh toán</button>}</td></tr>; })}</tbody></table></div></div>}</section>{lichTraNo.length > 0 && <div className="mt-4 grid grid-cols-3 gap-3 rounded-lg bg-slate-50 p-4 text-sm"><div><p className="text-xs text-slate-500">Tổng gốc</p><p className="mt-1 font-semibold tabular-nums">{formatCurrency(scheduleTotals.principal)}</p></div><div><p className="text-xs text-slate-500">Tổng lãi</p><p className="mt-1 font-semibold tabular-nums text-amber-700">{formatCurrency(scheduleTotals.interest)}</p></div><div><p className="text-xs text-slate-500">Phí phạt</p><p className="mt-1 font-semibold tabular-nums text-red-700">{formatCurrency(scheduleTotals.fees)}</p></div></div>}</div></aside></div>}
    </div>
  );
};

export default ContractList;
