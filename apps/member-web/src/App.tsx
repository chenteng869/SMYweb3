import { Routes, Route, Navigate, HashRouter } from 'react-router-dom';
import AuthGuard from '@/components/AuthGuard';
import MemberLayout from '@/components/MemberLayout';
import { Toaster } from '@/components/ui/sonner';

// Auth
import Login from '@/pages/auth/Login';

// Dashboard
import Dashboard from '@/pages/dashboard/Dashboard';

// Profile
import Info from '@/pages/profile/Info';
import Kyc from '@/pages/profile/Kyc';
import Wallet from '@/pages/profile/Wallet';
import Security from '@/pages/profile/Security';

// Enterprise (Phase 2)
import Companies from '@/pages/enterprise/Companies';
import CompanyDetail from '@/pages/enterprise/CompanyDetail';
import Banks from '@/pages/enterprise/Banks';
import Documents from '@/pages/enterprise/Documents';
import Contracts from '@/pages/enterprise/Contracts';

// Orders (Phase 2)
import OrderList from '@/pages/orders/OrderList';
import OrderDetail from '@/pages/orders/OrderDetail';
import Payments from '@/pages/orders/Payments';
import Invoices from '@/pages/orders/Invoices';

export default function App() {
  return (
    <HashRouter>
      <Toaster position="top-right" richColors closeButton />
      <Routes>
        <Route path="/login" element={<Login />} />

        <Route path="/" element={<AuthGuard><MemberLayout /></AuthGuard>}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />

          {/* 个人中心 */}
          <Route path="profile/info" element={<Info />} />
          <Route path="profile/kyc" element={<Kyc />} />
          <Route path="profile/wallet" element={<Wallet />} />
          <Route path="profile/security" element={<Security />} />

          {/* 我的企业 */}
          <Route path="enterprise/companies" element={<Companies />} />
          <Route path="enterprise/companies/:id" element={<CompanyDetail />} />
          <Route path="enterprise/banks" element={<Banks />} />
          <Route path="enterprise/documents" element={<Documents />} />
          <Route path="enterprise/contracts" element={<Contracts />} />

          {/* 订单支付 */}
          <Route path="orders/list" element={<OrderList />} />
          <Route path="orders/:id" element={<OrderDetail />} />
          <Route path="orders/payments" element={<Payments />} />
          <Route path="orders/invoices" element={<Invoices />} />

          {/* DID / 经济 / 团队 - 后续 Phase 实现 */}
        </Route>

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </HashRouter>
  );
}
