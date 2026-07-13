import React from 'react';
import { useTranslation } from 'react-i18next';
import { Eye } from 'lucide-react';
import type { AuditLogResponse } from '@/contracts/auditLog.contract';

interface AuditLogTableProps {
  logs: AuditLogResponse[];
  onView: (log: AuditLogResponse) => void;
  isLoading: boolean;
  hasActiveFilters?: boolean;
}

export const AuditLogTable: React.FC<AuditLogTableProps> = ({ logs, onView, isLoading, hasActiveFilters }) => {
  const { t } = useTranslation();

  const getStatusColor = (status?: number) => {
    if (!status) return 'text-gray-600 bg-gray-100 border-gray-200';
    if (status >= 200 && status < 300) return 'text-green-700 bg-green-50 border-green-200';
    if (status >= 400) return 'text-red-700 bg-red-50 border-red-200';
    return 'text-blue-700 bg-blue-50 border-blue-200';
  };

  const formatDate = (dateString: string) => {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleString('en-GB', { 
      day: '2-digit', month: '2-digit', year: 'numeric', 
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true 
    });
  };

  return (
    <div className="w-full border border-gray-300 rounded-sm overflow-hidden bg-white print:border-0 print:overflow-visible">
      <div className="overflow-x-auto print:overflow-visible">
        <table className="w-full text-sm text-left border-collapse" role="grid">
          <thead className="text-xs text-white uppercase bg-gray-800 print:text-black print:bg-transparent print:border-b-2 print:border-gray-800 print:table-header-group">
            <tr>
              <th className="px-4 py-3 font-semibold border-b border-gray-700 whitespace-nowrap print:whitespace-normal print:break-words print:px-2 print:py-2 print:text-[10px] print:leading-tight">{t('audit.timestamp', 'Timestamp')}</th>
              <th className="px-4 py-3 font-semibold border-b border-gray-700 whitespace-nowrap print:whitespace-normal print:break-words print:px-2 print:py-2 print:text-[10px] print:leading-tight">{t('audit.user', 'User')}</th>
              <th className="px-4 py-3 font-semibold border-b border-gray-700 whitespace-nowrap print:whitespace-normal print:break-words print:px-2 print:py-2 print:text-[10px] print:leading-tight">{t('audit.module', 'Module')}</th>
              <th className="px-4 py-3 font-semibold border-b border-gray-700 whitespace-nowrap print:whitespace-normal print:break-words print:px-2 print:py-2 print:text-[10px] print:leading-tight">{t('audit.action', 'Action')}</th>
              <th className="px-4 py-3 font-semibold border-b border-gray-700 whitespace-nowrap print:whitespace-normal print:break-words print:px-2 print:py-2 print:text-[10px] print:leading-tight">{t('audit.entity', 'Entity')}</th>
              <th className="px-4 py-3 font-semibold border-b border-gray-700 whitespace-nowrap print:whitespace-normal print:break-words print:px-2 print:py-2 print:text-[10px] print:leading-tight text-center">{t('audit.status', 'Status')}</th>
              <th className="px-4 py-3 font-semibold border-b border-gray-700 whitespace-nowrap print:whitespace-normal print:break-words print:px-2 print:py-2 print:text-[10px] print:leading-tight print:hidden text-center">{t('common.actions', 'Actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                  <div className="flex justify-center items-center gap-2">
                    <div className="w-4 h-4 rounded-full border-2 border-primary border-t-transparent animate-spin"></div>
                    <span>{t('auto.loading', 'Loading...')}</span>
                  </div>
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center">
                  <div className="flex flex-col items-center justify-center text-gray-500">
                    <span className="text-4xl mb-2">📋</span>
                    <p className="text-lg font-medium text-gray-900">
                      {hasActiveFilters ? t('audit.noRecordsMatch', 'No records match filters') : t('audit.noLogs', 'No audit logs exist')}
                    </p>
                    {hasActiveFilters && (
                      <p className="text-sm mt-1">{t('audit.noLogsDesc', 'Try adjusting your filters or search query.')}</p>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              logs.map((log) => {
                // Data Integrity Check
                const isCorrupt = !log.audit_id || !log.created_at || !log.module || !log.action;
                if (isCorrupt) return null;

                return (
                  <tr 
                    key={log.audit_id} 
                    className="bg-white even:bg-gray-50 print:bg-transparent print:break-inside-avoid hover:bg-gray-100 transition-colors"
                  >
                    <td className="px-4 py-2 text-gray-700 print:text-black print:border-b print:border-gray-300 align-top print:px-2 print:py-1 print:text-[10px] print:leading-snug whitespace-nowrap print:whitespace-normal print:break-words">
                      {formatDate(log.created_at)}
                    </td>
                    <td className="px-4 py-2 text-gray-700 print:text-black print:border-b print:border-gray-300 align-top print:px-2 print:py-1 print:text-[10px] print:leading-snug">
                      <div className="max-w-[150px] truncate print:whitespace-normal print:break-words print:max-w-none" title={log.username || t('common.system', 'System')}>
                        {log.username || t('common.system', 'System')}
                      </div>
                    </td>
                    <td className="px-4 py-2 text-gray-700 print:text-black print:border-b print:border-gray-300 align-top print:px-2 print:py-1 print:text-[10px] print:leading-snug whitespace-nowrap print:whitespace-normal print:break-words">
                      {log.module}
                    </td>
                    <td className="px-4 py-2 text-gray-700 print:text-black print:border-b print:border-gray-300 align-top print:px-2 print:py-1 print:text-[10px] print:leading-snug whitespace-nowrap print:whitespace-normal print:break-words">
                      {log.action}
                    </td>
                    <td className="px-4 py-2 text-gray-700 print:text-black print:border-b print:border-gray-300 align-top print:px-2 print:py-1 print:text-[10px] print:leading-snug">
                      <div className="font-medium text-xs">{log.entity_type}</div>
                      <div className="text-xs text-gray-500 truncate max-w-[150px] print:whitespace-normal print:break-words print:max-w-none" title={log.entity_id}>
                        {log.entity_id || '-'}
                      </div>
                    </td>
                    <td className="px-4 py-2 text-gray-700 print:text-black print:border-b print:border-gray-300 align-top print:px-2 print:py-1 print:text-[10px] print:leading-snug text-center">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${getStatusColor(log.http_status)}`}>
                        {log.http_status || 'Unknown'}
                      </span>
                    </td>
                    <td className="px-4 py-2 align-middle text-center print:hidden">
                      <button 
                        onClick={() => onView(log)}
                        className="text-primary hover:text-primary-dark p-1 rounded-md hover:bg-primary/10 transition-colors focus:outline-none focus:ring-2 focus:ring-primary"
                        title={t('common.view', 'View')}
                        aria-label={t('common.view', 'View')}
                      >
                        <Eye size={18} />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
