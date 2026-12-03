import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from '../stores/auth.store';
import PrivateLayout from '../layouts/PrivateLayout';
import RoleRoute from '../components/layout/RoleRoute';
import { PERM } from '../utils/permissions';
import Login from '../features/auth/pages/Login';
import HomePage from '../features/home/pages/HomePage';
import Dashboard from '../features/dashboard/pages/Dashboard';
import CustomerList from '../features/customers/pages/CustomerList';
import LoanList from '../features/loans/pages/LoanList';
import AppraisalList from '../features/appraisal/pages/AppraisalList';
import ApprovalList from '../features/approval/pages/ApprovalList';
import ContractList from '../features/contracts/pages/ContractList';
import PaymentList from '../features/payments/pages/PaymentList';
import ProductList from '../features/products/pages/ProductList';
import BranchList from '../features/branches/pages/BranchList';
import UserList from '../features/users/pages/UserList';
import AuditLogList from '../features/audit/pages/AuditLogList';
import NotificationList from '../features/notifications/pages/NotificationList';
import TaiSanDamBaoList from '../features/taisandambao/pages/TaiSanDamBaoList';
import TaiLieuVayList from '../features/tailieuvay/pages/TaiLieuVayList';

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated } = useAuthStore();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

const AppRoutes = () => {
  return (
    <Routes>
      {/* Public banking homepage */}
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<Login />} />

      {/* Protected feature routes */}
      <Route path="/dashboard" element={<ProtectedRoute><PrivateLayout><RoleRoute perm={PERM.VIEW_DASHBOARD}><Dashboard /></RoleRoute></PrivateLayout></ProtectedRoute>} />
      <Route path="/customers" element={<ProtectedRoute><PrivateLayout><RoleRoute perm={PERM.VIEW_CUSTOMERS}><CustomerList /></RoleRoute></PrivateLayout></ProtectedRoute>} />
      <Route path="/loans" element={<ProtectedRoute><PrivateLayout><RoleRoute perm={PERM.VIEW_LOANS}><LoanList /></RoleRoute></PrivateLayout></ProtectedRoute>} />
      <Route path="/appraisal" element={<ProtectedRoute><PrivateLayout><RoleRoute perm={PERM.VIEW_APPRAISAL}><AppraisalList /></RoleRoute></PrivateLayout></ProtectedRoute>} />
      <Route path="/approval" element={<ProtectedRoute><PrivateLayout><RoleRoute perm={PERM.VIEW_APPROVAL}><ApprovalList /></RoleRoute></PrivateLayout></ProtectedRoute>} />
      <Route path="/contracts" element={<ProtectedRoute><PrivateLayout><RoleRoute perm={PERM.VIEW_CONTRACTS}><ContractList /></RoleRoute></PrivateLayout></ProtectedRoute>} />
      <Route path="/payments" element={<ProtectedRoute><PrivateLayout><RoleRoute perm={PERM.VIEW_PAYMENTS}><PaymentList /></RoleRoute></PrivateLayout></ProtectedRoute>} />
      <Route path="/products" element={<ProtectedRoute><PrivateLayout><RoleRoute perm={PERM.VIEW_PRODUCTS}><ProductList /></RoleRoute></PrivateLayout></ProtectedRoute>} />
      <Route path="/branches" element={<ProtectedRoute><PrivateLayout><RoleRoute perm={PERM.VIEW_BRANCHES}><BranchList /></RoleRoute></PrivateLayout></ProtectedRoute>} />
      <Route path="/users" element={<ProtectedRoute><PrivateLayout><RoleRoute perm={PERM.MANAGE_USERS}><UserList /></RoleRoute></PrivateLayout></ProtectedRoute>} />
      <Route path="/audit-log" element={<ProtectedRoute><PrivateLayout><RoleRoute perm={PERM.VIEW_AUDIT_LOG}><AuditLogList /></RoleRoute></PrivateLayout></ProtectedRoute>} />
      <Route path="/notifications" element={<ProtectedRoute><PrivateLayout><RoleRoute perm={PERM.VIEW_NOTIFICATIONS}><NotificationList /></RoleRoute></PrivateLayout></ProtectedRoute>} />
      <Route path="/tai-san-dam-bao" element={<ProtectedRoute><PrivateLayout><RoleRoute perm={PERM.VIEW_COLLATERAL}><TaiSanDamBaoList /></RoleRoute></PrivateLayout></ProtectedRoute>} />
      <Route path="/tai-lieu-vay" element={<ProtectedRoute><PrivateLayout><RoleRoute perm={PERM.VIEW_DOCUMENTS}><TaiLieuVayList /></RoleRoute></PrivateLayout></ProtectedRoute>} />

      {/* Catch all */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export default AppRoutes;
