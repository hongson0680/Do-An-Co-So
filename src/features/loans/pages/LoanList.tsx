import { useState, useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search, Eye, Edit2, FileText, User, Package, DollarSign, Briefcase, RefreshCw, ClipboardCheck, X, ArrowRight, CheckCircle2 } from 'lucide-react';
import { hoSoVayApi, HoSoVay, CreateHoSoVayDTO } from '../../../api/hosovay.api';
import { sanPhamVayApi } from '../../../api/sanpham.api';
import { khachHangApi } from '../../../api/khachhang.api';
import { exportApi } from '../../../api/export.api';
import Table, { Pagination } from '../../../components/common/Table';
import Button from '../../../components/common/Button';
import Input from '../../../components/common/Input';
import Select from '../../../components/common/Select';
import Modal from '../../../components/common/Modal';
import StatusBadge from '../../../components/common/StatusBadge';
import ExportButton from '../../../components/common/ExportButton';
import PageHeader from '../../../components/common/PageHeader';
import SectionCard from '../../../components/common/SectionCard';
import FilterBar from '../../../components/common/FilterBar';
import { formatCurrency, formatDate, formatDateTime } from '../../../utils/formatters';
import { LUC_TRANG_THAI_CHO_PHEP, TRANG_THAI_HO_SO } from '../../../utils/constants';
import { PERM } from '../../../utils/permissions';
import { usePermission } from '../../../hooks/usePermission';

const STATUS_DOT: Record<string, string> = {
  blue: 'bg-navy-500',
  cyan: 'bg-cyan-500',
  yellow: 'bg-amber-500',
  teal: 'bg-jade-500',
  orange: 'bg-orange-500',
  purple: 'bg-violet-500',
  green: 'bg-emerald-500',
  red: 'bg-red-500',
  emerald: 'bg-emerald-500',
  gray: 'bg-slate-400',
};

const getDotClass = (status: string) =>
  STATUS_DOT[TRANG_THAI_HO_SO[status as keyof typeof TRANG_THAI_HO_SO]?.color as string] || STATUS_DOT.gray;

const LoanList = () => {
  const { can } = usePermission();
  const [searchParams, setSearchParams] = useSearchParams();
  const [loans, setLoans] = useState<HoSoVay[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({
    pageNumber: 1,
    pageSize: 10,
    totalCount: 0,
    totalPages: 0,
  });
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [selectedLoan, setSelectedLoan] = useState<HoSoVay | null>(null);
  const [newStatus, setNewStatus] = useState('');

  // Chi tiết hồ sơ
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailData, setDetailData] = useState<HoSoVay | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [products, setProducts] = useState<{ maSanPham: number; tenSanPham: string }[]>([]);
  const [customers, setCustomers] = useState<{ maKhachHang: number; hoTen: string }[]>([]);
  const [formData, setFormData] = useState<CreateHoSoVayDTO>({
    maKhachHang: 0,
    maSanPham: 0,
    soTienDeNghi: 0,
    kyHanThang: 12,
    mucDich: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [listError, setListError] = useState('');

  useEffect(() => {
    loadLoans();
    loadProducts();
    loadCustomers();
  }, [pagination.pageNumber, pagination.pageSize, search, filterStatus]);

  // Deep-link: /loans?maHoSo=123 → mở modal chi tiết hồ sơ đó
  // (dùng bởi NotificationBell khi bấm vào thông báo có liên kết hồ sơ).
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

  useEffect(() => {
    const maHoSo = searchParams.get('maHoSo');
    if (!maHoSo) return;
    const id = Number(maHoSo);
    if (!id) return;

    hoSoVayApi.getById(id)
      .then((res) => {
        if (res.data) {
          setSelectedLoan(res.data);
          setDetailData(res.data);
          setDetailOpen(true);
        }
      })
      .catch((err) => console.error('Không mở được hồ sơ từ deep-link:', err));

    searchParams.delete('maHoSo');
    setSearchParams(searchParams, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadLoans = async () => {
    setLoading(true);
    setListError('');
    try {
      const response = await hoSoVayApi.getAll({
        pageNumber: pagination.pageNumber,
        pageSize: pagination.pageSize,
        search: search || undefined,
        trangThai: (filterStatus as HoSoVay['trangThai']) || undefined,
      });
      setLoans(response.data.items);
      setPagination((prev) => ({
        ...prev,
        totalCount: response.data.totalCount,
        totalPages: Math.ceil(response.data.totalCount / prev.pageSize),
      }));
    } catch (error) {
      console.error('Failed to load loans:', error);
      setListError('Không thể tải danh sách hồ sơ. Kiểm tra kết nối và thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const loadProducts = async () => {
    try {
      const response = await sanPhamVayApi.getAll({ pageSize: 100 });
      setProducts(response.data.items.map((p) => ({ maSanPham: p.maSanPham, tenSanPham: p.tenSanPham })));
    } catch (error) {
      console.error('Failed to load products:', error);
    }
  };

  const loadCustomers = async () => {
    try {
      const response = await khachHangApi.getAll({ pageSize: 100 });
      setCustomers(response.data.items.map((c) => ({ maKhachHang: c.maKhachHang, hoTen: c.hoTen })));
    } catch (error) {
      console.error('Failed to load customers:', error);
    }
  };

  const handleSave = async () => {
    if (!formData.maKhachHang || !formData.maSanPham) {
      setError('Vui lòng chọn khách hàng và sản phẩm vay.');
      return;
    }
    if (formData.soTienDeNghi <= 0 || formData.soTienDeNghi > 9999999999999999) {
      setError('Số tiền đề nghị phải lớn hơn 0 và không vượt quá giới hạn cho phép.');
      return;
    }
    if (formData.kyHanThang <= 0) {
      setError('Kỳ hạn vay phải lớn hơn 0 tháng.');
      return;
    }
    if (!formData.mucDich.trim()) {
      setError('Vui lòng nhập mục đích vay.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await hoSoVayApi.create(formData);
      setModalOpen(false);
      loadLoans();
      setFormData({
        maKhachHang: 0,
        maSanPham: 0,
        soTienDeNghi: 0,
        kyHanThang: 12,
        mucDich: '',
      });
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } };
      setError(error.response?.data?.message || 'Không thể lưu hồ sơ. Vui lòng kiểm tra lại dữ liệu và thử lại.');
    } finally {
      setSaving(false);
    }
  };

  const handleOpenStatusModal = (loan: HoSoVay) => {
    setSelectedLoan(loan);
    setNewStatus(loan.trangThai);
    setStatusModalOpen(true);
  };

  const handleUpdateStatus = async () => {
    if (!selectedLoan) return;
    setSaving(true);
    try {
      await hoSoVayApi.updateStatus(selectedLoan.maHoSo, newStatus as HoSoVay['trangThai']);
      setStatusModalOpen(false);
      loadLoans();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } };
      setError(error.response?.data?.message || 'Cập nhật thất bại');
    } finally {
      setSaving(false);
    }
  };

  const handleViewDetail = async (loan: HoSoVay) => {
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailData(null);
    setError('');
    try {
      const res = await hoSoVayApi.getById(loan.maHoSo);
      setDetailData(res.data);
    } catch (err) {
      console.error('Failed to load detail:', err);
      setError('Không thể tải chi tiết hồ sơ. Vui lòng thử lại.');
    } finally {
      setDetailLoading(false);
    }
  };

  const pipelineStages = [
    { key: 'MOI', label: 'Mới tiếp nhận', description: 'Hồ sơ vừa tạo hoặc chưa nộp' },
    { key: 'DA_NOP', label: 'Đã nộp', description: 'Đã chuyển vào luồng xử lý' },
    { key: 'DANG_XEM_XET', label: 'Đang xem xét', description: 'Đang kiểm tra thông tin và tài liệu' },
    { key: 'DANG_THAM_DINH', label: 'Đang thẩm định', description: 'Đang đánh giá rủi ro tín dụng' },
    { key: 'CHO_PHE_DUYET', label: 'Chờ phê duyệt', description: 'Sẵn sàng chuyển sang bước quyết định' },
  ] as const;

  const pipelineData = useMemo(() => pipelineStages.map((stage) => ({
    ...stage,
    loans: loans.filter((loan) => loan.trangThai === stage.key),
  })), [loans]);

  const totalPipelineValue = useMemo(() => loans.reduce((sum, loan) => sum + loan.soTienDeNghi, 0), [loans]);

  const nextActionForStatus = (status: HoSoVay['trangThai']) => {
    const actions: Partial<Record<HoSoVay['trangThai'], { path: string; label: string }>> = {
      MOI: { path: '/loans', label: 'Cập nhật trạng thái' },
      DA_NOP: { path: '/loans', label: 'Cập nhật trạng thái' },
      DANG_XEM_XET: { path: '/loans', label: 'Cập nhật trạng thái' },
      DU_TAI_LIEU: { path: '/appraisal', label: 'Mở thẩm định' },
      DANG_THAM_DINH: { path: '/approval', label: 'Mở hàng chờ phê duyệt' },
      CHO_PHE_DUYET: { path: '/approval', label: 'Mở hàng chờ phê duyệt' },
      DA_PHE_DUYET: { path: '/contracts', label: 'Mở hợp đồng' },
      DA_LAP_HOP_DONG: { path: '/contracts', label: 'Mở hợp đồng' },
      DA_GIAI_NGAN: { path: '/payments', label: 'Mở thanh toán' },
    };
    return actions[status] ?? null;
  };

  const columns = [
    {
      key: 'maHoSoHienThi',
      title: 'Mã hồ sơ',
      render: (r: HoSoVay) => (
        <span className="font-medium text-jade-700">{r.maHoSoHienThi}</span>
      ),
    },
    {
      key: 'tenKhachHang',
      title: 'Khách hàng',
      render: (r: HoSoVay) => (
        <div>
          <p className="font-medium">{r.tenKhachHang}</p>
          <p className="text-xs text-slate-500">{r.tenSanPham}</p>
        </div>
      ),
    },
    {
      key: 'soTienDeNghi',
      title: 'Số tiền',
      align: 'right' as const,
      render: (r: HoSoVay) => formatCurrency(r.soTienDeNghi),
    },
    { key: 'kyHanThang', title: 'Kỳ hạn', align: 'center' as const, render: (r: HoSoVay) => `${r.kyHanThang} tháng` },
    {
      key: 'trangThai',
      title: 'Trạng thái',
      render: (r: HoSoVay) => {
        const config = TRANG_THAI_HO_SO[r.trangThai as keyof typeof TRANG_THAI_HO_SO];
        return (
          <StatusBadge
            status={r.trangThai}
            label={config?.label}
            color={config?.color as 'blue' | 'green' | 'yellow' | 'red' | 'purple' | 'cyan' | 'teal' | 'orange' | 'emerald' | 'gray'}
          />
        );
      },
    },
    { key: 'ngayTao', title: 'Ngày tạo', render: (r: HoSoVay) => formatDate(r.ngayTao) },
    {
      key: 'actions',
      title: '',
      width: '100px',
      align: 'center' as const,
      render: (r: HoSoVay) => (
        <div className="flex gap-2 justify-center">
          {can(PERM.UPDATE_LOAN_STATUS) && (
            <button onClick={() => handleOpenStatusModal(r)} className="rounded-md p-1.5 text-jade-700 transition-colors hover:bg-slate-100" title="Đổi trạng thái">
              <Edit2 size={16} />
            </button>
          )}
          <button
            type="button"
            onClick={() => handleViewDetail(r)}
            className="rounded-md p-1.5 text-jade-700 transition-colors hover:bg-slate-100"
            title="Xem chi tiết"
            aria-label="Xem chi tiết hồ sơ"
          >
            <Eye size={16} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Luồng xử lý hồ sơ vay"
        subtitle="Theo dõi từng hồ sơ theo giai đoạn, nhận diện điểm nghẽn và mở nhanh bước xử lý tiếp theo."
        actions={<><ExportButton label="hồ sơ vay" onExport={(format) => exportApi.exportHoSoVay({ format, search: search || undefined, trangThai: (filterStatus as HoSoVay['trangThai']) || undefined })} />{can(PERM.CREATE_LOAN) && <Button leftIcon={<Plus size={18} />} onClick={() => { setError(''); setModalOpen(true); }}>Tạo hồ sơ mới</Button>}</>}
      />

      <section aria-label="Các giai đoạn xử lý hồ sơ" className="overflow-hidden rounded-panel border border-slate-200 bg-white">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-sm font-semibold text-[#123B5D]">Tiến trình danh mục</h2>
            <p className="mt-1 text-xs text-slate-500">{pagination.totalCount.toLocaleString('vi-VN')} hồ sơ · {formatCurrency(totalPipelineValue)} trong trang hiện tại</p>
          </div>
          <span className="text-xs text-slate-500">Chọn giai đoạn để lọc hàng chờ</span>
        </div>
        <div className="grid divide-y divide-slate-200 sm:grid-cols-2 sm:divide-x sm:divide-y-0 xl:grid-cols-5">
          {pipelineData.map((stage, index) => {
            const selected = filterStatus === stage.key;
            const stageColor = index === 4 ? 'bg-amber-500' : 'bg-[#0F766E]';
            return <button
              key={stage.key}
              type="button"
              aria-pressed={selected}
              onClick={() => { setFilterStatus(selected ? '' : stage.key); setPagination((prev) => ({ ...prev, pageNumber: 1 })); }}
              className={`group min-h-[112px] p-4 text-left transition-colors focus-visible:relative focus-visible:z-10 sm:p-5 ${selected ? 'bg-[#E8F2F2]' : 'bg-white hover:bg-slate-50'}`}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[13px] font-semibold text-slate-800"><span className={`h-2 w-2 rounded-full ${stageColor}`} />{stage.label}</span>
                <span className="text-2xl font-semibold tabular-nums text-[#123B5D]">{stage.loans.length}</span>
              </span>
              <span className="mt-2 block text-xs leading-5 text-slate-500">{stage.description}</span>
              <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-[#0F766E]">{selected ? 'Đang lọc giai đoạn' : 'Xem hàng chờ'} <ArrowRight size={12} aria-hidden="true" /></span>
            </button>;
          })}
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-200 bg-slate-50/70 px-5 py-3 text-xs text-slate-600 sm:px-6">
          <span className="font-semibold text-slate-700">Theo dõi khác:</span>
          {(['DU_TAI_LIEU', 'DA_PHE_DUYET', 'DA_LAP_HOP_DONG', 'DA_GIAI_NGAN', 'DA_DONG', 'TU_CHOI'] as const).map((status) => {
            const count = loans.filter((loan) => loan.trangThai === status).length;
            const label = TRANG_THAI_HO_SO[status]?.label || status;
            return <button key={status} type="button" onClick={() => { setFilterStatus(filterStatus === status ? '' : status); setPagination((prev) => ({ ...prev, pageNumber: 1 })); }} className={`inline-flex items-center gap-1.5 rounded px-1.5 py-1 transition-colors hover:bg-white ${filterStatus === status ? 'font-semibold text-[#0F766E]' : ''}`} aria-pressed={filterStatus === status}><span className={`h-1.5 w-1.5 rounded-full ${getDotClass(status)}`} />{label}<strong className="tabular-nums text-slate-800">{count}</strong></button>;
          })}
        </div>
      </section>

      <FilterBar>
        <div className="min-w-0 flex-1"><Input label="Tìm theo mã hồ sơ hoặc khách hàng" placeholder="Ví dụ: HS-2024-001 hoặc Nguyễn Văn A" value={search} onChange={(e) => { setSearch(e.target.value); setPagination((prev) => ({ ...prev, pageNumber: 1 })); }} leftIcon={<Search size={18} />} /></div>
        <div className="w-full sm:w-64"><Select label="Trạng thái hồ sơ" value={filterStatus} onChange={(value) => { setFilterStatus(String(value)); setPagination((prev) => ({ ...prev, pageNumber: 1 })); }} options={[{ value: '', label: 'Tất cả trạng thái' }, ...Object.entries(TRANG_THAI_HO_SO).map(([key, val]) => ({ value: key, label: val.label }))]} /></div>
        {(search || filterStatus) && <button type="button" onClick={() => { setSearch(''); setFilterStatus(''); setPagination((prev) => ({ ...prev, pageNumber: 1 })); }} className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-md px-3 text-sm font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"><X size={15} />Xóa lọc</button>}
      </FilterBar>

      {/* Table */}
      {listError ? (
        <div role="alert" className="flex flex-col items-center justify-center rounded-lg border border-red-200 bg-red-50 px-5 py-14 text-center">
          <p className="text-sm font-semibold text-[#8f1d14]">Không tải được danh sách hồ sơ</p>
          <p className="mt-1 text-sm text-red-800">{listError}</p>
          <button type="button" onClick={() => void loadLoans()} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-md bg-[#b42318] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#8f1d14]"><RefreshCw size={15} />Thử lại</button>
        </div>
      ) : !loading && loans.length === 0 ? (
        <div className="rounded-lg border border-[#e3eaf2] bg-white px-5 py-14 text-center motion-safe:animate-[page-enter_200ms_var(--ease-enter)]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400"><FileText size={20} /></div>
          <h2 className="mt-3 text-sm font-semibold text-slate-900">{search || filterStatus ? 'Không tìm thấy hồ sơ phù hợp' : 'Chưa có hồ sơ vay'}</h2>
          <p className="mx-auto mt-1 max-w-md text-[13px] text-slate-500">{search || filterStatus ? 'Thử thay đổi từ khóa hoặc trạng thái lọc.' : 'Hồ sơ vay mới sẽ xuất hiện tại đây khi được tạo.'}</p>
          {(search || filterStatus) && <button type="button" onClick={() => { setSearch(''); setFilterStatus(''); }} className="mt-3 text-sm font-semibold text-jade-700 underline underline-offset-4">Xóa bộ lọc</button>}
        </div>
      ) : (
        <SectionCard
          title="Danh sách hồ sơ"
          description={`${pagination.totalCount.toLocaleString('vi-VN')} kết quả · Sắp xếp theo thời điểm tạo gần nhất`}
          meta={<span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Đồng bộ với hệ thống</span>}
        >
          <div className="hidden border-b border-slate-100 px-5 py-3 text-xs text-slate-500 sm:flex sm:items-center sm:justify-between"><span>Danh sách theo bộ lọc hiện tại</span><span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-jade-500" />Có thể mở chi tiết hồ sơ</span></div>
          <Table columns={columns} data={loans} loading={loading} emptyText="Không có hồ sơ vay" onRowClick={handleViewDetail} />
          <Pagination
            currentPage={pagination.pageNumber}
            totalPages={pagination.totalPages}
            totalItems={pagination.totalCount}
            pageSize={pagination.pageSize}
            onPageChange={(page) => setPagination((prev) => ({ ...prev, pageNumber: page }))}
            onPageSizeChange={(size) => setPagination((prev) => ({ ...prev, pageSize: size, pageNumber: 1 }))}
          />
        </SectionCard>
      )}

      {/* Modal Tạo hồ sơ */}
      <Modal open={modalOpen} onClose={() => { setError(''); setModalOpen(false); }} title="Tạo hồ sơ vay mới" size="lg"
        footer={<><Button variant="outline" onClick={() => { setError(''); setModalOpen(false); }}>Hủy</Button><Button loading={saving} onClick={handleSave}>Lưu hồ sơ</Button></>}>
        {error && <div role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}
        <div className="mb-5 flex items-center gap-3 rounded-panel border border-jade-100 bg-jade-50/60 px-4 py-3"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-jade-700"><FileText size={16} /></span><div><p className="text-sm font-semibold text-slate-900">Khởi tạo hồ sơ tín dụng</p><p className="mt-0.5 text-xs text-slate-500">Chọn đúng khách hàng, sản phẩm và nhu cầu vay để bắt đầu quy trình.</p></div></div>
        <div className="mb-2 text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">Người vay và sản phẩm</div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label="Khách hàng"
            value={formData.maKhachHang}
            onChange={(value) => { setError(''); setFormData({ ...formData, maKhachHang: Number(value) }); }}
            options={customers.map((c) => ({ value: c.maKhachHang, label: c.hoTen }))}
          />
          <Select
            label="Sản phẩm vay"
            value={formData.maSanPham}
            onChange={(value) => { setError(''); setFormData({ ...formData, maSanPham: Number(value) }); }}
            options={products.map((p) => ({ value: p.maSanPham, label: p.tenSanPham }))}
          />
          <Input label="Số tiền đề nghị" type="number" min="1" max="9999999999999999" step="100000" value={formData.soTienDeNghi} onChange={(e) => { setError(''); setFormData({ ...formData, soTienDeNghi: Number(e.target.value) }); }} helperText="Tối đa 9.999.999.999.999.999đ" />
          <Input label="Kỳ hạn (tháng)" type="number" min="1" max="600" value={formData.kyHanThang} onChange={(e) => { setError(''); setFormData({ ...formData, kyHanThang: Number(e.target.value) }); }} helperText="Nhập số tháng vay" />
          <Input label="Mục đích vay" placeholder="Ví dụ: Bổ sung vốn kinh doanh, sửa chữa nhà..." value={formData.mucDich} onChange={(e) => { setError(''); setFormData({ ...formData, mucDich: e.target.value }); }} className="sm:col-span-2" />
        </div>
      </Modal>

      {/* Modal Đổi trạng thái */}
      <Modal open={statusModalOpen} onClose={() => setStatusModalOpen(false)} title="Đổi trạng thái hồ sơ" size="md"
        footer={<><Button variant="outline" type="button" onClick={() => setStatusModalOpen(false)}>Hủy</Button><Button type="button" loading={saving} onClick={handleUpdateStatus}>Cập nhật</Button></>}>
        {selectedLoan && (
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p><strong>Mã hồ sơ:</strong> {selectedLoan.maHoSoHienThi}</p>
              <p><strong>Khách hàng:</strong> {selectedLoan.tenKhachHang}</p>
              <p><strong>Trạng thái hiện tại:</strong> {TRANG_THAI_HO_SO[selectedLoan.trangThai as keyof typeof TRANG_THAI_HO_SO]?.label}</p>
            </div>
            <Select
              label="Trạng thái mới"
              value={newStatus}
              onChange={(value) => setNewStatus(String(value))}
              options={(LUC_TRANG_THAI_CHO_PHEP[selectedLoan.trangThai as keyof typeof LUC_TRANG_THAI_CHO_PHEP] ?? [])
                .map((key) => ({ value: key, label: TRANG_THAI_HO_SO[key].label }))}
              placeholder="Chọn trạng thái được phép"
            />
          </div>
        )}
      </Modal>

      {/* Detail workspace drawer */}
      {detailOpen && <div className="fixed inset-0 z-[60] flex justify-end">
        <button type="button" aria-label="Đóng chi tiết hồ sơ" onClick={() => setDetailOpen(false)} className="absolute inset-0 bg-ink/55 motion-safe:animate-[backdrop-in_180ms_var(--ease-enter)]" />
        <aside role="dialog" aria-modal="true" aria-labelledby="loan-detail-title" className="relative flex h-full w-full max-w-[720px] flex-col border-l border-[#dfe6ee] bg-white shadow-menu motion-safe:animate-[drawer-in_300ms_var(--ease-enter)]">
          <div className="flex shrink-0 items-center justify-between border-b border-[#eef2f7] bg-white px-5 py-4 sm:px-7">
            <div>
              <h2 id="loan-detail-title" className="text-lg font-semibold tracking-tight text-slate-950">Chi tiết hồ sơ vay</h2>
            </div>
            <button type="button" aria-label="Đóng" onClick={() => setDetailOpen(false)} className="flex h-9 w-9 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900">
              <X size={18} />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
        {detailLoading ? (
          <div className="flex min-h-40 items-center justify-center text-sm text-slate-500">Đang tải chi tiết...</div>
        ) : error && !detailData ? (
          <div role="alert" className="flex min-h-40 flex-col items-center justify-center text-center">
            <p className="text-sm font-semibold text-[#8f1d14]">{error}</p>
            <button type="button" onClick={() => selectedLoan && void handleViewDetail(selectedLoan)} className="mt-3 text-sm font-semibold text-jade-700 underline underline-offset-4">Thử lại</button>
          </div>
        ) : detailData ? (
          <div className="space-y-4">
            {/* Header card với trạng thái */}
            <div className="rounded-lg border border-[#e3eaf2] bg-ink p-5 text-white">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-md bg-white/10 text-jade-400"><FileText size={17} /></span>
                  <div>
                    <p className="text-[13px] font-semibold">{detailData.maHoSoHienThi}</p>
                    <p className="text-xs text-slate-400">Hồ sơ vay tín dụng</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <StatusBadge
                    status={detailData.trangThai}
                    label={TRANG_THAI_HO_SO[detailData.trangThai as keyof typeof TRANG_THAI_HO_SO]?.label || detailData.trangThai}
                    color={(TRANG_THAI_HO_SO[detailData.trangThai as keyof typeof TRANG_THAI_HO_SO]?.color as any) || 'gray'}
                  />
                  {can(PERM.UPDATE_LOAN_STATUS) && <Button size="sm" variant="outline" onClick={() => handleOpenStatusModal(detailData)} leftIcon={<Edit2 size={14} />}>Cập nhật trạng thái</Button>}
                </div>
              </div>
              <p className="mt-5 text-2xl font-semibold tracking-tight text-white tabular-nums">{formatCurrency(detailData.soTienDeNghi)}</p>
              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4 text-[13px]">
                <div>
                  <dt className="text-xs text-slate-400">Cán bộ tạo</dt>
                  <dd className="mt-1 font-medium text-white">{detailData.tenCanBo}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400">Ngày tạo</dt>
                  <dd className="mt-1 font-medium text-white">{formatDateTime(detailData.ngayTao)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400">Ngày nộp</dt>
                  <dd className="mt-1 font-medium text-white">{detailData.ngayNop ? formatDate(detailData.ngayNop) : <span className="text-slate-400">Chưa nộp</span>}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400">Số tiền đề nghị</dt>
                  <dd className="mt-1 font-semibold text-jade-400 tabular-nums">{formatCurrency(detailData.soTienDeNghi)}</dd>
                </div>
              </dl>
            </div>

            {/* Thông tin khách hàng */}
            <section className="rounded-lg border border-[#e3eaf2] bg-white p-5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-navy-50 text-navy-700"><User size={15} /></span>
                <h3 className="text-[13px] font-semibold text-slate-900">Thông tin khách hàng</h3>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Mã khách hàng</p>
                  <p className="mt-0.5 font-medium text-slate-800">#{detailData.maKhachHang}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Họ tên</p>
                  <p className="mt-0.5 font-medium text-slate-800">{detailData.tenKhachHang}</p>
                </div>
              </dl>
            </section>

            {/* Thông tin sản phẩm */}
            <section className="rounded-lg border border-[#e3eaf2] bg-white p-5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-navy-50 text-navy-700"><Package size={15} /></span>
                <h3 className="text-[13px] font-semibold text-slate-900">Sản phẩm vay</h3>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Mã sản phẩm</p>
                  <p className="mt-0.5 font-medium text-slate-800">#{detailData.maSanPham}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Tên sản phẩm</p>
                  <p className="mt-0.5 font-medium text-slate-800">{detailData.tenSanPham}</p>
                </div>
              </dl>
            </section>

            {/* Thông tin khoản vay */}
            <section className="rounded-lg border border-[#e3eaf2] bg-white p-5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-jade-50 text-jade-700"><DollarSign size={15} /></span>
                <h3 className="text-[13px] font-semibold text-slate-900">Thông tin khoản vay</h3>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Kỳ hạn</p>
                  <p className="mt-0.5 font-medium text-slate-800">{detailData.kyHanThang} tháng</p>
                </div>
                <div className="col-span-2">
                  <p className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Briefcase size={13} /> Mục đích vay
                  </p>
                  <p className="mt-1.5 rounded-md bg-slate-50 p-3 text-[13px] leading-6 text-slate-700">
                    {detailData.mucDich || <span className="text-slate-400 italic">Không có</span>}
                  </p>
                </div>
              </div>
            </section>

            {/* Workflow tiến trình */}
            <section className="rounded-lg border border-[#e3eaf2] bg-white p-5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-amber-50 text-amber-600"><ClipboardCheck size={15} /></span>
                <h3 className="text-[13px] font-semibold text-slate-900">Tiến trình xử lý</h3>
              </div>
              <div className="mt-5">
                {['MOI', 'DANG_THAM_DINH', 'CHO_PHE_DUYET', 'DA_PHE_DUYET', 'DA_LAP_HOP_DONG', 'DA_GIAI_NGAN'].map((status, idx, arr) => {
                  const currentIdx = arr.indexOf(detailData.trangThai);
                  const isReached = currentIdx >= idx;
                  const isCurrent = detailData.trangThai === status;
                  return (
                    <div key={status} className="flex items-center gap-3 py-2">
                      <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold transition-colors ${
                        isCurrent
                          ? 'bg-jade-600 text-white ring-4 ring-jade-100'
                          : isReached
                          ? 'bg-jade-100 text-jade-700'
                          : 'bg-slate-100 text-slate-400'
                      }`}>
                        {idx + 1}
                      </div>
                      <p className={`text-[13px] ${isCurrent ? 'font-semibold text-slate-950' : isReached ? 'text-slate-700' : 'text-slate-400'}`}>
                        {TRANG_THAI_HO_SO[status as keyof typeof TRANG_THAI_HO_SO]?.label || status}
                      </p>
                      {isCurrent && <span className="ml-auto rounded bg-jade-50 px-2 py-0.5 text-[11px] font-semibold text-jade-700">Hiện tại</span>}
                    </div>
                  );
                })}
              </div>
            </section>

            {(() => {
              const nextAction = nextActionForStatus(detailData.trangThai);
              return nextAction ? <div className="flex items-center justify-between gap-3 rounded-panel border border-jade-100 bg-jade-50/60 px-4 py-3"><div><p className="text-xs font-semibold uppercase tracking-[0.1em] text-jade-700">Bước tiếp theo</p><p className="mt-1 text-sm text-slate-700">Hồ sơ đang sẵn sàng cho bước xử lý tiếp theo.</p></div><Link to={nextAction.path} className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-jade-700 hover:text-jade-800">{nextAction.label}<ArrowRight size={15} /></Link></div> : <div className="flex items-center gap-2 rounded-panel border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600"><CheckCircle2 size={16} className="text-slate-400" />Hồ sơ đã hoàn tất hoặc không còn bước chuyển tiếp.</div>;
            })()}
          </div>
        ) : (
          <div className="py-10 text-center text-[13px] text-slate-500">Không có dữ liệu</div>
        )}
          </div>
        </aside>
      </div>}
    </div>
  );
};

export default LoanList;
