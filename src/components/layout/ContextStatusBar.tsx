import { useEffect, useState } from 'react';
import { Activity, Command, ShieldCheck } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useAuthStore } from '../../stores/auth.store';

const routeContext: Array<{ match: string; label: string; detail: string }> = [
  { match: '/dashboard', label: 'Điều hành danh mục', detail: 'Tổng quan và phân tích danh mục tín dụng' },
  { match: '/customers', label: 'Danh bạ khách hàng', detail: 'Hồ sơ khách hàng và quan hệ tín dụng' },
  { match: '/loans', label: 'Tiếp nhận hồ sơ', detail: 'Luồng xử lý và hàng chờ hồ sơ vay' },
  { match: '/appraisal', label: 'Đánh giá rủi ro', detail: 'Bàn làm việc thẩm định tín dụng' },
  { match: '/approval', label: 'Hàng chờ phê duyệt', detail: 'Bằng chứng và quyết định tín dụng' },
  { match: '/contracts', label: 'Sổ đăng ký hợp đồng', detail: 'Hợp đồng và trạng thái giải ngân' },
  { match: '/payments', label: 'Đối soát thanh toán', detail: 'Thu nợ và phân bổ giao dịch' },
  { match: '/products', label: 'Danh mục sản phẩm', detail: 'Hạn mức và điều kiện sản phẩm vay' },
  { match: '/branches', label: 'Mạng lưới chi nhánh', detail: 'Phạm vi và đơn vị vận hành' },
  { match: '/users', label: 'Quản trị truy cập', detail: 'Tài khoản, vai trò và phân quyền' },
  { match: '/notifications', label: 'Trung tâm thông báo', detail: 'Thông tin cần theo dõi trong vận hành' },
  { match: '/audit-log', label: 'Dấu vết kiểm toán', detail: 'Lịch sử thao tác hệ thống' },
  { match: '/tai-san-dam-bao', label: 'Sổ tài sản bảo đảm', detail: 'Định giá, pháp lý và bảo hiểm' },
  { match: '/tai-lieu-vay', label: 'Không gian tài liệu', detail: 'Tài liệu vay và trạng thái xác minh' },
];

function getContext(pathname: string) {
  return routeContext.find((item) => pathname === item.match || pathname.startsWith(`${item.match}/`)) ?? {
    label: 'Không gian vận hành',
    detail: 'Quản lý tín dụng QLTD Bank',
  };
}

export default function ContextStatusBar() {
  const location = useLocation();
  const { user } = useAuthStore();
  const [now, setNow] = useState(() => new Date());
  const context = getContext(location.pathname);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="qltd-status-bar fixed inset-x-0 bottom-0 z-30 hidden border-t border-slate-200 bg-white/95 px-4 py-2 text-[11px] text-slate-500 shadow-[0_-4px_18px_rgba(5,18,36,0.04)] backdrop-blur lg:block sm:px-6 lg:px-8" role="status" aria-label="Trạng thái không gian vận hành">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <span className="inline-flex shrink-0 items-center gap-1.5 font-medium text-[#0F766E]">
            <Activity size={13} aria-hidden="true" />
            Phiên vận hành
          </span>
          <span className="hidden h-3.5 w-px bg-slate-200 xl:block" aria-hidden="true" />
          <span className="min-w-0 truncate">
            <strong className="font-semibold text-slate-700">{context.label}</strong>
            <span className="hidden xl:inline"> · {context.detail}</span>
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <span className="hidden items-center gap-1.5 md:inline-flex" title="Vai trò phiên đăng nhập">
            <ShieldCheck size={13} aria-hidden="true" />
            {user?.tenVaiTro || 'Tài khoản vận hành'}
          </span>
          <span className="hidden h-3.5 w-px bg-slate-200 md:block" aria-hidden="true" />
          <span className="hidden items-center gap-1.5 sm:inline-flex" title="Thời gian trên thiết bị">
            Cập nhật phiên {now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-400" title="Mở tìm kiếm nhanh">
            <Command size={12} aria-hidden="true" />
            <span className="hidden sm:inline">Ctrl + K</span>
          </span>
        </div>
      </div>
    </div>
  );
}
