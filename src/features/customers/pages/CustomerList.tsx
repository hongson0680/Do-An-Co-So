import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle, Building2, Calendar, Edit2, FileText, Mail, MapPin, Pencil,
  Phone, Plus, RefreshCw, Search, ShieldCheck, Trash2, User, UserRound, X,
} from 'lucide-react';
import { khachHangApi, KhachHang, CreateKhachHangDTO } from '../../../api/khachhang.api';
import { exportApi } from '../../../api/export.api';
import Table, { Pagination } from '../../../components/common/Table';
import Button from '../../../components/common/Button';
import Input from '../../../components/common/Input';
import Modal from '../../../components/common/Modal';
import Select from '../../../components/common/Select';
import StatusBadge from '../../../components/common/StatusBadge';
import ExportButton from '../../../components/common/ExportButton';
import PageHeader from '../../../components/common/PageHeader';
import SectionCard from '../../../components/common/SectionCard';
import StatTile from '../../../components/common/StatTile';
import FilterBar from '../../../components/common/FilterBar';
import { formatDate, formatDateTime } from '../../../utils/formatters';
import { LOAI_KHACH_HANG, MUC_DO_RUI_RO } from '../../../utils/constants';
import { PERM } from '../../../utils/permissions';
import { usePermission } from '../../../hooks/usePermission';

type FieldErrors = Partial<Record<'hoTen' | 'soGiayTo' | 'soDienThoai' | 'email', string>>;

const getInitials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('') || 'KH';

const CustomerList = () => {
  const { can } = usePermission();
  const [customers, setCustomers] = useState<KhachHang[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [pagination, setPagination] = useState({
    pageNumber: 1,
    pageSize: 10,
    totalCount: 0,
    totalPages: 0,
  });
  const [search, setSearch] = useState('');
  const [filterLoai, setFilterLoai] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<KhachHang | null>(null);
  const [formData, setFormData] = useState<CreateKhachHangDTO>({
    loaiKhachHang: 'CA_NHAN',
    hoTen: '',
    soGiayTo: '',
  });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  // Customer profile drawer
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileCustomer, setProfileCustomer] = useState<KhachHang | null>(null);

  // Xóa xác nhận
  const [deleteTarget, setDeleteTarget] = useState<KhachHang | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const getSaveErrorMessage = (error: unknown) => {
    const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message || '';
    const isDuplicateEmail = /UQ_khach_hang_email|duplicate key.*email|email.*(đã tồn tại|already exists)|trùng.*email/i.test(message);
    if (isDuplicateEmail) return 'Email này đã được sử dụng cho một khách hàng khác. Vui lòng kiểm tra lại hoặc nhập email khác.';

    const isDuplicateIdentityDocument = /UQ_khach_hang_giayto|duplicate key.*(giayto|giấy tờ)|giayto.*(đã tồn tại|already exists)|giấy tờ.*(đã tồn tại|already exists)|trùng.*(giayto|giấy tờ)/i.test(message);
    if (isDuplicateIdentityDocument) return 'Số giấy tờ này đã được sử dụng cho một khách hàng khác. Vui lòng kiểm tra lại hoặc nhập số giấy tờ khác.';

    const isInvalidIdentityDocument = /CK_khach_hang_giayto|CHECK constraint.*(giayto|giấy tờ)|column ['"]?so_giay_to/i.test(message);
    if (isInvalidIdentityDocument) return 'Số giấy tờ không hợp lệ. Vui lòng kiểm tra độ dài và chỉ nhập chữ số, không chứa khoảng trắng hoặc ký tự đặc biệt.';

    return message || 'Không thể lưu thông tin khách hàng. Vui lòng kiểm tra dữ liệu và thử lại.';
  };

  useEffect(() => {
    loadCustomers();
  }, [pagination.pageNumber, pagination.pageSize, search, filterLoai]);

  // Escape closes the profile drawer + lock body scroll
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

  const loadCustomers = async () => {
    setLoading(true);
    setListError('');
    try {
      const response = await khachHangApi.getAll({
        pageNumber: pagination.pageNumber,
        pageSize: pagination.pageSize,
        search: search || undefined,
        loaiKhachHang: filterLoai || undefined,
      });
      setCustomers(response.data.items);
      setPagination((prev) => ({
        ...prev,
        totalCount: response.data.totalCount,
        totalPages: Math.ceil(response.data.totalCount / prev.pageSize),
      }));
    } catch (error) {
      console.error('Failed to load customers:', error);
      setListError('Không thể tải danh sách khách hàng. Kiểm tra kết nối và thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const individualCount = customers.filter((c) => c.loaiKhachHang === 'CA_NHAN').length;
  const enterpriseCount = customers.filter((c) => c.loaiKhachHang === 'DOANH_NGHIEP').length;

  const riskDistribution = useMemo(() => {
    const counts = { Thap: 0, TrungBinh: 0, Cao: 0 };
    for (const customer of customers) counts[customer.mucDoRuiRo as keyof typeof counts] += 1;
    return counts;
  }, [customers]);

  const openProfile = (customer: KhachHang) => {
    setProfileCustomer(customer);
    setProfileOpen(true);
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    const errors: FieldErrors = {};
    if (!formData.hoTen.trim()) errors.hoTen = 'Vui lòng nhập họ tên.';
    if (!formData.soGiayTo.trim()) {
      errors.soGiayTo = 'Vui lòng nhập số giấy tờ.';
    } else if (!/^\d{5,12}$/.test(formData.soGiayTo.trim())) {
      errors.soGiayTo = 'Số giấy tờ gồm 5–12 chữ số, không có khoảng trắng hoặc ký tự đặc biệt.';
    }
    if (formData.soDienThoai && !/^[\d+\-\s]{8,15}$/.test(formData.soDienThoai.trim())) {
      errors.soDienThoai = 'Số điện thoại chưa hợp lệ (8–15 chữ số).';
    }
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      errors.email = 'Địa chỉ email chưa hợp lệ.';
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    setSaveError('');
    try {
      if (editingCustomer) {
        await khachHangApi.update(editingCustomer.maKhachHang, formData);
      } else {
        await khachHangApi.create(formData);
      }
      setModalOpen(false);
      loadCustomers();
    } catch (error) {
      console.error('Failed to save:', error);
      setSaveError(getSaveErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (customer: KhachHang) => {
    setEditingCustomer(customer);
    setFieldErrors({});
    setSaveError('');
    setFormData({
      loaiKhachHang: customer.loaiKhachHang,
      hoTen: customer.hoTen,
      soGiayTo: customer.soGiayTo,
      gioiTinh: customer.gioiTinh,
      ngaySinh: customer.ngaySinh,
      soDienThoai: customer.soDienThoai,
      email: customer.email,
      diaChi: customer.diaChi,
      ngheNghiep: customer.ngheNghiep,
    });
    setModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await khachHangApi.delete(deleteTarget.maKhachHang);
      setDeleteTarget(null);
      loadCustomers();
    } catch (error) {
      console.error('Failed to delete:', error);
      setDeleteError((error as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Không thể xóa khách hàng. Vui lòng thử lại.');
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
      key: 'hoTen',
      title: 'Khách hàng',
      render: (r: KhachHang) => (
        <div className="flex items-center gap-3">
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${r.loaiKhachHang === 'CA_NHAN' ? 'bg-jade-50 text-jade-700' : 'bg-navy-50 text-navy-700'}`}>
            {getInitials(r.hoTen)}
          </span>
          <div>
            <p className="font-medium">{r.hoTen}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">CCCD/MST: {r.soGiayTo}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'loaiKhachHang',
      title: 'Loại',
      render: (r: KhachHang) => (
        <StatusBadge
          status={r.loaiKhachHang}
          label={LOAI_KHACH_HANG[r.loaiKhachHang]?.label}
          color={LOAI_KHACH_HANG[r.loaiKhachHang]?.color as 'blue' | 'purple'}
        />
      ),
    },
    {
      key: 'soDienThoai',
      title: 'Liên hệ',
      render: (r: KhachHang) => (
        <div className="space-y-1 text-[13px] text-slate-700">
          <p className="flex items-center gap-1.5"><Phone size={13} className="text-slate-400" />{r.soDienThoai || '—'}</p>
          <p className="flex items-center gap-1.5"><Mail size={13} className="text-slate-400" />{r.email || '—'}</p>
        </div>
      ),
    },
    {
      key: 'mucDoRuiRo',
      title: 'Rủi ro',
      render: (r: KhachHang) => {
        const config = MUC_DO_RUI_RO[r.mucDoRuiRo as keyof typeof MUC_DO_RUI_RO];
        return (
          <StatusBadge
            status={r.mucDoRuiRo}
            label={config?.label}
            color={config?.color as 'green' | 'yellow' | 'red'}
          />
        );
      },
    },
    {
      key: 'ngayTao',
      title: 'Cập nhật',
      render: (r: KhachHang) => (
        <div>
          <p className="text-[13px] text-slate-700">{formatDate(r.ngayCapNhat)}</p>
          <p className="text-xs text-slate-400">Tạo {formatDate(r.ngayTao)}</p>
        </div>
      ),
    },
    {
      key: 'actions',
      title: '',
      width: '110px',
      align: 'center' as const,
      render: (r: KhachHang) => (
        <div className="flex items-center justify-center gap-2">
          {can(PERM.EDIT_CUSTOMER) && (
            <button
              onClick={(event) => { event.stopPropagation(); handleEdit(r); }}
              className="rounded-md p-1.5 text-jade-700 transition-colors hover:bg-slate-100"
              title="Sửa"
              aria-label="Sửa khách hàng"
            >
              <Edit2 size={16} />
            </button>
          )}
          {can(PERM.DELETE_CUSTOMER) && (
            <button
              onClick={(event) => { event.stopPropagation(); setDeleteTarget(r); setDeleteError(''); }}
              className="rounded-md p-1.5 text-[#b42318] transition-colors hover:bg-red-50"
              title="Xóa"
              aria-label="Xóa khách hàng"
            >
              <Trash2 size={16} />
            </button>
          )}
          <button
            type="button"
            onClick={(event) => { event.stopPropagation(); openProfile(r); }}
            className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            title="Xem hồ sơ"
            aria-label="Xem hồ sơ khách hàng"
          >
            <FileText size={16} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customer directory"
        subtitle="Danh bạ định danh, phân loại và quan hệ tín dụng của khách hàng."
        actions={<><ExportButton label="KH" onExport={(format) => exportApi.exportKhachHang({ format, search: search || undefined, loaiKhachHang: filterLoai || undefined })} />{can(PERM.CREATE_CUSTOMER) && <Button leftIcon={<Plus size={18} />} onClick={() => { setEditingCustomer(null); setFormData({ loaiKhachHang: 'CA_NHAN', hoTen: '', soGiayTo: '' }); setFieldErrors({}); setSaveError(''); setModalOpen(true); }}>Thêm khách hàng</Button>}</>}
      />

      <section aria-label="Chỉ số khách hàng" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Tổng khách hàng" value={pagination.totalCount.toLocaleString('vi-VN')} hint="Theo bộ lọc hiện tại" />
        <StatTile label="Trên trang · Cá nhân / DN" value={`${individualCount} / ${enterpriseCount}`} hint={`${customers.length} hồ sơ đang xem`} icon={<UserRound size={15} />} variant="jade" animateDelayMs={40} />
        <StatTile label="Rủi ro Cao" value={riskDistribution.Cao} hint="Trong trang hiện tại" icon={<ShieldCheck size={15} />} variant={riskDistribution.Cao > 0 ? 'danger' : 'success'} animateDelayMs={80} />
        <StatTile label="Rủi ro Thấp / Trung bình" value={`${riskDistribution.Thap} / ${riskDistribution.TrungBinh}`} hint="Trong trang hiện tại" icon={<Building2 size={15} />} variant="navy" animateDelayMs={120} />
      </section>

      <FilterBar>
        <div className="min-w-0 flex-1">
          <Input
            label="Tìm kiếm khách hàng"
            placeholder="Tìm theo tên, CCCD, mã khách hàng..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPagination((prev) => ({ ...prev, pageNumber: 1 })); }}
            leftIcon={<Search size={18} />}
          />
        </div>
        <div className="w-full sm:w-56">
          <Select
            label="Loại khách hàng"
            value={filterLoai}
            onChange={(value) => { setFilterLoai(String(value)); setPagination((prev) => ({ ...prev, pageNumber: 1 })); }}
            options={[
              { value: '', label: 'Tất cả' },
              { value: 'CA_NHAN', label: 'Cá nhân' },
              { value: 'DOANH_NGHIEP', label: 'Doanh nghiệp' },
            ]}
          />
        </div>
        {(search || filterLoai) && <button type="button" onClick={() => { setSearch(''); setFilterLoai(''); setPagination((prev) => ({ ...prev, pageNumber: 1 })); }} className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-md px-3 text-sm font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"><X size={15} />Xóa lọc</button>}
      </FilterBar>

      {/* Table */}
      {listError ? (
        <div role="alert" className="flex flex-col items-center justify-center rounded-lg border border-red-200 bg-red-50 px-5 py-14 text-center">
          <p className="text-sm font-semibold text-[#8f1d14]">Không tải được danh sách khách hàng</p>
          <p className="mt-1 text-sm text-red-800">{listError}</p>
          <button type="button" onClick={() => void loadCustomers()} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-md bg-[#b42318] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#8f1d14]"><RefreshCw size={15} />Thử lại</button>
        </div>
      ) : (
        <SectionCard
          title="Danh bạ khách hàng"
          description={`${pagination.totalCount.toLocaleString('vi-VN')} hồ sơ theo điều kiện lọc`}
          meta={<span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Hồ sơ định danh</span>}
        >
          <Table
            columns={columns}
            data={customers}
            loading={loading}
            emptyText="Không có khách hàng nào"
            emptyDescription={search || filterLoai ? 'Thử thay đổi từ khóa hoặc bộ lọc.' : 'Khách hàng mới sẽ xuất hiện tại đây khi được tạo.'}
            onRowClick={openProfile}
          />
          <Pagination
            currentPage={pagination.pageNumber}
            totalPages={pagination.totalPages}
            totalItems={pagination.totalCount}
            pageSize={pagination.pageSize}
            onPageChange={(page) =>
              setPagination((prev) => ({ ...prev, pageNumber: page }))
            }
            onPageSizeChange={(size) =>
              setPagination((prev) => ({ ...prev, pageSize: size, pageNumber: 1 }))
            }
          />
        </SectionCard>
      )}

      {/* Modal create / edit */}
      <Modal
        open={modalOpen}
        onClose={() => { setSaveError(''); setFieldErrors({}); setModalOpen(false); }}
        title={editingCustomer ? `Sửa hồ sơ ${editingCustomer.hoTen}` : 'Thêm khách hàng mới'}
        size="lg"
      >
        <form onSubmit={handleSave} className="flex flex-col gap-4" noValidate>
          {saveError && (
            <div className="flex items-start gap-3 rounded-control border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
              <span className="mt-0.5 font-bold" aria-hidden="true">!</span>
              <div>
                <p className="font-semibold">Không thể lưu khách hàng</p>
                <p className="mt-1 text-[13px] leading-5">{saveError}</p>
              </div>
            </div>
          )}

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">Định danh</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Select
                  label="Loại khách hàng"
                  value={formData.loaiKhachHang}
                  onChange={(value) =>
                    setFormData({ ...formData, loaiKhachHang: value as 'CA_NHAN' | 'DOANH_NGHIEP' })
                  }
                  options={[
                    { value: 'CA_NHAN', label: 'Cá nhân' },
                    { value: 'DOANH_NGHIEP', label: 'Doanh nghiệp' },
                  ]}
                />
              </div>
              <Input
                label="Họ tên / Tên đơn vị"
                value={formData.hoTen}
                onChange={(e) => { clearFieldError('hoTen'); setFormData({ ...formData, hoTen: e.target.value }); }}
                required
                error={fieldErrors.hoTen}
                helperText="Tên khách hàng hoặc tên doanh nghiệp"
              />
              <Input
                label="Số CCCD / Mã số thuế"
                value={formData.soGiayTo}
                onChange={(e) => { clearFieldError('soGiayTo'); setFormData({ ...formData, soGiayTo: e.target.value }); }}
                required
                error={fieldErrors.soGiayTo}
                helperText="5–12 chữ số, không dấu cách"
              />
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">Liên hệ</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Số điện thoại"
                value={formData.soDienThoai || ''}
                onChange={(e) => { clearFieldError('soDienThoai'); setFormData({ ...formData, soDienThoai: e.target.value }); }}
                error={fieldErrors.soDienThoai}
                helperText="8–15 chữ số, có dấu + nếu số quốc tế"
              />
              <Input
                label="Email"
                type="email"
                value={formData.email || ''}
                onChange={(e) => { clearFieldError('email'); setFormData({ ...formData, email: e.target.value }); }}
                error={fieldErrors.email}
              />
            </div>
          </div>

          {formData.loaiKhachHang === 'CA_NHAN' && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">Thông tin cá nhân</p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Ngày sinh"
                  type="date"
                  value={formData.ngaySinh || ''}
                  onChange={(e) => setFormData({ ...formData, ngaySinh: e.target.value })}
                />
                <Input
                  label="Nghề nghiệp"
                  value={formData.ngheNghiep || ''}
                  onChange={(e) => setFormData({ ...formData, ngheNghiep: e.target.value })}
                />
              </div>
            </div>
          )}

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">Địa chỉ</p>
            <Input
              label="Địa chỉ"
              value={formData.diaChi || ''}
              onChange={(e) => setFormData({ ...formData, diaChi: e.target.value })}
              className="col-span-2"
            />
          </div>

          {/* Footer buttons INSIDE the form */}
          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              loading={saving}
              disabled={saving}
            >
              {editingCustomer ? 'Lưu thay đổi' : 'Thêm khách hàng'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete confirmation */}
      <Modal
        open={deleteTarget !== null}
        onClose={() => { setDeleteTarget(null); setDeleteError(''); }}
        title="Xóa khách hàng"
        size="md"
      >
        {deleteTarget && (
          <div className="space-y-4">
            {deleteError && (
              <div role="alert" className="flex items-start gap-3 rounded-control border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                <p>{deleteError}</p>
              </div>
            )}
            <div className="flex items-start gap-3 rounded-control border border-amber-200 bg-amber-50 px-4 py-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700"><AlertTriangle size={17} /></span>
              <div>
                <p className="text-sm font-semibold text-amber-950">Thao tác không thể hoàn tác</p>
                <p className="mt-1 text-[13px] leading-5 text-amber-900">
                  Hồ sơ của <strong>{deleteTarget.hoTen}</strong> ({deleteTarget.soGiayTo}) sẽ bị xóa vĩnh viễn khỏi hệ thống.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-3">
              <Button variant="outline" type="button" onClick={() => { setDeleteTarget(null); setDeleteError(''); }}>Hủy</Button>
              <Button variant="danger" type="button" loading={deleting} onClick={() => void handleConfirmDelete()} leftIcon={<Trash2 size={15} />}>Xóa khách hàng</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Customer profile drawer */}
      {profileOpen && profileCustomer && (
        <div className="fixed inset-0 z-[60] flex justify-end">
          <button
            type="button"
            aria-label="Đóng hồ sơ khách hàng"
            onClick={() => setProfileOpen(false)}
            className="absolute inset-0 bg-ink/55 motion-safe:animate-[backdrop-in_180ms_var(--ease-enter)]"
          />
          <aside role="dialog" aria-modal="true" aria-labelledby="customer-profile-title" className="relative flex h-full w-full max-w-[560px] flex-col border-l border-[#dfe6ee] bg-white shadow-menu motion-safe:animate-[drawer-in_300ms_var(--ease-enter)]">
            <div className="flex shrink-0 items-center justify-between border-b border-[#eef2f7] bg-white px-5 py-4 sm:px-6">
              <h2 id="customer-profile-title" className="text-base font-semibold tracking-tight text-slate-950">Hồ sơ khách hàng</h2>
              <button
                type="button"
                aria-label="Đóng"
                onClick={() => setProfileOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                <X size={18} />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
              {/* Identity header */}
              <div className="rounded-panel border border-[#e3eaf2] bg-ink p-5 text-white">
                <div className="flex items-center gap-4">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white/10 text-lg font-bold text-jade-300">
                    {getInitials(profileCustomer.hoTen)}
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate text-lg font-semibold tracking-tight">{profileCustomer.hoTen}</h3>
                    <p className="mt-0.5 truncate text-xs text-slate-400">Mã KH #{profileCustomer.maKhachHang} · {profileCustomer.soGiayTo}</p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <StatusBadge
                    status={profileCustomer.loaiKhachHang}
                    label={LOAI_KHACH_HANG[profileCustomer.loaiKhachHang]?.label}
                    color={LOAI_KHACH_HANG[profileCustomer.loaiKhachHang]?.color as 'blue' | 'purple'}
                    size="sm"
                  />
                  {(() => {
                    const config = MUC_DO_RUI_RO[profileCustomer.mucDoRuiRo as keyof typeof MUC_DO_RUI_RO];
                    return (
                      <StatusBadge
                        status={profileCustomer.mucDoRuiRo}
                        label={`Rủi ro ${config?.label?.toLowerCase() ?? ''}`}
                        color={config?.color as 'green' | 'yellow' | 'red'}
                        size="sm"
                      />
                    );
                  })()}
                </div>
              </div>

              {/* Contact */}
              <section className="mt-4 qltd-panel p-5">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-md bg-jade-50 text-jade-700"><Phone size={15} /></span>
                  <h4 className="text-[13px] font-semibold text-slate-900">Liên hệ</h4>
                </div>
                <dl className="mt-4 grid grid-cols-1 gap-3 text-sm">
                  <div className="flex items-center gap-2 text-slate-700"><Phone size={14} className="text-slate-400" />{profileCustomer.soDienThoai || <span className="text-slate-400">Chưa có số điện thoại</span>}</div>
                  <div className="flex items-center gap-2 text-slate-700"><Mail size={14} className="text-slate-400" />{profileCustomer.email || <span className="text-slate-400">Chưa có email</span>}</div>
                  <div className="flex items-start gap-2 text-slate-700"><MapPin size={14} className="mt-0.5 shrink-0 text-slate-400" />{profileCustomer.diaChi || <span className="text-slate-400">Chưa có địa chỉ</span>}</div>
                </dl>
              </section>

              {/* Personal info */}
              {profileCustomer.loaiKhachHang === 'CA_NHAN' && (
                <section className="mt-4 qltd-panel p-5">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-md bg-navy-50 text-navy-700"><User size={15} /></span>
                    <h4 className="text-[13px] font-semibold text-slate-900">Thông tin cá nhân</h4>
                  </div>
                  <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-xs text-slate-500">Giới tính</p>
                      <p className="mt-0.5 font-medium text-slate-800">{profileCustomer.gioiTinh || '—'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Ngày sinh</p>
                      <p className="mt-0.5 font-medium text-slate-800">{profileCustomer.ngaySinh ? formatDate(profileCustomer.ngaySinh) : '—'}</p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-xs text-slate-500">Nghề nghiệp</p>
                      <p className="mt-0.5 font-medium text-slate-800">{profileCustomer.ngheNghiep || '—'}</p>
                    </div>
                  </dl>
                </section>
              )}

              {/* Metadata */}
              <section className="mt-4 qltd-panel p-5">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-100 text-slate-500"><Calendar size={15} /></span>
                  <h4 className="text-[13px] font-semibold text-slate-900">Thông tin hồ sơ</h4>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-slate-500">Ngày tạo</p>
                    <p className="mt-0.5 font-medium text-slate-800">{formatDateTime(profileCustomer.ngayTao)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Cập nhật lần cuối</p>
                    <p className="mt-0.5 font-medium text-slate-800">{formatDateTime(profileCustomer.ngayCapNhat)}</p>
                  </div>
                </dl>
              </section>

              {/* Actions */}
              <div className="mt-4 flex gap-2">
                {can(PERM.EDIT_CUSTOMER) && (
                  <Button variant="outline" size="sm" className="flex-1" onClick={() => { setProfileOpen(false); handleEdit(profileCustomer); }} leftIcon={<Pencil size={14} />}>Sửa hồ sơ</Button>
                )}
                {can(PERM.CREATE_LOAN) && (
                  <Link to="/loans" className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-control border border-jade-500 bg-white px-3 text-[13px] font-semibold text-jade-700 transition-colors hover:bg-jade-50">
                    <FileText size={14} /> Tạo hồ sơ vay
                  </Link>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};

export default CustomerList;
