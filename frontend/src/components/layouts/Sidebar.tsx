import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import {
  LayoutDashboard,
  Users,
  Banknote,
  Wallet,
  PiggyBank,
  BookOpen,
  PieChart,
  UserCog,
  Settings,
  Bell,
  LogOut,
  FileText
} from 'lucide-react';

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation();
  const { logout, user } = useAuth();

  const navItems = [
    { name: t('nav.dashboard'), path: '/dashboard', icon: LayoutDashboard },
    { name: t('nav.customers'), path: '/customers', icon: Users },
    { name: t('nav.loans'), path: '/loans', icon: Banknote },
    { name: t('nav.payments'), path: '/payments', icon: Wallet },
    { name: t('nav.capital'), path: '/capital', icon: PiggyBank },
    { name: t('nav.rokadMel'), path: '/rokad-mel', icon: BookOpen },
    { name: t('nav.reports'), path: '/reports', icon: PieChart },
  ];

  const adminItems = [
    { name: t('nav.users'), path: '/users', icon: UserCog },
    { name: t('nav.auditLogs', 'Audit Logs'), path: '/audit-logs', icon: FileText },
    { name: t('nav.notifications'), path: '/notifications', icon: Bell },
    { name: t('nav.settings'), path: '/settings', icon: Settings },
  ];

  const handleLogout = async () => {
    await logout();
  };

  const handleNavClick = () => {
    if (onNavigate) {
      onNavigate();
    }
  };

  return (
    <div className="h-full flex flex-col bg-sidebar text-sidebar-foreground w-64 border-r border-sidebar-border">
      <div className="p-6 flex items-center justify-center border-b border-sidebar-border">
        <h1 className="text-xl font-bold text-white text-center">
          {t('app.name')}
        </h1>
      </div>

      <div className="flex-1 overflow-y-auto py-4">
        <nav className="space-y-1 px-3">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={handleNavClick}
              className={({ isActive }) =>
                `flex items-center px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-sidebar-primary text-sidebar-primary-foreground'
                    : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-white'
                }`
              }
            >
              <item.icon className="mr-3 h-5 w-5 flex-shrink-0" />
              {item.name}
            </NavLink>
          ))}

          {user?.role === 'ADMIN' && (
            <>
              <div className="mt-8 mb-2 px-3">
                <p className="text-xs font-semibold text-sidebar-muted uppercase tracking-wider">
                  Admin
                </p>
              </div>
              {adminItems.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={handleNavClick}
                  className={({ isActive }) =>
                    `flex items-center px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-sidebar-primary text-sidebar-primary-foreground'
                        : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-white'
                    }`
                  }
                >
                  <item.icon className="mr-3 h-5 w-5 flex-shrink-0" />
                  {item.name}
                </NavLink>
              ))}
            </>
          )}
        </nav>
      </div>

      <div className="p-4 border-t border-sidebar-border">
        <div className="flex items-center px-3 py-2 mb-4">
          <div className="w-8 h-8 rounded-full bg-sidebar-primary flex items-center justify-center text-white font-bold mr-3">
            {user?.full_name?.charAt(0) || 'U'}
          </div>
          <div className="flex flex-col overflow-hidden">
            <span className="text-sm font-medium text-white truncate">{user?.full_name}</span>
            <span className="text-xs text-sidebar-muted truncate">{user?.role}</span>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="flex w-full items-center px-3 py-2.5 rounded-md text-sm font-medium text-red-400 hover:bg-red-950 hover:text-red-300 transition-colors"
        >
          <LogOut className="mr-3 h-5 w-5 flex-shrink-0" />
          {t('nav.logout')}
        </button>
      </div>
    </div>
  );
}
