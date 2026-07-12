import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { AuthLayout } from './components/layouts/AuthLayout';
import { MainLayout } from './components/layouts/MainLayout';
import { Toaster } from 'sonner';

// Pages
import { LoginPage } from './pages/login/LoginPage';
import { DashboardPage } from './pages/dashboard/DashboardPage';
import { CustomerListPage } from './pages/customers/CustomerListPage';
import { CustomerProfilePage } from './pages/customers/CustomerProfilePage';
import { LoanListPage } from './pages/loans/LoanListPage';
import { LoanDetailPage } from './pages/loans/LoanDetailPage';
import { PaymentCollectionPage } from './pages/payments/PaymentCollectionPage';
import { PaymentHistoryPage } from './pages/payments/PaymentHistoryPage';
import { CapitalManagementPage } from './pages/capital/CapitalManagementPage';
import { RokadMelPage } from './pages/rokadmel/RokadMelPage';
import { ReportsPage } from './pages/reports/ReportsPage';
import { UserManagementPage } from './pages/users/UserManagementPage';
import { NotificationsPage } from './pages/settings/NotificationsPage';
import { SettingsPage } from './pages/settings/SettingsPage';
import { AuditLogsPage } from './pages/auditLogs/AuditLogsPage';

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public Routes */}
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<LoginPage />} />
          </Route>

          {/* Protected Routes */}
          <Route element={<MainLayout />}>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            
            <Route path="/customers" element={<CustomerListPage />} />
            <Route path="/customers/:id" element={<CustomerProfilePage />} />
            
            <Route path="/loans" element={<LoanListPage />} />
            <Route path="/loans/:id" element={<LoanDetailPage />} />
            
            <Route path="/payments" element={<PaymentCollectionPage />} />
            <Route path="/payments/history" element={<PaymentHistoryPage />} />
            
            <Route path="/capital" element={<CapitalManagementPage />} />
            
            <Route path="/rokad-mel" element={<RokadMelPage />} />
            
            <Route path="/reports" element={<ReportsPage />} />
            
            <Route path="/users" element={<UserManagementPage />} />
            <Route path="/audit-logs" element={<AuditLogsPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>

          {/* Catch all */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
        <Toaster position="top-right" richColors />
      </AuthProvider>
    </BrowserRouter>
  );
}
