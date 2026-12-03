import { useState, useEffect } from 'react';
import { User, Activity, Database, TrendingUp, Eye, X, Clock3 } from 'lucide-react';
import { auditLogApi, NhatKyHeThong, NhatKyThongKe, AUDIT_ACTIONS, AUDIT_ENTITIES } from '../../../api/auditlog.api';
import { exportApi } from '../../../api/export.api';
import Table from '../../../components/common/Table';
import Button from '../../../components/common/Button';
import Input from '../../../components/common/Input';
import Select from '../../../components/common/Select';
import Modal from '../../../components/common/Modal';
import Loading from '../../../components/common/Loading';
import ExportButton from '../../../components/common/ExportButton';
import PageHeader from '../../../components/common/PageHeader';
import SectionCard from '../../../components/common/SectionCard';
import StatTile from '../../../components/common/StatTile';
import FilterBar from '../../../components/common/FilterBar';
import { formatDateTime } from '../../../utils/formatters';

const AuditLogList = () => {
  const [logs, setLogs] = useState<NhatKyHeThong[]>([]);
  const [stats, setStats] = useState<NhatKyThongKe | null>(null);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({
    pageNumber: 1,
    pageSize: 50,
    totalCount: 0,
  });

  // Filters
  const [filterHanhDong, setFilterHanhDong] = useState('');
  const [filterThucThe, setFilterThucThe] = useState('');
  const [filterSearch, setFilterSearch] = useState('');
  const [filterTuNgay, setFilterTuNgay] = useState('');
  const [filterDenNgay, setFilterDenNgay] = useState('');

  // Detail modal
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedLog, setSelectedLog] = useState<NhatKyHeThong | null>(null);

  useEffect(() => {
    loadLogs();
    loadStats();
  }, [pagination.pageNumber, pagination.pageSize]);

  // Reload when filters change (debounce cho search)
  useEffect(() => {
    const t = setTimeout(() => {
      setPagination((p) => ({ ...p, pageNumber: 1 }));
      loadLogs();
    }, 400);
    return () => clearTimeout(t);
  }, [filterHanhDong, filterThucThe, filterSearch, filterTuNgay, filterDenNgay]);

  const loadLogs = async () => {
    setLoading(true);
    try {
      const response = await auditLogApi.getAll({
        pageNumber: pagination.pageNumber,
        pageSize: pagination.pageSize,
        hanhDong: filterHanhDong || undefined,
        tenThucThe: filterThucThe || undefined,
        search: filterSearch || undefined,
        tuNgay: filterTuNgay ? `${filterTuNgay}T00:00:00` : undefined,
        denNgay: filterDenNgay ? `${filterDenNgay}T23:59:59` : undefined,
      });
      setLogs(response.data.items);
      setPagination((p) => ({ ...p, totalCount: response.data.totalCount }));
    } catch (err) {
      console.error('Failed to load audit logs:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const response = await auditLogApi.getThongKe();
      setStats(response.data);
    } catch (err) {
      console.error('Failed to load stats:', err);
    }
  };

  const getActionConfig = (action: string) => {
    return AUDIT_ACTIONS.find((a) => a.value === action) ?? { value: action, label: action, color: 'gray' };
  };

  const getEntityLabel = (entity: string) => {
    return AUDIT_ENTITIES.find((e) => e.value === entity)?.label ?? entity;
  };

  const clearFilters = () => {
    setFilterHanhDong('');
    setFilterThucThe('');
    setFilterSearch('');
    setFilterTuNgay('');
    setFilterDenNgay('');
  };

  const hasActiveFilter = filterHanhDong || filterThucThe || filterSearch || filterTuNgay || filterDenNgay;

  const columns = [
    {
      key: 'ngayTao',
      title: 'Thời gian',
      width: '160px',
      render: (r: NhatKyHeThong) => (
        <span className="text-xs font-mono text-slate-600">{formatDateTime(r.ngayTao)}</span>
      ),
    },
    {
      key: 'tenNguoiDung',
      title: 'Người thực hiện',
      render: (r: NhatKyHeThong) => (
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-jade-100 text-jade-700 flex items-center justify-center text-xs font-semibold">
            {r.tenNguoiDung?.charAt(0) ?? '?'}
          </div>
          <span className="font-medium">{r.tenNguoiDung ?? 'Hệ thống'}</span>
        </div>
      ),
    },
    {
      key: 'hanhDong',
      title: 'Hành động',
      width: '180px',
      render: (r: NhatKyHeThong) => {
        const cfg = getActionConfig(r.hanhDong);
        return (
          <span
            className={`inline-block px-2 py-0.5 text-xs rounded border font-medium ${
              cfg.color === 'green' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
              cfg.color === 'red' ? 'bg-red-50 text-red-700 border-red-200' :
              cfg.color === 'blue' ? 'bg-jade-50 text-jade-700 border-jade-200' :
              cfg.color === 'yellow' ? 'bg-amber-50 text-amber-700 border-amber-200' :
              cfg.color === 'purple' ? 'bg-navy-50 text-navy-700 border-navy-100' :
              cfg.color === 'cyan' ? 'bg-cyan-50 text-cyan-700 border-cyan-200' :
              cfg.color === 'emerald' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
              'bg-slate-100 text-slate-700 border-slate-200'
            }`}
          >
            {cfg.label}
          </span>
        );
      },
    },
    {
      key: 'tenThucThe',
      title: 'Đối tượng',
      render: (r: NhatKyHeThong) => (
        <div className="text-sm">
          <div className="font-medium text-slate-800">{getEntityLabel(r.tenThucThe)}</div>
          <div className="text-xs text-slate-500 font-mono">{r.maThucThe}</div>
        </div>
      ),
    },
    {
      key: 'moTa',
      title: 'Chi tiết',
      render: (r: NhatKyHeThong) => (
        <div className="text-sm text-slate-700 max-w-md truncate" title={r.giaTriMoi}>
          {r.giaTriMoi || <span className="text-slate-400 italic">Không có</span>}
        </div>
      ),
    },
    {
      key: 'actions',
      title: '',
      width: '60px',
      render: (r: NhatKyHeThong) => (
        <button
          type="button"
          onClick={() => {
            setSelectedLog(r);
            setDetailOpen(true);
          }}
          className="rounded-md p-1.5 text-jade-700 transition-colors hover:bg-slate-100"
          title="Xem chi tiết"
          aria-label="Xem chi tiết log"
        >
          <Eye size={16} />
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Nhật ký hệ thống"
        subtitle="Dấu vết thao tác phục vụ kiểm soát và tra soát nghiệp vụ."
        actions={<><ExportButton label="log" onExport={(format) => exportApi.exportAuditLog({
          format,
          hanhDong: filterHanhDong || undefined,
          tenThucThe: filterThucThe || undefined,
          tuNgay: filterTuNgay ? `${filterTuNgay}T00:00:00` : undefined,
          denNgay: filterDenNgay ? `${filterDenNgay}T23:59:59` : undefined,
        })} /><Button variant="outline" onClick={() => { loadLogs(); loadStats(); }}>Làm mới</Button></>}
      />

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile label="Tổng log" value={stats.tongSoLog.toLocaleString()} hint="Toàn bộ nhật ký" icon={<Database size={17} />} />
          <StatTile label="Hôm nay" value={stats.soLuongHomNay} hint="Trong ngày hiện tại" icon={<Activity size={17} />} variant="jade" />
          <StatTile label="Tuần này" value={stats.soLuongTuanNay} hint="Trong 7 ngày qua" icon={<TrendingUp size={17} />} variant="success" />
          <StatTile label="Tháng này" value={stats.soLuongThangNay} hint="Trong 30 ngày qua" icon={<User size={17} />} variant="navy" />
        </div>
      )}

      {/* Top users + Phân bố theo thực thể */}
      {stats && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <SectionCard title="Top 10 người dùng" description="Người dùng thao tác nhiều nhất">
            {stats.nguoiDungHoatDong.length === 0 ? (
              <div className="flex min-h-24 items-center justify-center text-sm text-slate-500">Chưa có dữ liệu</div>
            ) : (
              <div className="space-y-1 p-5">
                {stats.nguoiDungHoatDong.map((u, idx) => (
                  <div key={u.maNguoiDung} className="flex items-center justify-between rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-slate-50">
                    <div className="flex items-center gap-3">
                      <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                        idx === 0 ? 'bg-amber-100 text-amber-800' :
                        idx === 1 ? 'bg-slate-200 text-slate-700' :
                        idx === 2 ? 'bg-orange-100 text-orange-700' :
                        'bg-slate-100 text-slate-500'
                      }`}>
                        {idx + 1}
                      </span>
                      <div>
                        <div className="font-medium text-slate-800">{u.hoTen}</div>
                        <div className="text-xs text-slate-500">@{u.tenDangNhap}</div>
                      </div>
                    </div>
                    <span className="font-semibold text-jade-700 tabular-nums">{u.soLuotThaoTac}</span>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard title="Theo thực thể" description="Số log theo đối tượng bị tác động">
            {Object.keys(stats.theoThucThe).length === 0 ? (
              <div className="flex min-h-24 items-center justify-center text-sm text-slate-500">Chưa có dữ liệu</div>
            ) : (() => {
              const entries = Object.entries(stats.theoThucThe).sort((a, b) => b[1] - a[1]);
              const max = Math.max(...entries.map(([, v]) => v), 1);
              return (
                <div className="space-y-3 p-5">
                  {entries.map(([entity, count]) => (
                    <div key={entity}>
                      <div className="mb-1 flex items-center justify-between text-sm">
                        <span className="text-slate-700">{getEntityLabel(entity)}</span>
                        <span className="font-semibold text-slate-800 tabular-nums">{count}</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-navy-500"
                          style={{ width: `${(count / max) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
          </SectionCard>
        </div>
      )}

      {/* Filters */}
      <FilterBar eyebrow="Tra cứu nhật ký">
        <div className="grid min-w-0 flex-1 grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
          <Select
            label="Hành động"
            value={filterHanhDong}
            onChange={(v) => setFilterHanhDong(String(v))}
            options={[
              { value: '', label: 'Tất cả' },
              ...AUDIT_ACTIONS.map((a) => ({ value: a.value, label: a.label })),
            ]}
          />
          <Select
            label="Đối tượng"
            value={filterThucThe}
            onChange={(v) => setFilterThucThe(String(v))}
            options={[
              { value: '', label: 'Tất cả' },
              ...AUDIT_ENTITIES.map((e) => ({ value: e.value, label: e.label })),
            ]}
          />
          <Input
            label="Từ ngày"
            type="date"
            value={filterTuNgay}
            onChange={(e) => setFilterTuNgay(e.target.value)}
          />
          <Input
            label="Đến ngày"
            type="date"
            value={filterDenNgay}
            onChange={(e) => setFilterDenNgay(e.target.value)}
          />
          <div className="flex flex-col gap-3">
            <Input
              label="Tìm kiếm"
              placeholder="Mã, nội dung..."
              value={filterSearch}
              onChange={(e) => setFilterSearch(e.target.value)}
            />
            {hasActiveFilter && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 text-xs font-semibold text-jade-700 transition-colors hover:text-jade-800"
              >
                <X size={12} />Xóa bộ lọc
              </button>
            )}
          </div>
        </div>
      </FilterBar>

      {/* Table */}
      <SectionCard
        title="Audit trail"
        description={`${pagination.totalCount.toLocaleString('vi-VN')} bản ghi · gần nhất trước`}
        meta={<span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500"><Clock3 size={13} />Truy vết thao tác</span>}
      >
        {loading ? (
          <Loading text="Đang tải nhật ký..." />
        ) : (
          <>
            <Table
              columns={columns}
              data={logs}
              emptyText="Chưa có log nào"
            />
            {/* Pagination đơn giản */}
            <div className="flex items-center justify-between border-t border-[#e3eaf2] px-4 py-3 text-sm">
              <span className="text-slate-500">
                Tổng {pagination.totalCount.toLocaleString()} bản ghi
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={pagination.pageNumber === 1}
                  onClick={() => setPagination((p) => ({ ...p, pageNumber: p.pageNumber - 1 }))}
                >
                  Trước
                </Button>
                <span className="text-slate-700">
                  Trang {pagination.pageNumber} / {Math.max(1, Math.ceil(pagination.totalCount / pagination.pageSize))}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={pagination.pageNumber * pagination.pageSize >= pagination.totalCount}
                  onClick={() => setPagination((p) => ({ ...p, pageNumber: p.pageNumber + 1 }))}
                >
                  Sau
                </Button>
              </div>
            </div>
          </>
        )}
      </SectionCard>

      {/* Detail Modal */}
      <Modal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title="Chi tiết nhật ký"
        size="lg"
      >
        {selectedLog && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-slate-500 text-xs">Mã nhật ký</p>
                <p className="font-medium">#{selectedLog.maNhatKy}</p>
              </div>
              <div>
                <p className="text-slate-500 text-xs">Thời gian</p>
                <p className="font-medium">{formatDateTime(selectedLog.ngayTao)}</p>
              </div>
              <div>
                <p className="text-slate-500 text-xs">Người thực hiện</p>
                <p className="font-medium">{selectedLog.tenNguoiDung ?? 'Hệ thống'}</p>
              </div>
              <div>
                <p className="text-slate-500 text-xs">Hành động</p>
                <p className="font-medium">{getActionConfig(selectedLog.hanhDong).label}</p>
              </div>
              <div>
                <p className="text-slate-500 text-xs">Đối tượng</p>
                <p className="font-medium">{getEntityLabel(selectedLog.tenThucThe)}</p>
              </div>
              <div>
                <p className="text-slate-500 text-xs">Mã đối tượng</p>
                <p className="font-mono">{selectedLog.maThucThe}</p>
              </div>
              <div>
                <p className="text-slate-500 text-xs">IP nguồn</p>
                <p className="font-mono text-slate-700">{selectedLog.ipNguon ?? '-'}</p>
              </div>
              <div>
                <p className="text-slate-500 text-xs">Trình duyệt</p>
                <p className="text-xs text-slate-700 truncate" title={selectedLog.trinhDuyet}>
                  {selectedLog.trinhDuyet ?? '-'}
                </p>
              </div>
            </div>

            {(selectedLog.giaTriCu || selectedLog.giaTriMoi) && (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-slate-500 text-xs mb-1">Giá trị cũ</p>
                  <div className="bg-red-50 border border-red-100 p-3 rounded text-sm text-slate-800 max-h-40 overflow-y-auto whitespace-pre-wrap">
                    {selectedLog.giaTriCu || <span className="text-slate-400 italic">Không có</span>}
                  </div>
                </div>
                <div>
                  <p className="text-slate-500 text-xs mb-1">Giá trị mới</p>
                  <div className="bg-emerald-50 border border-emerald-100 p-3 rounded text-sm text-slate-800 max-h-40 overflow-y-auto whitespace-pre-wrap">
                    {selectedLog.giaTriMoi || <span className="text-slate-400 italic">Không có</span>}
                  </div>
                </div>
              </div>
            )}

            {selectedLog.truongThayDoi && (
              <div>
                <p className="text-slate-500 text-xs mb-1">Trường thay đổi</p>
                <p className="text-sm">{selectedLog.truongThayDoi}</p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

export default AuditLogList;
