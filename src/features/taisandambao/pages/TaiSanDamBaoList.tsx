import { useState, useEffect, useMemo } from 'react';
import {
  AlertTriangle, CalendarClock, ChevronRight, Edit2, FileText, MapPin,
  Plus, RefreshCw, ShieldCheck, Trash2, X,
} from 'lucide-react';
import {
  taiSanDamBaoApi,
  TaiSanDamBao,
  CreateTaiSanDamBaoDTO,
  LOAI_TAI_SAN,
  TINH_TRANG_PHAP_LY,
} from '../../../api/taisandambao.api';
import { hoSoVayApi, HoSoVay } from '../../../api/hosovay.api';
import Table, { Pagination } from '../../../components/common/Table';
import Button from '../../../components/common/Button';
import Input from '../../../components/common/Input';
import Select from '../../../components/common/Select';
import Modal from '../../../components/common/Modal';
import PageHeader from '../../../components/common/PageHeader';
import SectionCard from '../../../components/common/SectionCard';
import StatTile from '../../../components/common/StatTile';
import FilterBar from '../../../components/common/FilterBar';
import StatusBadge from '../../../components/common/StatusBadge';
import { formatCurrency, formatDate, formatPercent } from '../../../utils/formatters';
import { PERM } from '../../../utils/permissions';
import { usePermission } from '../../../hooks/usePermission';

type FieldErrors = Partial<Record<'maHoSo' | 'loaiTaiSan' | 'giaTriUocTinh' | 'tyLeVayGiaTriTS' | 'baoHiem' | 'ngayHetHanBaoHiem', string>>;

const getLtvRating = (ltv: number) => {
  if (ltv <= 0.5) return { label: 'An toàn', color: 'green' as const, text: 'text-emerald-700' };
  if (ltv <= 0.7) return { label: 'Theo dõi', color: 'yellow' as const, text: 'text-amber-700' };
  return { label: 'Cao', color: 'red' as const, text: 'text-[#8f1d14]' };
};

const getInsuranceState = (date?: string) => {
  if (!date) return { label: 'Chưa cập nhật', color: 'gray' as const, tone: 'neutral' as const };
  const expiry = new Date(date);
  const today = new Date();
  const days = Math.ceil((expiry.getTime() - today.getTime()) / 86400000);
  if (days < 0) return { label: 'Đã hết hạn', color: 'red' as const, tone: 'danger' as const };
  if (days <= 30) return { label: `Còn ${days} ngày`, color: 'yellow' as const, tone: 'warning' as const };
  return { label: 'Còn hiệu lực', color: 'green' as const, tone: 'success' as const };
};

const TaiSanDamBaoList = () => {
  const { can } = usePermission();
  const [assets, setAssets] = useState<TaiSanDamBao[]>([]);
  const [loans, setLoans] = useState<HoSoVay[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [loanLoading, setLoanLoading] = useState(true);
  const [loanError, setLoanError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TaiSanDamBao | null>(null);
  const [profileAsset, setProfileAsset] = useState<TaiSanDamBao | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [editing, setEditing] = useState<TaiSanDamBao | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const [pagination, setPagination] = useState({ pageNumber: 1, pageSize: 50, totalCount: 0 });
  const [filterLoai, setFilterLoai] = useState('');
  const [filterHoSo, setFilterHoSo] = useState('');

  const [form, setForm] = useState<CreateTaiSanDamBaoDTO>({
    maHoSo: 0,
    loaiTaiSan: 'BĐS - Nhà ở',
    giaTriUocTinh: 0,
    tyLeVayGiaTriTS: 0.7,
  });

  useEffect(() => {
    loadAssets();
  }, [pagination.pageNumber, pagination.pageSize, filterLoai, filterHoSo]);

  useEffect(() => {
    loadLoans();
  }, []);

  useEffect(() => {
    if (!profileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setProfileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [profileOpen]);

  const loadAssets = async () => {
    setLoading(true);
    setListError('');
    try {
      const assetRes = await taiSanDamBaoApi.getAll({
        pageNumber: pagination.pageNumber,
        pageSize: pagination.pageSize,
        loaiTaiSan: filterLoai || undefined,
        maHoSo: filterHoSo ? Number(filterHoSo) : undefined,
      });
      setAssets(assetRes.data.items);
      setPagination((p) => ({ ...p, totalCount: assetRes.data.totalCount }));
    } catch (err) {
      console.error('Failed to load assets:', err);
      setListError('Không tải được danh sách tài sản đảm bảo. Kiểm tra kết nối và thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const loadLoans = async () => {
    setLoanLoading(true);
    setLoanError('');
    try {
      const loanRes = await hoSoVayApi.getAll({ pageSize: 200 });
      setLoans(loanRes.data.items);
    } catch (err) {
      console.error('Failed to load loans:', err);
      setLoanError('Không tải được danh sách hồ sơ vay.');
    } finally {
      setLoanLoading(false);
    }
  };

  const loanOptions = useMemo(() => loans.map((l) => ({
    value: l.maHoSo,
    label: `${l.maHoSoHienThi} - ${l.tenKhachHang} - ${formatCurrency(l.soTienDeNghi)}`,
  })), [loans]);

  const totalValue = useMemo(() => assets.reduce((s, a) => s + a.giaTriUocTinh, 0), [assets]);
  const totalMaxLoan = useMemo(() => assets.reduce((s, a) => s + a.giaTriChoVayToiDa, 0), [assets]);
  const averageLtv = useMemo(() => assets.length ? assets.reduce((s, a) => s + a.tyLeVayGiaTriTS, 0) / assets.length : 0, [assets]);
  const reviewLegalCount = useMemo(() => assets.filter((a) => !a.tinhTrangPhapLy || getInsuranceState(a.ngayHetHanBaoHiem).tone !== 'success').length, [assets]);
  const typeDistribution = useMemo(() => {
    const counts: Record<string, number> = {};
    assets.forEach((asset) => { counts[asset.loaiTaiSan] = (counts[asset.loaiTaiSan] || 0) + 1; });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [assets]);

  const openCreate = () => {
    setEditing(null);
    setError('');
    setFieldErrors({});
    setForm({ maHoSo: 0, loaiTaiSan: 'BĐS - Nhà ở', giaTriUocTinh: 0, tyLeVayGiaTriTS: 0.7 });
    setModalOpen(true);
  };

  const openEdit = (asset: TaiSanDamBao) => {
    setEditing(asset);
    setError('');
    setFieldErrors({});
    setForm({
      maHoSo: asset.maHoSo,
      loaiTaiSan: asset.loaiTaiSan,
      chuSoHuu: asset.chuSoHuu,
      soGiayChungNhan: asset.soGiayChungNhan,
      diaChiTaiSan: asset.diaChiTaiSan,
      giaTriUocTinh: asset.giaTriUocTinh,
      tyLeVayGiaTriTS: asset.tyLeVayGiaTriTS,
      tinhTrangPhapLy: asset.tinhTrangPhapLy,
      ngayDinhGia: asset.ngayDinhGia,
      donViDinhGia: asset.donViDinhGia,
      soHopDongBaoHiem: asset.soHopDongBaoHiem,
      ngayHetHanBaoHiem: asset.ngayHetHanBaoHiem,
    });
    setModalOpen(true);
  };

  const validateForm = () => {
    const errors: FieldErrors = {};
    if (!form.maHoSo) errors.maHoSo = 'Vui lòng chọn hồ sơ vay liên kết.';
    if (!form.loaiTaiSan.trim()) errors.loaiTaiSan = 'Vui lòng chọn loại tài sản.';
    if (form.giaTriUocTinh <= 0) errors.giaTriUocTinh = 'Giá trị ước tính phải lớn hơn 0.';
    if (form.tyLeVayGiaTriTS < 0 || form.tyLeVayGiaTriTS > 1) errors.tyLeVayGiaTriTS = 'LTV phải nằm trong khoảng 0–1.';
    if (form.ngayHetHanBaoHiem && !form.soHopDongBaoHiem?.trim()) errors.baoHiem = 'Có ngày hết hạn thì cần nhập số hợp đồng bảo hiểm.';
    if (form.ngayDinhGia && form.ngayHetHanBaoHiem && form.ngayHetHanBaoHiem < form.ngayDinhGia) errors.ngayHetHanBaoHiem = 'Ngày hết hạn bảo hiểm không được trước ngày định giá.';
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSave = async () => {
    if (!validateForm()) return;
    setSaving(true);
    setError('');
    try {
      if (editing) await taiSanDamBaoApi.update(editing.maTaiSan, form);
      else await taiSanDamBaoApi.create(form);
      setModalOpen(false);
      loadAssets();
    } catch (err: unknown) {
      const responseError = err as { response?: { data?: { message?: string } } };
      setError(responseError.response?.data?.message || 'Không thể lưu tài sản. Vui lòng kiểm tra dữ liệu và thử lại.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await taiSanDamBaoApi.delete(deleteTarget.maTaiSan);
      setDeleteTarget(null);
      loadAssets();
    } catch (err: unknown) {
      const responseError = err as { response?: { data?: { message?: string } } };
      setDeleteError(responseError.response?.data?.message || 'Không thể xóa tài sản. Vui lòng thử lại.');
    } finally {
      setDeleting(false);
    }
  };

  const clearFieldError = (field: keyof FieldErrors) => setFieldErrors((prev) => {
    if (!prev[field]) return prev;
    const next = { ...prev };
    delete next[field];
    return next;
  });

  const columns = [
    {
      key: 'maTaiSan',
      title: 'Tài sản',
      width: '150px',
      render: (r: TaiSanDamBao) => (
        <div>
          <p className="font-mono text-xs font-semibold text-jade-700">#{r.maTaiSan} · {r.maHoSoHienThi}</p>
          <p className="mt-0.5 text-xs text-slate-500">{r.loaiTaiSan}</p>
        </div>
      ),
    },
    {
      key: 'chuSoHuu',
      title: 'Chủ sở hữu / pháp lý',
      render: (r: TaiSanDamBao) => (
        <div>
          <p className="font-medium text-slate-800">{r.chuSoHuu || 'Chưa cập nhật'}</p>
          <p className="mt-0.5 text-xs text-slate-500">{r.tinhTrangPhapLy || 'Chưa cập nhật pháp lý'}</p>
        </div>
      ),
    },
    {
      key: 'giaTriUocTinh',
      title: 'Giá trị ước tính',
      align: 'right' as const,
      render: (r: TaiSanDamBao) => <span className="font-semibold tabular-nums">{formatCurrency(r.giaTriUocTinh)}</span>,
    },
    {
      key: 'tyLeVayGiaTriTS',
      title: 'LTV',
      align: 'center' as const,
      render: (r: TaiSanDamBao) => {
        const rating = getLtvRating(r.tyLeVayGiaTriTS);
        return <div className="flex flex-col items-center gap-1"><span className={`font-mono font-semibold tabular-nums ${rating.text}`}>{formatPercent(r.tyLeVayGiaTriTS)}</span><StatusBadge status={rating.label} label={rating.label} color={rating.color} size="sm" /></div>;
      },
    },
    {
      key: 'giaTriChoVayToiDa',
      title: 'Cho vay tối đa',
      align: 'right' as const,
      render: (r: TaiSanDamBao) => <span className="font-semibold tabular-nums text-emerald-700">{formatCurrency(r.giaTriChoVayToiDa)}</span>,
    },
    {
      key: 'ngayHetHanBaoHiem',
      title: 'Bảo hiểm',
      render: (r: TaiSanDamBao) => {
        const state = getInsuranceState(r.ngayHetHanBaoHiem);
        return <div><StatusBadge status={state.label} label={state.label} color={state.color} size="sm" />{r.ngayHetHanBaoHiem && <p className="mt-1 text-xs text-slate-500">{formatDate(r.ngayHetHanBaoHiem)}</p>}</div>;
      },
    },
    {
      key: 'actions',
      title: '',
      width: '100px',
      render: (r: TaiSanDamBao) => (
        <div className="flex justify-center gap-1">
          {can(PERM.EDIT_COLLATERAL) && <button type="button" onClick={(event) => { event.stopPropagation(); openEdit(r); }} className="rounded-md p-1.5 text-jade-700 transition-colors hover:bg-slate-100" title="Sửa" aria-label="Sửa tài sản"><Edit2 size={16} /></button>}
          {can(PERM.DELETE_COLLATERAL) && <button type="button" onClick={(event) => { event.stopPropagation(); setDeleteTarget(r); setDeleteError(''); }} className="rounded-md p-1.5 text-[#b42318] transition-colors hover:bg-red-50" title="Xóa" aria-label="Xóa tài sản"><Trash2 size={16} /></button>}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Tín dụng · Tài sản"
        eyebrowIcon={<ShieldCheck size={15} />}
        title="Tài sản bảo đảm"
        subtitle="Theo dõi giá trị, tỷ lệ cho vay, pháp lý và bảo hiểm tài sản liên kết với hồ sơ vay."
        actions={can(PERM.CREATE_COLLATERAL) ? <Button leftIcon={<Plus size={18} />} onClick={openCreate}>Thêm TSBĐ</Button> : undefined}
      />

      <section aria-label="Chỉ số tài sản bảo đảm" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Tổng tài sản" value={pagination.totalCount.toLocaleString('vi-VN')} hint={`${assets.length} dòng trên trang`} icon={<FileText size={15} />} />
        <StatTile label="Tổng giá trị ước tính" value={formatCurrency(totalValue)} hint="Theo trang hiện tại" variant="jade" animateDelayMs={40} />
        <StatTile label="Giá trị cho vay tối đa" value={formatCurrency(totalMaxLoan)} hint="Theo LTV từng tài sản" variant="success" animateDelayMs={80} />
        <StatTile label="LTV bình quân" value={assets.length ? formatPercent(averageLtv) : '—'} hint={`${reviewLegalCount} tài sản cần rà soát`} icon={<AlertTriangle size={15} />} variant={reviewLegalCount > 0 ? 'amber' : 'navy'} animateDelayMs={120} />
      </section>

      {typeDistribution.length > 0 && (
        <section className="qltd-panel overflow-hidden motion-safe:animate-[page-enter_220ms_var(--ease-enter)]" aria-label="Phân bố loại tài sản">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5 sm:px-6"><div><p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-jade-700">Collateral mix</p><h2 className="mt-1 text-sm font-semibold text-slate-950">Phân bố loại tài sản</h2></div><span className="text-xs text-slate-400">{assets.length} tài sản trên trang</span></div>
          <div className="flex h-2 overflow-hidden bg-slate-100">{typeDistribution.map(([type, count], index) => <span key={type} className={index % 3 === 0 ? 'h-full bg-navy-500' : index % 3 === 1 ? 'h-full bg-jade-500' : 'h-full bg-amber-500'} style={{ width: `${(count / assets.length) * 100}%` }} title={`${type}: ${count}`} />)}</div>
          <div className="flex flex-wrap gap-x-5 gap-y-2 px-5 py-3 sm:px-6">{typeDistribution.map(([type, count], index) => <span key={type} className="inline-flex items-center gap-2 text-xs text-slate-600"><span className={index % 3 === 0 ? 'h-2 w-2 rounded-full bg-navy-500' : index % 3 === 1 ? 'h-2 w-2 rounded-full bg-jade-500' : 'h-2 w-2 rounded-full bg-amber-500'} />{type}<strong className="font-semibold text-slate-900">{count}</strong></span>)}</div>
        </section>
      )}

      <FilterBar eyebrow="Bộ lọc tài sản">
        <div className="grid min-w-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
          <Select label="Loại tài sản" value={filterLoai} onChange={(v) => { setFilterLoai(String(v)); setPagination((p) => ({ ...p, pageNumber: 1 })); }} options={[{ value: '', label: 'Tất cả' }, ...LOAI_TAI_SAN.map((l) => ({ value: l.value, label: l.label }))]} />
          <Select label="Hồ sơ vay" value={filterHoSo} onChange={(v) => { setFilterHoSo(String(v)); setPagination((p) => ({ ...p, pageNumber: 1 })); }} options={[{ value: '', label: 'Tất cả' }, ...loanOptions]} />
        </div>
        {(filterLoai || filterHoSo) && <button type="button" onClick={() => { setFilterLoai(''); setFilterHoSo(''); setPagination((p) => ({ ...p, pageNumber: 1 })); }} className="inline-flex min-h-10 items-center gap-2 rounded-md px-3 text-sm font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-900"><X size={15} />Xóa lọc</button>}
      </FilterBar>

      {listError ? (
        <div role="alert" className="flex flex-col items-center justify-center rounded-panel border border-red-200 bg-red-50 px-5 py-14 text-center"><p className="text-sm font-semibold text-[#8f1d14]">{listError}</p><button type="button" onClick={() => void loadAssets()} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-md bg-[#b42318] px-4 text-sm font-semibold text-white hover:bg-[#8f1d14]"><RefreshCw size={15} />Thử lại</button></div>
      ) : (
        <SectionCard title="Danh mục tài sản" description={`${pagination.totalCount.toLocaleString('vi-VN')} tài sản theo bộ lọc`} meta={<span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Liên kết hồ sơ vay</span>}>
          <Table columns={columns} data={assets} loading={loading} emptyText="Chưa có tài sản bảo đảm nào" emptyDescription={filterLoai || filterHoSo ? 'Thử thay đổi loại tài sản hoặc hồ sơ vay.' : 'Tài sản bảo đảm mới sẽ xuất hiện tại đây khi được tạo.'} onRowClick={(asset) => { setProfileAsset(asset); setProfileOpen(true); }} />
          <Pagination currentPage={pagination.pageNumber} totalPages={Math.max(1, Math.ceil(pagination.totalCount / pagination.pageSize))} totalItems={pagination.totalCount} pageSize={pagination.pageSize} onPageChange={(page) => setPagination((p) => ({ ...p, pageNumber: page }))} onPageSizeChange={(size) => setPagination((p) => ({ ...p, pageSize: size, pageNumber: 1 }))} />
        </SectionCard>
      )}

      <Modal open={modalOpen} onClose={() => !saving && setModalOpen(false)} title={editing ? 'Sửa tài sản bảo đảm' : 'Thêm tài sản bảo đảm'} size="lg" footer={<><Button variant="outline" onClick={() => setModalOpen(false)} disabled={saving}>Hủy</Button><Button onClick={handleSave} loading={saving} leftIcon={<ChevronRight size={16} />}>{editing ? 'Cập nhật' : 'Lưu tài sản'}</Button></>}>
        {error && <div role="alert" className="mb-4 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"><AlertTriangle size={16} className="mt-0.5 shrink-0" />{error}</div>}
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2"><p className="mb-2 text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">Liên kết hồ sơ</p></div>
          <Select label="Hồ sơ vay" value={form.maHoSo} onChange={(v) => { clearFieldError('maHoSo'); setForm({ ...form, maHoSo: Number(v) }); }} options={loanOptions} placeholder={loanLoading ? 'Đang tải hồ sơ vay...' : '-- Chọn hồ sơ --'} className="col-span-2" disabled={loanLoading || loanOptions.length === 0} error={fieldErrors.maHoSo} />
          {loanError && <div className="col-span-2 text-sm text-red-600">{loanError}</div>}
          <div className="col-span-2 mt-2"><p className="mb-2 text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">Định danh tài sản</p></div>
          <Select label="Loại tài sản" value={form.loaiTaiSan} onChange={(v) => { clearFieldError('loaiTaiSan'); setForm({ ...form, loaiTaiSan: String(v) }); }} options={LOAI_TAI_SAN.map((l) => ({ value: l.value, label: l.label }))} error={fieldErrors.loaiTaiSan} />
          <Select label="Tình trạng pháp lý" value={form.tinhTrangPhapLy || ''} onChange={(v) => setForm({ ...form, tinhTrangPhapLy: String(v) || undefined })} options={[{ value: '', label: '-- Chọn --' }, ...TINH_TRANG_PHAP_LY.map((t) => ({ value: t.value, label: t.label }))]} />
          <Input label="Chủ sở hữu" value={form.chuSoHuu || ''} onChange={(e) => setForm({ ...form, chuSoHuu: e.target.value })} />
          <Input label="Số GCN / Số đăng ký" value={form.soGiayChungNhan || ''} onChange={(e) => setForm({ ...form, soGiayChungNhan: e.target.value })} />
          <Input label="Địa chỉ tài sản" value={form.diaChiTaiSan || ''} onChange={(e) => setForm({ ...form, diaChiTaiSan: e.target.value })} className="col-span-2" />
          <div className="col-span-2 mt-2"><p className="mb-2 text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">Định giá & tín dụng</p></div>
          <Input label="Giá trị ước tính (VNĐ)" type="number" min={1} value={form.giaTriUocTinh} onChange={(e) => { clearFieldError('giaTriUocTinh'); setForm({ ...form, giaTriUocTinh: Number(e.target.value) }); }} error={fieldErrors.giaTriUocTinh} helperText="Giá trị dùng để tính hạn mức bảo đảm" />
          <Input label="Tỷ lệ LTV (0–1)" type="number" step="0.01" min="0" max="1" value={form.tyLeVayGiaTriTS} onChange={(e) => { clearFieldError('tyLeVayGiaTriTS'); setForm({ ...form, tyLeVayGiaTriTS: Number(e.target.value) }); }} error={fieldErrors.tyLeVayGiaTriTS} helperText="Ví dụ 0.7 = 70%" />
          {form.giaTriUocTinh > 0 && form.tyLeVayGiaTriTS >= 0 && form.tyLeVayGiaTriTS <= 1 && <div className="col-span-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3"><p className="text-xs text-slate-600">Giá trị cho vay tối đa</p><p className="text-xl font-bold tabular-nums text-emerald-700">{formatCurrency(form.giaTriUocTinh * form.tyLeVayGiaTriTS)}</p></div>}
          <Input label="Ngày định giá" type="date" value={form.ngayDinhGia || ''} onChange={(e) => setForm({ ...form, ngayDinhGia: e.target.value || undefined })} />
          <Input label="Đơn vị định giá" value={form.donViDinhGia || ''} onChange={(e) => setForm({ ...form, donViDinhGia: e.target.value })} />
          <div className="col-span-2 mt-2"><p className="mb-2 text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">Bảo hiểm</p></div>
          <Input label="Số hợp đồng bảo hiểm" value={form.soHopDongBaoHiem || ''} onChange={(e) => { clearFieldError('baoHiem'); setForm({ ...form, soHopDongBaoHiem: e.target.value }); }} error={fieldErrors.baoHiem} />
          <Input label="Ngày hết hạn bảo hiểm" type="date" value={form.ngayHetHanBaoHiem || ''} onChange={(e) => { clearFieldError('ngayHetHanBaoHiem'); setForm({ ...form, ngayHetHanBaoHiem: e.target.value || undefined }); }} error={fieldErrors.ngayHetHanBaoHiem} />
        </div>
      </Modal>

      <Modal open={deleteTarget !== null} onClose={() => { setDeleteTarget(null); setDeleteError(''); }} title="Xóa tài sản bảo đảm" size="md">
        {deleteTarget && <div className="space-y-4">
          {deleteError && <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{deleteError}</div>}
          <div className="flex items-start gap-3 rounded-control border border-amber-200 bg-amber-50 px-4 py-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700"><AlertTriangle size={17} /></span><div><p className="text-sm font-semibold text-amber-950">Thao tác không thể hoàn tác</p><p className="mt-1 text-[13px] leading-5 text-amber-900">Tài sản <strong>#{deleteTarget.maTaiSan} · {deleteTarget.loaiTaiSan}</strong> sẽ bị xóa khỏi hồ sơ {deleteTarget.maHoSoHienThi}.</p></div></div>
          <div className="flex justify-end gap-3"><Button variant="outline" onClick={() => setDeleteTarget(null)}>Hủy</Button><Button variant="danger" loading={deleting} onClick={() => void handleDelete()} leftIcon={<Trash2 size={15} />}>Xóa tài sản</Button></div>
        </div>}
      </Modal>

      {profileOpen && profileAsset && <div className="fixed inset-0 z-[60] flex justify-end">
        <button type="button" aria-label="Đóng hồ sơ tài sản" onClick={() => setProfileOpen(false)} className="absolute inset-0 bg-ink/55 motion-safe:animate-[backdrop-in_180ms_var(--ease-enter)]" />
        <aside role="dialog" aria-modal="true" aria-labelledby="collateral-profile-title" className="relative flex h-full w-full max-w-[600px] flex-col border-l border-[#dfe6ee] bg-white shadow-menu motion-safe:animate-[drawer-in_300ms_var(--ease-enter)]">
          <div className="flex shrink-0 items-center justify-between border-b border-[#eef2f7] px-5 py-4 sm:px-6"><h2 id="collateral-profile-title" className="text-base font-semibold tracking-tight text-slate-950">Hồ sơ tài sản bảo đảm</h2><button type="button" aria-label="Đóng" onClick={() => setProfileOpen(false)} className="flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"><X size={18} /></button></div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
            <div className="rounded-panel bg-ink p-5 text-white"><div className="flex items-start justify-between gap-4"><div><p className="font-mono text-xs text-jade-300">#{profileAsset.maTaiSan} · {profileAsset.maHoSoHienThi}</p><h3 className="mt-1 text-lg font-semibold">{profileAsset.loaiTaiSan}</h3><p className="mt-1 text-xs text-slate-400">{profileAsset.chuSoHuu || 'Chưa cập nhật chủ sở hữu'}</p></div><StatusBadge status={getLtvRating(profileAsset.tyLeVayGiaTriTS).label} label={getLtvRating(profileAsset.tyLeVayGiaTriTS).label} color={getLtvRating(profileAsset.tyLeVayGiaTriTS).color} size="sm" /></div><div className="mt-5 grid grid-cols-2 gap-4"><div><p className="text-xs text-slate-400">Giá trị ước tính</p><p className="mt-1 text-lg font-semibold tabular-nums text-white">{formatCurrency(profileAsset.giaTriUocTinh)}</p></div><div><p className="text-xs text-slate-400">Cho vay tối đa</p><p className="mt-1 text-lg font-semibold tabular-nums text-jade-300">{formatCurrency(profileAsset.giaTriChoVayToiDa)}</p></div></div></div>
            <section className="qltd-panel mt-4 p-5"><div className="flex items-center gap-2.5"><span className="flex h-8 w-8 items-center justify-center rounded-md bg-navy-50 text-navy-700"><FileText size={15} /></span><h4 className="text-[13px] font-semibold text-slate-900">Định danh & pháp lý</h4></div><dl className="mt-4 grid grid-cols-2 gap-4 text-sm"><div><p className="text-xs text-slate-500">Hồ sơ liên kết</p><p className="mt-0.5 font-medium text-jade-700">{profileAsset.maHoSoHienThi}</p></div><div><p className="text-xs text-slate-500">LTV</p><p className="mt-0.5 font-medium tabular-nums text-slate-800">{formatPercent(profileAsset.tyLeVayGiaTriTS)}</p></div><div><p className="text-xs text-slate-500">Số GCN / đăng ký</p><p className="mt-0.5 font-medium text-slate-800">{profileAsset.soGiayChungNhan || '—'}</p></div><div><p className="text-xs text-slate-500">Tình trạng pháp lý</p><p className="mt-0.5 font-medium text-slate-800">{profileAsset.tinhTrangPhapLy || '—'}</p></div><div className="col-span-2"><p className="flex items-center gap-1.5 text-xs text-slate-500"><MapPin size={13} />Địa chỉ tài sản</p><p className="mt-1 font-medium text-slate-800">{profileAsset.diaChiTaiSan || '—'}</p></div></dl></section>
            <section className="qltd-panel mt-4 p-5"><div className="flex items-center gap-2.5"><span className="flex h-8 w-8 items-center justify-center rounded-md bg-amber-50 text-amber-700"><CalendarClock size={15} /></span><h4 className="text-[13px] font-semibold text-slate-900">Định giá & bảo hiểm</h4></div><dl className="mt-4 grid grid-cols-2 gap-4 text-sm"><div><p className="text-xs text-slate-500">Ngày định giá</p><p className="mt-0.5 font-medium text-slate-800">{profileAsset.ngayDinhGia ? formatDate(profileAsset.ngayDinhGia) : '—'}</p></div><div><p className="text-xs text-slate-500">Đơn vị định giá</p><p className="mt-0.5 font-medium text-slate-800">{profileAsset.donViDinhGia || '—'}</p></div><div><p className="text-xs text-slate-500">Số hợp đồng bảo hiểm</p><p className="mt-0.5 font-medium text-slate-800">{profileAsset.soHopDongBaoHiem || '—'}</p></div><div><p className="text-xs text-slate-500">Bảo hiểm</p><div className="mt-1"><StatusBadge status={getInsuranceState(profileAsset.ngayHetHanBaoHiem).label} label={getInsuranceState(profileAsset.ngayHetHanBaoHiem).label} color={getInsuranceState(profileAsset.ngayHetHanBaoHiem).color} size="sm" /></div></div></dl></section>
            {can(PERM.EDIT_COLLATERAL) && <Button variant="outline" className="mt-4 w-full" onClick={() => { setProfileOpen(false); openEdit(profileAsset); }} leftIcon={<Edit2 size={14} />}>Sửa thông tin tài sản</Button>}
          </div>
        </aside>
      </div>}
    </div>
  );
};

export default TaiSanDamBaoList;
