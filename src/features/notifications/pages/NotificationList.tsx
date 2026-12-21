import { useState, useEffect } from 'react';
import { Bell, CheckCheck, Trash2, Inbox, Check, FileText } from 'lucide-react';
import { thongBaoApi, ThongBao, ThongBaoThongKe } from '../../../api/thongbao.api';
import Button from '../../../components/common/Button';
import Select from '../../../components/common/Select';
import Loading from '../../../components/common/Loading';
import { formatDateTime } from '../../../utils/formatters';

const NotificationList = () => {
  const [notifications, setNotifications] = useState<ThongBao[]>([]);
  const [stats, setStats] = useState<ThongBaoThongKe | null>(null);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({
    pageNumber: 1,
    pageSize: 20,
    totalCount: 0,
  });
  const [filterChuaDoc, setFilterChuaDoc] = useState<'all' | 'unread' | 'read'>('all');
  const [filterLoai, setFilterLoai] = useState('');

  useEffect(() => {
    loadAll();
  }, [pagination.pageNumber, pagination.pageSize, filterChuaDoc, filterLoai]);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [listRes, statsRes] = await Promise.all([
        thongBaoApi.getAll({
          pageNumber: pagination.pageNumber,
          pageSize: pagination.pageSize,
          chuaDoc: filterChuaDoc === 'unread' ? true : filterChuaDoc === 'read' ? false : undefined,
        }),
        thongBaoApi.getThongKe(),
      ]);
      let items = listRes.data.items;
      if (filterLoai) items = items.filter((n) => n.loai === filterLoai);
      setNotifications(items);
      setPagination((p) => ({ ...p, totalCount: listRes.data.totalCount }));
      setStats(statsRes.data);
    } catch (err) {
      console.error('Failed to load notifications:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleMarkAsRead = async (id: number) => {
    try {
      await thongBaoApi.markAsRead(id);
      setNotifications((prev) => prev.map((n) => (n.maThongBao === id ? { ...n, daDoc: true } : n)));
      setStats((prev) => prev ? { ...prev, chuaDoc: Math.max(0, prev.chuaDoc - 1) } : prev);
    } catch (err) {
      console.error('Failed:', err);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await thongBaoApi.markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, daDoc: true })));
      setStats((prev) => prev ? { ...prev, chuaDoc: 0 } : prev);
    } catch (err) {
      console.error('Failed:', err);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Xóa thông báo này?')) return;
    try {
      await thongBaoApi.delete(id);
      const removed = notifications.find((n) => n.maThongBao === id);
      setNotifications((prev) => prev.filter((n) => n.maThongBao !== id));
      if (removed && !removed.daDoc) {
        setStats((prev) => prev ? { ...prev, chuaDoc: Math.max(0, prev.chuaDoc - 1) } : prev);
      }
    } catch (err) {
      console.error('Failed:', err);
    }
  };

  const loaiOptions = stats
    ? Object.keys(stats.theoLoai).map((k) => ({ value: k, label: k }))
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-5 border-b border-slate-200 pb-6 sm:flex-row sm:items-end motion-safe:animate-[page-enter_200ms_var(--ease-enter)]">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.03em] text-[#123B5D] sm:text-[30px]">Operations inbox</h1>
          <p className="mt-1.5 text-sm text-slate-600">Theo dõi cập nhật nghiệp vụ và các hồ sơ cần chú ý.</p>
        </div>
        {stats && stats.chuaDoc > 0 && (
          <Button leftIcon={<CheckCheck size={16} />} onClick={handleMarkAllAsRead}>
            Đọc tất cả ({stats.chuaDoc})
          </Button>
        )}
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="notification-stat rounded-lg border border-[#e3eaf2] bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Tổng thông báo</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-950">{stats.tongSoThongBao}</p>
          </div>
          <div className="notification-stat rounded-lg border border-[#e3eaf2] bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Chưa đọc</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-[#b42318]">{stats.chuaDoc}</p>
          </div>
          <div className="notification-stat rounded-lg border border-[#e3eaf2] bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Đã đọc</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-emerald-600">
              {stats.tongSoThongBao - stats.chuaDoc}
            </p>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="notification-filter border-y border-slate-200 bg-slate-50/70 px-4 py-4 sm:px-5">
        <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-slate-500">
          Lọc thông báo
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            label="Trạng thái"
            value={filterChuaDoc}
            onChange={(v) => setFilterChuaDoc(v as 'all' | 'unread' | 'read')}
            options={[
              { value: 'all', label: 'Tất cả' },
              { value: 'unread', label: 'Chưa đọc' },
              { value: 'read', label: 'Đã đọc' },
            ]}
          />
          <Select
            label="Loại thông báo"
            value={filterLoai}
            onChange={(v) => setFilterLoai(String(v))}
            options={[{ value: '', label: 'Tất cả' }, ...loaiOptions]}
          />
        </div>
      </div>

      {/* List */}
      <div className="notification-inbox overflow-hidden rounded-lg border border-[#e3eaf2] bg-white motion-safe:animate-[page-enter_280ms_140ms_both]">
        <div className="flex items-center justify-between border-b border-[#eef2f7] px-5 py-4">
          <div>
            <h2 className="text-[15px] font-semibold text-slate-950">Hộp thư nghiệp vụ</h2>
            <p className="mt-0.5 text-xs text-slate-500">{pagination.totalCount.toLocaleString('vi-VN')} thông báo</p>
          </div>
          <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-500">
            <span className="h-2 w-2 rounded-full bg-emerald-500 motion-safe:animate-pulse" /> Cập nhật theo thời gian
          </span>
        </div>
        {loading ? (
          <Loading text="Đang tải thông báo..." />
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center px-4 py-14 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <Inbox size={20} />
            </div>
            <p className="text-sm font-medium text-slate-700">Không có thông báo nào</p>
            <p className="mt-1 text-[13px] text-slate-400">Các thông báo mới sẽ xuất hiện tại đây</p>
          </div>
        ) : (
          <>
            <ul className="divide-y divide-[#f0f4f8]">
              {notifications.map((n) => (
                <li
                  key={n.maThongBao}
                  className={`notification-item p-4 transition-colors hover:bg-slate-50 ${
                    !n.daDoc ? 'notification-item--unread bg-jade-50/30' : ''
                  }`}
                >
                  <div className="flex gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                        n.daDoc ? 'bg-slate-100 text-slate-500' : 'bg-jade-100 text-jade-700'
                      }`}
                    >
                      <Bell size={16} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className={`text-[13px] ${!n.daDoc ? 'font-semibold text-slate-900' : 'text-slate-700'}`}>
                          {n.tieuDe}
                          {!n.daDoc && (
                            <span className="ml-2 inline-block h-2 w-2 rounded-full bg-jade-500 align-middle" />
                          )}
                        </p>
                        <span className="shrink-0 text-xs text-slate-400">{formatDateTime(n.ngayGui)}</span>
                      </div>
                      <p className="mt-1 text-[13px] text-slate-500">{n.noiDung}</p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        {n.maHoSoHienThi && (
                          <span className="inline-flex items-center gap-1 rounded bg-navy-50 px-2 py-0.5 text-xs font-medium text-navy-700">
                            <FileText size={11} /> {n.maHoSoHienThi}
                          </span>
                        )}
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-500">
                          {n.loai}
                        </span>
                        <div className="flex-1" />
                        {!n.daDoc && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleMarkAsRead(n.maThongBao)}
                            leftIcon={<Check size={13} />}
                          >
                            Đã đọc
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDelete(n.maThongBao)}
                          leftIcon={<Trash2 size={13} />}
                          className="text-[#b42318] hover:bg-red-50"
                        >
                          Xóa
                        </Button>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            {/* Pagination */}
            <div className="flex flex-col items-center justify-between gap-2 border-t border-[#eef2f7] px-5 py-3 sm:flex-row">
              <span className="text-[13px] text-slate-500">
                Tổng {pagination.totalCount.toLocaleString('vi-VN')} thông báo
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
                <span className="px-2 text-[13px] text-slate-700">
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
      </div>
    </div>
  );
};

export default NotificationList;
