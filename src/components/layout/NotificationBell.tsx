import { useState, useEffect, useRef, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Bell, Check, CheckCheck, Trash2, Inbox, FileText } from 'lucide-react';
import { thongBaoApi, ThongBao } from '../../api/thongbao.api';
import { formatDateTime } from '../../utils/formatters';

const NotificationBell = () => {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<ThongBao[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);
  const [menuRect, setMenuRect] = useState({ top: 0, left: 0, width: 360 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Polling mỗi 30s để cập nhật badge
  useEffect(() => {
    loadUnread();
    const interval = setInterval(loadUnread, 30000);
    return () => clearInterval(interval);
  }, []);

  // Load danh sách khi mở
  useEffect(() => {
    if (open) loadRecent();
  }, [open]);

  const measure = () => {
    const btn = btnRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const width = Math.min(384, window.innerWidth - 24);
    setMenuRect({
      top: rect.bottom + 8,
      left: Math.max(12, rect.right - width),
      width,
    });
  };

  useLayoutEffect(() => {
    if (open) measure();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onMousedown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (btnRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onMousedown);
    document.addEventListener('keydown', onKeydown);
    return () => {
      document.removeEventListener('mousedown', onMousedown);
      document.removeEventListener('keydown', onKeydown);
    };
  }, [open]);

  const loadUnread = async () => {
    try {
      const res = await thongBaoApi.getUnreadCount();
      setUnread(res.data.unread);
    } catch (err) {
      console.error('Failed to load unread count:', err);
    }
  };

  const loadRecent = async () => {
    setLoading(true);
    try {
      const res = await thongBaoApi.getRecent(10);
      setNotifications(res.data);
    } catch (err) {
      console.error('Failed to load notifications:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleMarkAsRead = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await thongBaoApi.markAsRead(id);
      setNotifications((prev) => prev.map((n) => (n.maThongBao === id ? { ...n, daDoc: true } : n)));
      setUnread((prev) => Math.max(0, prev - 1));
    } catch (err) {
      console.error('Failed to mark as read:', err);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await thongBaoApi.markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, daDoc: true })));
      setUnread(0);
    } catch (err) {
      console.error('Failed to mark all as read:', err);
    }
  };

  const handleDelete = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await thongBaoApi.delete(id);
      setNotifications((prev) => prev.filter((n) => n.maThongBao !== id));
      const removed = notifications.find((n) => n.maThongBao === id);
      if (removed && !removed.daDoc) setUnread((prev) => Math.max(0, prev - 1));
    } catch (err) {
      console.error('Failed to delete:', err);
    }
  };

  const handleClickNotification = (n: ThongBao) => {
    if (!n.daDoc) {
      thongBaoApi.markAsRead(n.maThongBao).catch(() => {});
      setNotifications((prev) => prev.map((x) => (x.maThongBao === n.maThongBao ? { ...x, daDoc: true } : x)));
      setUnread((prev) => Math.max(0, prev - 1));
    }
    setOpen(false);
    if (n.maHoSo) {
      navigate(`/loans?maHoSo=${n.maHoSo}`);
    } else {
      navigate('/notifications');
    }
  };

  const getIconClasses = (loai: string) => {
    if (loai === 'DA_PHE_DUYET' || loai === 'APPROVE') return 'bg-emerald-50 text-emerald-600';
    if (loai === 'TU_CHOI' || loai === 'REJECT') return 'bg-red-50 text-[#b42318]';
    return 'bg-jade-50 text-jade-700';
  };

  const panel = open && createPortal(
    <div
      ref={menuRef}
      style={{ position: 'fixed', top: menuRect.top, left: menuRect.left, width: menuRect.width, zIndex: 9999 }}
      className="notification-popover flex max-h-[min(600px,calc(100vh-90px))] flex-col overflow-hidden rounded-md border border-[#dfe6ee] bg-white shadow-menu motion-safe:animate-[menu-in_180ms_var(--ease-enter)]"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#eef2f7] px-4 py-3">
        <h3 className="flex items-center gap-2 text-[13px] font-semibold text-slate-800">
          <Bell size={15} className="text-slate-400" />
          Thông báo
          {unread > 0 && (
            <span className="rounded bg-[#b42318] px-1.5 py-0.5 text-[11px] font-semibold text-white">{unread} mới</span>
          )}
        </h3>
        {unread > 0 && (
          <button
            type="button"
            onClick={handleMarkAllAsRead}
            className="flex items-center gap-1 text-xs font-medium text-jade-700 transition-colors hover:text-jade-800"
            title="Đánh dấu tất cả là đã đọc"
          >
            <CheckCheck size={14} /> Đọc tất cả
          </button>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="p-8 text-center text-[13px] text-slate-500">Đang tải...</div>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center p-10 text-center text-slate-500">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <Inbox size={20} />
            </div>
            <p className="text-sm">Chưa có thông báo nào</p>
          </div>
        ) : (
          <ul className="divide-y divide-[#f0f4f8]">
            {notifications.map((n) => (
              <li
                key={n.maThongBao}
                onClick={() => handleClickNotification(n)}
                className={`notification-popover-item cursor-pointer p-3.5 transition-colors hover:bg-slate-50 ${!n.daDoc ? 'notification-popover-item--unread bg-jade-50/40' : ''}`}
              >
                <div className="flex gap-3">
                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${n.daDoc ? 'bg-slate-100 text-slate-500' : getIconClasses(n.loai)}`}>
                    <Bell size={15} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className={`text-[13px] ${!n.daDoc ? 'font-semibold text-slate-900' : 'text-slate-700'}`}>
                        {n.tieuDe}
                      </p>
                      {!n.daDoc && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-jade-500" />}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 line-clamp-2">{n.noiDung}</p>
                    {n.maHoSoHienThi && (
                      <p className="mt-1 flex items-center gap-1 text-xs font-medium text-jade-700">
                        <FileText size={11} /> {n.maHoSoHienThi}
                      </p>
                    )}
                    <div className="mt-1.5 flex items-center justify-between">
                      <p className="text-xs text-slate-400">{formatDateTime(n.ngayGui)}</p>
                      <div className="flex items-center gap-1">
                        {!n.daDoc && (
                          <button
                            type="button"
                            onClick={(e) => handleMarkAsRead(n.maThongBao, e)}
                            className="rounded p-1 transition-colors hover:bg-slate-200"
                            title="Đánh dấu đã đọc"
                            aria-label="Đánh dấu đã đọc"
                          >
                            <Check size={13} className="text-slate-500" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => handleDelete(n.maThongBao, e)}
                          className="rounded p-1 transition-colors hover:bg-red-50"
                          title="Xóa"
                          aria-label="Xóa thông báo"
                        >
                          <Trash2 size={13} className="text-[#b42318]" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Footer */}
      <div className="border-t border-[#eef2f7] bg-slate-50/60 px-4 py-2.5 text-center">
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            navigate('/notifications');
          }}
          className="text-[13px] font-medium text-jade-700 transition-colors hover:text-jade-800"
        >
          Xem tất cả thông báo →
        </button>
      </div>
    </div>,
    document.body
  );

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen(!open)}
        className="relative flex h-10 w-10 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100"
        aria-label="Thông báo"
        title="Thông báo"
      >
        <Bell size={19} />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#b42318] px-1 text-[10px] font-semibold text-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>
      {panel}
    </>
  );
};

export default NotificationBell;
