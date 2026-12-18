import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  Bell,
  Building2,
  CheckCircle,
  CircleDollarSign,
  ClipboardCheck,
  CreditCard,
  FileCheck2,
  FileSignature,
  FileText,
  History,
  Home,
  Receipt,
  Shield,
  User,
  Users,
} from 'lucide-react';
import { PERM, type Perm } from '../../utils/permissions';

export interface NavItem {
  path: string;
  label: string;
  description: string;
  icon: LucideIcon;
  perm: Perm;
}

export interface NavGroup {
  label: string;
  shortLabel: string;
  items: NavItem[];
}

export const primaryNav: NavItem = {
  path: '/dashboard',
  label: 'Tổng quan',
  description: 'Bức tranh vận hành và danh mục tín dụng',
  icon: Home,
  perm: PERM.VIEW_DASHBOARD,
};

export const navGroups: NavGroup[] = [
  {
    label: 'Tín dụng',
    shortLabel: 'Tín dụng',
    items: [
      { path: '/customers', label: 'Khách hàng', description: 'Danh bạ và hồ sơ khách hàng', icon: Users, perm: PERM.VIEW_CUSTOMERS },
      { path: '/loans', label: 'Hồ sơ vay', description: 'Luồng tiếp nhận và xử lý hồ sơ', icon: FileText, perm: PERM.VIEW_LOANS },
      { path: '/tai-san-dam-bao', label: 'Tài sản bảo đảm', description: 'Định giá, pháp lý và bảo hiểm', icon: Shield, perm: PERM.VIEW_COLLATERAL },
      { path: '/tai-lieu-vay', label: 'Tài liệu vay', description: 'Kho tài liệu và trạng thái xác minh', icon: FileCheck2, perm: PERM.VIEW_DOCUMENTS },
      { path: '/appraisal', label: 'Thẩm định', description: 'Bàn làm việc đánh giá rủi ro', icon: ClipboardCheck, perm: PERM.VIEW_APPRAISAL },
      { path: '/approval', label: 'Phê duyệt', description: 'Decision desk và hàng chờ quyết định', icon: CheckCircle, perm: PERM.VIEW_APPROVAL },
    ],
  },
  {
    label: 'Sau giải ngân',
    shortLabel: 'Sau giải ngân',
    items: [
      { path: '/contracts', label: 'Hợp đồng', description: 'Sổ đăng ký hợp đồng tín dụng', icon: FileSignature, perm: PERM.VIEW_CONTRACTS },
      { path: '/payments', label: 'Thanh toán', description: 'Đối soát thu nợ và giao dịch', icon: Receipt, perm: PERM.VIEW_PAYMENTS },
    ],
  },
  {
    label: 'Danh mục & quản trị',
    shortLabel: 'Danh mục & quản trị',
    items: [
      { path: '/products', label: 'Sản phẩm vay', description: 'Khung hạn mức và kỳ hạn sản phẩm', icon: CreditCard, perm: PERM.VIEW_PRODUCTS },
      { path: '/branches', label: 'Chi nhánh', description: 'Mạng lưới và phạm vi vận hành', icon: Building2, perm: PERM.VIEW_BRANCHES },
      { path: '/users', label: 'Người dùng', description: 'Tài khoản, vai trò và quyền truy cập', icon: User, perm: PERM.MANAGE_USERS },
      { path: '/notifications', label: 'Thông báo', description: 'Trung tâm thông báo nghiệp vụ', icon: Bell, perm: PERM.VIEW_NOTIFICATIONS },
      { path: '/audit-log', label: 'Nhật ký hệ thống', description: 'Dấu vết thay đổi và kiểm toán', icon: History, perm: PERM.VIEW_AUDIT_LOG },
    ],
  },
];

export const quickNav: NavItem[] = [
  primaryNav,
  ...navGroups.flatMap((group) => group.items),
];

export const navIcon = Activity;
export const navFinanceIcon = CircleDollarSign;
