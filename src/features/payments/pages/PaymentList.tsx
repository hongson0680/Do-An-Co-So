import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle, Banknote, CheckCircle2, ChevronRight, CreditCard,
  Eye, FileText, Filter, Receipt, RefreshCw, Search, Wallet,
} from 'lucide-react';
import PageHeader from '../../../components/common/PageHeader';
import SectionCard from '../../../components/common/SectionCard';
import StatTile from '../../../components/common/StatTile';
import FilterBar from '../../../components/common/FilterBar';
import { thanhToanApi, ThanhToan } from '../../../api/thanhtoan.api';
import { hopDongApi, HopDongVay } from '../../../api/hopdong.api';
import { exportApi } from '../../../api/export.api';
import Table, { Pagination } from '../../../components/common/Table';
import Button from '../../../components/common/Button';
import Modal from '../../../components/common/Modal';
import Input from '../../../components/common/Input';
import Select from '../../../components/common/Select';
import ExportButton from '../../../components/common/ExportButton';
import StatusBadge from '../../../components/common/StatusBadge';
import { formatCurrency, formatDateTime } from '../../../utils/formatters';
import { PERM } from '../../../utils/permissions';
import { usePermission } from '../../../hooks/usePermission';

interface ScheduleItem {
  maLichTraNo: number;
  maHopDong: number;
  kyThanhToan: number;
  ngayDenHan: string;
  gocPhaiTra: number;
  laiPhaiTra: number;
  phiPhat: number;
  trangThai: string;
}

interface ContractOption {
  maHopDong: number;
  soHopDong: string;
  maHoSo: number;
  maHoSoHienThi?: string;
  tienGoc?: number;
}

type PaymentErrors = Partial<Record<'contract' | 'schedule' | 'soTienApGoc' | 'soTienApLai' | 'soTienApPhi' | 'ngayThanhToan', string>>;

const formatChannel = (channel?: string) => {
  if (channel === 'TIEN_MAT') return { label: 'Tiền mặt', color: 'teal' as const, icon: <Banknote size={13} /> };
  if (channel === 'CHUYEN_KHOAN') return { label: 'Chuyển khoản', color: 'blue' as const, icon: <CreditCard size={13} /> };
  if (channel === 'THE') return { label: 'Thẻ', color: 'cyan' as const, icon: <CreditCard size={13} /> };
  return { label: channel || 'Chưa cập nhật', color: 'gray' as const, icon: <Wallet size={13} /> };
};

const PaymentList = () => {
  const navigate = useNavigate();
  const { can } = usePermission();
  const [payments, setPayments] = useState<ThanhToan[]>([]);
  const [contracts, setContracts] = useState<ContractOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [contractsLoading, setContractsLoading] = useState(true);
  const [contractsError, setContractsError] = useState('');

  const [filterTuNgay, setFilterTuNgay] = useState('');
  const [filterDenNgay, setFilterDenNgay] = useState('');
  const [filterKenh, setFilterKenh] = useState('');
  const [filterSearch, setFilterSearch] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [modalOpen, setModalOpen] = useState(false);
  const [formContractId, setFormContractId] = useState<number | ''>('');
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [loadingSchedules, setLoadingSchedules] = useState(false);
  const [scheduleError, setScheduleError] = useState('');
  const [formScheduleId, setFormScheduleId] = useState<number | ''>('');
  const [formData, setFormData] = useState({
    soTienApGoc: 0,
    soTienApLai: 0,
    soTienApPhi: 0,
    ngayThanhToan: new Date().toISOString().split('T')[0],
    phuongThucThanhToan: 'TIEN_MAT',
    ghiChu: '',
  });
  const [paymentErrors, setPaymentErrors] = useState<PaymentErrors>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<ThanhToan | null>(null);

  const loadPayments = async () => {
    setLoading(true);
    setListError('');
    try {
      const response = await thanhToanApi.getAll({ pageSize: 500 });
      setPayments(response.data.items);
      setPage(1);
    } catch (err) {
      console.error('Failed to load payments:', err);
      setListError('Không thể tải sổ giao dịch. Kiểm tra kết nối và thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const loadContracts = async () => {
    setContractsLoading(true);
    setContractsError('');
    try {
      const response = await hopDongApi.getAll({ pageSize: 500 });
      setContracts(response.data.items.map((contract: HopDongVay) => ({
        maHopDong: contract.maHopDong,
        soHopDong: contract.soHopDong,
        maHoSo: contract.maHoSo,
        maHoSoHienThi: (contract as HopDongVay & { maHoSoHienThi?: string }).maHoSoHienThi,
        tienGoc: contract.tienGoc,
      })));
    } catch (err) {
      console.error('Failed to load contracts:', err);
      setContractsError('Không thể tải danh sách hợp đồng.');
    } finally {
      setContractsLoading(false);
    }
  };

  useEffect(() => {
    void Promise.allSettled([loadPayments(), loadContracts()]);
    // Chỉ tải dữ liệu một lần khi mount; các hàm load không phụ thuộc state lọc.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setPage(1);
  }, [filterTuNgay, filterDenNgay, filterKenh, filterSearch]);

  useEffect(() => {
    if (filterTuNgay && filterDenNgay && filterDenNgay < filterTuNgay) {
      setListError('Khoảng ngày không hợp lệ: ngày kết thúc phải sau hoặc bằng ngày bắt đầu.');
    } else {
      setListError((current) => current.startsWith('Khoảng ngày không hợp lệ') ? '' : current);
    }
  }, [filterTuNgay, filterDenNgay]);

  const filteredPayments = useMemo(() => {
    return payments.filter((payment) => {
      if (filterTuNgay && new Date(payment.ngayThanhToan) < new Date(`${filterTuNgay}T00:00:00`)) return false;
      if (filterDenNgay && new Date(payment.ngayThanhToan) > new Date(`${filterDenNgay}T23:59:59`)) return false;
      if (filterKenh && payment.phuongThucThanhToan !== filterKenh) return false;
      const query = filterSearch.trim().toLowerCase();
      if (query) {
        const match = [payment.maThanhToan, payment.maHopDong, payment.maHoSo, payment.maLichTraNo, payment.maGiaoDich, payment.soHopDong, payment.maHoSoHienThi]
          .some((value) => String(value || '').toLowerCase().includes(query));
        if (!match) return false;
      }
      return true;
    });
  }, [payments, filterTuNgay, filterDenNgay, filterKenh, filterSearch]);

  const stats = useMemo(() => ({
    total: filteredPayments.length,
    amount: filteredPayments.reduce((sum, payment) => sum + payment.soTienDaTra, 0),
    principal: filteredPayments.reduce((sum, payment) => sum + payment.soTienApGoc, 0),
    interest: filteredPayments.reduce((sum, payment) => sum + payment.soTienApLai, 0),
    cash: filteredPayments.filter((payment) => payment.phuongThucThanhToan === 'TIEN_MAT').reduce((sum, payment) => sum + payment.soTienDaTra, 0),
    transfer: filteredPayments.filter((payment) => payment.phuongThucThanhToan === 'CHUYEN_KHOAN').reduce((sum, payment) => sum + payment.soTienDaTra, 0),
    card: filteredPayments.filter((payment) => payment.phuongThucThanhToan === 'THE').reduce((sum, payment) => sum + payment.soTienDaTra, 0),
  }), [filteredPayments]);

  const visiblePayments = useMemo(() => filteredPayments.slice((page - 1) * pageSize, page * pageSize), [filteredPayments, page]);

  const resetForm = () => {
    setFormContractId('');
    setFormScheduleId('');
    setSchedules([]);
    setScheduleError('');
    setFormData({ soTienApGoc: 0, soTienApLai: 0, soTienApPhi: 0, ngayThanhToan: new Date().toISOString().split('T')[0], phuongThucThanhToan: 'TIEN_MAT', ghiChu: '' });
    setPaymentErrors({});
    setError('');
  };

  const openCreate = () => {
    resetForm();
    setModalOpen(true);
  };

  const handleSelectContract = async (id: number | '') => {
    setFormContractId(id);
    setFormScheduleId('');
    setSchedules([]);
    setScheduleError('');
    setPaymentErrors((prev) => ({ ...prev, contract: undefined, schedule: undefined }));
    if (!id) return;
    setLoadingSchedules(true);
    try {
      const response = await hopDongApi.getLichTraNo(id);
      setSchedules((response.data as ScheduleItem[]).filter((schedule) => schedule.trangThai !== 'DA_THANH_TOAN'));
    } catch (err) {
      console.error('Failed to load schedules:', err);
      setScheduleError('Không thể tải lịch trả nợ của hợp đồng.');
    } finally {
      setLoadingSchedules(false);
    }
  };

  const handleSelectSchedule = (id: number | '') => {
    setFormScheduleId(id);
    setPaymentErrors((prev) => ({ ...prev, schedule: undefined }));
    if (!id) return;
    const schedule = schedules.find((item) => item.maLichTraNo === id);
    if (schedule) setFormData((current) => ({ ...current, soTienApGoc: schedule.gocPhaiTra, soTienApLai: schedule.laiPhaiTra, soTienApPhi: schedule.phiPhat || 0 }));
  };

  const selectedSchedule = schedules.find((schedule) => schedule.maLichTraNo === formScheduleId);
  const paymentTotal = formData.soTienApGoc + formData.soTienApLai + formData.soTienApPhi;
  const scheduleDue = selectedSchedule ? selectedSchedule.gocPhaiTra + selectedSchedule.laiPhaiTra + (selectedSchedule.phiPhat || 0) : 0;

  const validatePayment = () => {
    const errors: PaymentErrors = {};
    if (!formContractId) errors.contract = 'Vui lòng chọn hợp đồng.';
    if (!formScheduleId) errors.schedule = 'Vui lòng chọn kỳ thanh toán.';
    if (formData.soTienApGoc < 0) errors.soTienApGoc = 'Số tiền không được âm.';
    if (formData.soTienApLai < 0) errors.soTienApLai = 'Số tiền không được âm.';
    if (formData.soTienApPhi < 0) errors.soTienApPhi = 'Số tiền không được âm.';
    if (!formData.ngayThanhToan) errors.ngayThanhToan = 'Vui lòng chọn ngày thanh toán.';
    if (paymentTotal <= 0) errors.soTienApGoc = 'Tổng thanh toán phải lớn hơn 0.';
    if (scheduleDue > 0 && paymentTotal > scheduleDue) errors.soTienApGoc = `Tổng thanh toán không được vượt ${formatCurrency(scheduleDue)} của kỳ.`;
    setPaymentErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validatePayment() || !formContractId || !formScheduleId) return;
    setSaving(true);
    setError('');
    try {
      const contract = contracts.find((item) => item.maHopDong === formContractId);
      await thanhToanApi.create({
        maLichTraNo: formScheduleId,
        maHopDong: formContractId,
        maHoSo: contract?.maHoSo || 0,
        soTienDaTra: paymentTotal,
        soTienApGoc: formData.soTienApGoc,
        soTienApLai: formData.soTienApLai,
        soTienApPhi: formData.soTienApPhi,
        ngayThanhToan: formData.ngayThanhToan,
        phuongThucThanhToan: formData.phuongThucThanhToan,
        ghiChu: formData.ghiChu || undefined,
      });
      setModalOpen(false);
      await loadPayments();
    } catch (err: unknown) {
      const responseError = err as { response?: { data?: { message?: string } } };
      setError(responseError.response?.data?.message || 'Không thể lưu thanh toán. Vui lòng kiểm tra dữ liệu và thử lại.');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'maThanhToan', title: 'Giao dịch', width: '170px', render: (payment: ThanhToan) => <div><p className="font-mono text-xs font-semibold text-jade-700">#{payment.maThanhToan}</p><p className="mt-0.5 max-w-[150px] truncate text-xs text-slate-500" title={payment.maGiaoDich}>{payment.maGiaoDich || 'Chưa có mã giao dịch'}</p></div> },
    { key: 'soHopDong', title: 'Hợp đồng', render: (payment: ThanhToan) => <button type="button" onClick={(event) => { event.stopPropagation(); navigate(`/contracts?maHopDong=${payment.maHopDong}`); }} className="text-left font-medium text-jade-700 hover:underline"><span>{payment.soHopDong || `HĐ#${payment.maHopDong}`}</span><span className="mt-0.5 block text-xs font-normal text-slate-500">{payment.maHoSoHienThi || `HS#${payment.maHoSo}`}</span></button> },
    { key: 'maLichTraNo', title: 'Kỳ', align: 'center' as const, render: (payment: ThanhToan) => <span className="font-mono tabular-nums">#{payment.maLichTraNo}</span> },
    { key: 'soTienDaTra', title: 'Tổng tiền', align: 'right' as const, render: (payment: ThanhToan) => <span className="font-semibold tabular-nums text-emerald-700">{formatCurrency(payment.soTienDaTra)}</span> },
    { key: 'allocation', title: 'Phân bổ', render: (payment: ThanhToan) => <div className="text-xs leading-5"><p>Gốc <span className="font-medium tabular-nums">{formatCurrency(payment.soTienApGoc)}</span></p><p className="text-amber-700">Lãi <span className="font-medium tabular-nums">{formatCurrency(payment.soTienApLai)}</span></p>{payment.soTienApPhi > 0 && <p className="text-red-700">Phí <span className="font-medium tabular-nums">{formatCurrency(payment.soTienApPhi)}</span></p>}</div> },
    { key: 'phuongThucThanhToan', title: 'Kênh', align: 'center' as const, render: (payment: ThanhToan) => { const channel = formatChannel(payment.phuongThucThanhToan); return <StatusBadge status={payment.phuongThucThanhToan || 'UNKNOWN'} label={channel.label} color={channel.color} size="sm" />; } },
    { key: 'ngayThanhToan', title: 'Ngày ghi nhận', render: (payment: ThanhToan) => <span className="whitespace-nowrap text-xs text-slate-600">{formatDateTime(payment.ngayThanhToan)}</span> },
    { key: 'actions', title: '', width: '60px', render: (payment: ThanhToan) => <button type="button" onClick={(event) => { event.stopPropagation(); setReceipt(payment); }} className="rounded-md p-1.5 text-jade-700 hover:bg-slate-100" title="Xem biên nhận" aria-label="Xem biên nhận"><Eye size={16} /></button> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Servicing · Thu nợ" eyebrowIcon={<Receipt size={15} />} title="Thanh toán" subtitle="Ghi nhận thu nợ, theo dõi phân bổ và đối soát dòng tiền." actions={<><ExportButton label="TT" onExport={(format) => exportApi.exportThanhToan({ format, tuNgay: filterTuNgay ? `${filterTuNgay}T00:00:00` : undefined, denNgay: filterDenNgay ? `${filterDenNgay}T23:59:59` : undefined })} />{can(PERM.CREATE_PAYMENT) && <Button leftIcon={<Wallet size={18} />} onClick={openCreate}>Tạo thanh toán</Button>}</>} />

      <section aria-label="Chỉ số thu nợ" className="grid grid-cols-2 gap-3 lg:grid-cols-4"><StatTile label="Số giao dịch" value={stats.total} hint="Theo điều kiện lọc" icon={<Receipt size={15} />} variant="jade" /><StatTile label="Tổng tiền đã thu" value={formatCurrency(stats.amount)} hint="Tổng giá trị ghi nhận" icon={<CheckCircle2 size={15} />} variant="success" animateDelayMs={40} /><StatTile label="Đã áp gốc" value={formatCurrency(stats.principal)} hint={`Lãi đã áp ${formatCurrency(stats.interest)}`} icon={<FileText size={15} />} variant="navy" animateDelayMs={80} /><StatTile label="Chuyển khoản" value={formatCurrency(stats.transfer)} hint={`Tiền mặt ${formatCurrency(stats.cash)}`} icon={<CreditCard size={15} />} variant="neutral" animateDelayMs={120} /></section>

      <FilterBar eyebrow="Tìm kiếm & đối soát"><div className="grid min-w-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"><Input label="Từ ngày" type="date" value={filterTuNgay} onChange={(event) => setFilterTuNgay(event.target.value)} /><Input label="Đến ngày" type="date" value={filterDenNgay} onChange={(event) => setFilterDenNgay(event.target.value)} /><Select label="Kênh thanh toán" value={filterKenh} onChange={(value) => setFilterKenh(String(value))} options={[{ value: '', label: 'Tất cả' }, { value: 'TIEN_MAT', label: 'Tiền mặt' }, { value: 'CHUYEN_KHOAN', label: 'Chuyển khoản' }, { value: 'THE', label: 'Thẻ' }]} /><Input label="Tìm kiếm" placeholder="Mã TT, HĐ, mã giao dịch..." leftIcon={<Search size={15} />} value={filterSearch} onChange={(event) => setFilterSearch(event.target.value)} /></div>{(filterTuNgay || filterDenNgay || filterKenh || filterSearch) && <button type="button" onClick={() => { setFilterTuNgay(''); setFilterDenNgay(''); setFilterKenh(''); setFilterSearch(''); }} className="inline-flex min-h-10 items-center gap-2 rounded-md px-3 text-sm font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-900"><Filter size={15} />Xóa lọc</button>}</FilterBar>

      {listError && !listError.startsWith('Khoảng ngày') ? <div role="alert" className="flex flex-col items-center justify-center rounded-panel border border-red-200 bg-red-50 px-5 py-14 text-center"><p className="text-sm font-semibold text-[#8f1d14]">{listError}</p><button type="button" onClick={() => void loadPayments()} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-md bg-[#b42318] px-4 text-sm font-semibold text-white hover:bg-[#8f1d14]"><RefreshCw size={15} />Thử lại</button></div> : <SectionCard title="Sổ giao dịch" description={`${filteredPayments.length} giao dịch theo điều kiện lọc`} meta={<span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Đối soát hệ thống</span>}><>{listError.startsWith('Khoảng ngày') && <div role="alert" className="border-b border-amber-200 bg-amber-50 px-5 py-3 text-sm text-amber-900">{listError}</div>}<Table columns={columns} data={visiblePayments} loading={loading} emptyText={payments.length === 0 ? 'Chưa có thanh toán nào' : 'Không có giao dịch khớp bộ lọc'} emptyDescription={payments.length > 0 ? 'Thử mở rộng khoảng ngày, kênh hoặc từ khóa.' : 'Giao dịch mới sẽ xuất hiện tại đây sau khi ghi nhận thu nợ.'} /><Pagination currentPage={page} totalPages={Math.max(1, Math.ceil(filteredPayments.length / pageSize))} totalItems={filteredPayments.length} pageSize={pageSize} onPageChange={setPage} /></></SectionCard>}

      <Modal open={modalOpen} onClose={() => !saving && setModalOpen(false)} title="Tạo thanh toán mới" size="lg" footer={<><Button variant="outline" onClick={() => setModalOpen(false)} disabled={saving}>Hủy</Button><Button loading={saving} onClick={handleSubmit} rightIcon={<ChevronRight size={15} />}>Lưu thanh toán</Button></>}>
        <div className="space-y-5">{error && <div role="alert" className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"><AlertTriangle size={16} className="mt-0.5 shrink-0" />{error}</div>}<section className="rounded-lg border border-jade-200 bg-jade-50/60 p-4"><div className="flex items-center gap-2"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-jade-600 text-xs font-semibold text-white">1</span><h3 className="text-sm font-semibold text-slate-900">Chọn hợp đồng & kỳ thanh toán</h3></div><div className="mt-3 grid grid-cols-2 gap-3"><Select label="Hợp đồng" value={formContractId} onChange={(value) => void handleSelectContract(value ? Number(value) : '')} options={[{ value: '', label: '-- Chọn hợp đồng --' }, ...contracts.map((contract) => ({ value: contract.maHopDong, label: `${contract.soHopDong} · ${contract.maHoSoHienThi || `HS#${contract.maHoSo}`}` }))]} placeholder={contractsLoading ? 'Đang tải hợp đồng...' : contractsError ? 'Không tải được' : '-- Chọn hợp đồng --'} disabled={contractsLoading || contracts.length === 0} error={paymentErrors.contract} /><Select label="Kỳ chưa thanh toán" value={formScheduleId} onChange={(value) => handleSelectSchedule(value ? Number(value) : '')} options={!formContractId ? [{ value: '', label: '-- Chọn hợp đồng trước --' }] : loadingSchedules ? [{ value: '', label: 'Đang tải kỳ...' }] : schedules.length === 0 ? [{ value: '', label: 'Không còn kỳ chưa thanh toán' }] : [{ value: '', label: '-- Chọn kỳ --' }, ...schedules.map((schedule) => ({ value: schedule.maLichTraNo, label: `Kỳ ${schedule.kyThanhToan} · ${formatCurrency(schedule.gocPhaiTra + schedule.laiPhaiTra + (schedule.phiPhat || 0))}` }))]} disabled={!formContractId || loadingSchedules} error={paymentErrors.schedule} /></div>{contractsError && <p className="mt-2 text-xs text-red-700">{contractsError} <button type="button" onClick={() => void loadContracts()} className="font-semibold underline">Thử lại</button></p>}{scheduleError && <p className="mt-2 text-xs text-red-700">{scheduleError} <button type="button" onClick={() => formContractId && void handleSelectContract(formContractId)} className="font-semibold underline">Thử lại</button></p>}</section><section className="rounded-lg border border-navy-100 bg-navy-50/40 p-4"><div className="flex items-center gap-2"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-navy-700 text-xs font-semibold text-white">2</span><h3 className="text-sm font-semibold text-slate-900">Phân bổ & thông tin giao dịch</h3></div><div className="mt-3 grid grid-cols-2 gap-3"><Input label="Áp gốc" type="number" min={0} value={formData.soTienApGoc} onChange={(event) => setFormData({ ...formData, soTienApGoc: Number(event.target.value) })} error={paymentErrors.soTienApGoc} /><Input label="Áp lãi" type="number" min={0} value={formData.soTienApLai} onChange={(event) => setFormData({ ...formData, soTienApLai: Number(event.target.value) })} error={paymentErrors.soTienApLai} /><Input label="Phí phạt" type="number" min={0} value={formData.soTienApPhi} onChange={(event) => setFormData({ ...formData, soTienApPhi: Number(event.target.value) })} error={paymentErrors.soTienApPhi} /><Input label="Ngày thanh toán" type="date" value={formData.ngayThanhToan} onChange={(event) => setFormData({ ...formData, ngayThanhToan: event.target.value })} error={paymentErrors.ngayThanhToan} /><Select label="Phương thức" value={formData.phuongThucThanhToan} onChange={(value) => setFormData({ ...formData, phuongThucThanhToan: String(value) })} options={[{ value: 'TIEN_MAT', label: 'Tiền mặt' }, { value: 'CHUYEN_KHOAN', label: 'Chuyển khoản' }, { value: 'THE', label: 'Thẻ' }]} className="col-span-2" /><Input label="Ghi chú" value={formData.ghiChu} onChange={(event) => setFormData({ ...formData, ghiChu: event.target.value })} className="col-span-2" /></div><div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-navy-100 pt-3 text-sm"><span className="text-slate-600">Tổng thanh toán</span><strong className="text-xl tabular-nums text-emerald-700">{formatCurrency(paymentTotal)}</strong>{scheduleDue > 0 && <span className="text-xs text-slate-500">Còn theo kỳ: {formatCurrency(scheduleDue)}</span>}</div></section></div>
      </Modal>

      <Modal open={receipt !== null} onClose={() => setReceipt(null)} title="Chi tiết giao dịch" size="md">{receipt && <div className="space-y-4"><div className="rounded-panel bg-ink p-5 text-white"><div className="flex items-start justify-between gap-3"><div><p className="font-mono text-xs text-jade-300">#{receipt.maThanhToan}</p><h3 className="mt-1 text-lg font-semibold">{formatCurrency(receipt.soTienDaTra)}</h3><p className="mt-1 text-xs text-slate-400">{receipt.maGiaoDich || 'Chưa có mã giao dịch'}</p></div><StatusBadge status={receipt.phuongThucThanhToan || 'UNKNOWN'} label={formatChannel(receipt.phuongThucThanhToan).label} color={formatChannel(receipt.phuongThucThanhToan).color} /></div></div><dl className="grid grid-cols-2 gap-4 rounded-lg border border-slate-200 p-4 text-sm"><div><dt className="text-xs text-slate-500">Hợp đồng</dt><dd className="mt-1 font-medium text-jade-700">{receipt.soHopDong || `HĐ#${receipt.maHopDong}`}</dd></div><div><dt className="text-xs text-slate-500">Hồ sơ</dt><dd className="mt-1 font-medium">{receipt.maHoSoHienThi || `HS#${receipt.maHoSo}`}</dd></div><div><dt className="text-xs text-slate-500">Kỳ trả nợ</dt><dd className="mt-1 font-medium">#{receipt.maLichTraNo}</dd></div><div><dt className="text-xs text-slate-500">Ngày ghi nhận</dt><dd className="mt-1 font-medium">{formatDateTime(receipt.ngayThanhToan)}</dd></div><div><dt className="text-xs text-slate-500">Áp gốc</dt><dd className="mt-1 font-medium tabular-nums">{formatCurrency(receipt.soTienApGoc)}</dd></div><div><dt className="text-xs text-slate-500">Áp lãi</dt><dd className="mt-1 font-medium tabular-nums text-amber-700">{formatCurrency(receipt.soTienApLai)}</dd></div><div><dt className="text-xs text-slate-500">Phí</dt><dd className="mt-1 font-medium tabular-nums text-red-700">{formatCurrency(receipt.soTienApPhi)}</dd></div><div><dt className="text-xs text-slate-500">Kênh</dt><dd className="mt-1 font-medium">{formatChannel(receipt.phuongThucThanhToan).label}</dd></div></dl>{receipt.ghiChu && <div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700"><p className="text-xs text-slate-500">Ghi chú</p><p className="mt-1">{receipt.ghiChu}</p></div>}<Button variant="outline" className="w-full" onClick={() => navigate(`/contracts?maHopDong=${receipt.maHopDong}`)} leftIcon={<FileText size={14} />}>Xem hợp đồng liên kết</Button></div>}</Modal>
    </div>
  );
};

export default PaymentList;
