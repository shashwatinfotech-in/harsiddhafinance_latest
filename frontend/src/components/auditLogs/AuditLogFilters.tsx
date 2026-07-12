import React from 'react';
import { useTranslation } from 'react-i18next';
import { Search } from 'lucide-react';
import type { AuditLogFilters as IAuditLogFilters } from '@/contracts/auditLog.contract';

interface AuditLogFiltersProps {
  filters: IAuditLogFilters;
  onChange: (filters: IAuditLogFilters) => void;
  onClear: () => void;
  isLoading: boolean;
}

export const AuditLogFilters: React.FC<AuditLogFiltersProps> = ({ filters, onChange, onClear, isLoading }) => {
  const { t } = useTranslation();

  const handleChange = (key: keyof IAuditLogFilters, value: any) => {
    onChange({ ...filters, [key]: value, skip: 0 }); // Reset pagination on filter change
  };

  return (
    <div className="bg-white p-4 rounded-md shadow-sm border border-gray-200 mb-6 flex flex-wrap gap-4 items-end print:hidden">
      
      <div className="flex-1 min-w-[200px]">
        <label className="block text-sm font-medium text-gray-700 mb-1">{t('audit.module', 'Module')}</label>
        <select
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50"
          value={filters.module || ''}
          onChange={(e) => handleChange('module', e.target.value)}
          disabled={isLoading}
        >
          <option value="">{t('common.all', 'All')}</option>
          <option value="Customer">{t('nav.customers', 'Customers')}</option>
          <option value="Loan">{t('nav.loans', 'Loans')}</option>
          <option value="Payment">{t('nav.payments', 'Payments')}</option>
          <option value="Capital">{t('nav.capital', 'Capital')}</option>
          <option value="RokadMel">{t('nav.rokadMel', 'Rokad Mel')}</option>
          <option value="Auth">{t('nav.auth', 'Auth')}</option>
          <option value="Settings">{t('nav.settings', 'Settings')}</option>
          <option value="Report">{t('nav.reports', 'Reports')}</option>
        </select>
      </div>

      <div className="flex-1 min-w-[200px]">
        <label className="block text-sm font-medium text-gray-700 mb-1">{t('audit.action', 'Action')}</label>
        <select
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50"
          value={filters.action || ''}
          onChange={(e) => handleChange('action', e.target.value)}
          disabled={isLoading}
        >
          <option value="">{t('common.all', 'All')}</option>
          <option value="CREATE">{t('common.create', 'Create')}</option>
          <option value="UPDATE">{t('common.update', 'Update')}</option>
          <option value="DELETE">{t('common.delete', 'Delete')}</option>
          <option value="READ">{t('common.read', 'Read')}</option>
          <option value="LOGIN">{t('auth.login', 'Login')}</option>
          <option value="LOGOUT">{t('auth.logout', 'Logout')}</option>
          <option value="EXPORT">{t('common.export', 'Export')}</option>
        </select>
      </div>

      <div className="flex-1 min-w-[150px]">
        <label className="block text-sm font-medium text-gray-700 mb-1">{t('audit.startDate', 'Start Date')}</label>
        <input
          type="date"
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50"
          value={filters.start_date ? filters.start_date.split('T')[0] : ''}
          onChange={(e) => handleChange('start_date', e.target.value ? `${e.target.value}T00:00:00` : undefined)}
          disabled={isLoading}
          max={new Date().toISOString().split('T')[0]} // Prohibit future dates
        />
      </div>

      <div className="flex-1 min-w-[150px]">
        <label className="block text-sm font-medium text-gray-700 mb-1">{t('audit.endDate', 'End Date')}</label>
        <input
          type="date"
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50"
          value={filters.end_date ? filters.end_date.split('T')[0] : ''}
          onChange={(e) => handleChange('end_date', e.target.value ? `${e.target.value}T23:59:59` : undefined)}
          disabled={isLoading}
          max={new Date().toISOString().split('T')[0]} // Prohibit future dates
        />
      </div>

      <div className="flex-none">
        <button
          onClick={onClear}
          disabled={isLoading}
          className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50"
        >
          {t('common.clear', 'Clear All')}
        </button>
      </div>
    </div>
  );
};
