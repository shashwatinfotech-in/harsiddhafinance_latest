import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@/utils/format';
import { FileText, Search } from 'lucide-react';

export function AuditLogsPage() {
  const { t } = useTranslation();
  const [searchTerm, setSearchTerm] = useState('');

  // Placeholder data for frontend UI
  const auditLogs = [
    {
      id: 1,
      datetime: new Date().toISOString(),
      user: 'Admin',
      module: 'Customers',
      action: 'Created',
      reference_id: 'C-1001',
      remarks: 'Added new customer Rahul Patel'
    },
    {
      id: 2,
      datetime: new Date(Date.now() - 3600000).toISOString(),
      user: 'Admin',
      module: 'Loans',
      action: 'Disbursed',
      reference_id: 'L-2005',
      remarks: 'Disbursed 50,000 via Cash'
    },
    {
      id: 3,
      datetime: new Date(Date.now() - 7200000).toISOString(),
      user: 'Admin',
      module: 'Payments',
      action: 'Collected',
      reference_id: 'P-5012',
      remarks: 'Collected 5,000 via UPI'
    }
  ];

  return (
    <div className="space-y-6 animate-fade-in max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-2xl font-bold text-foreground flex items-center">
          <FileText className="w-6 h-6 mr-3 text-primary" />
          {t('audit.title')}
        </h1>
        
        <div className="relative w-full sm:w-64">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="h-4 w-4 text-muted-foreground" />
          </div>
          <input
            type="text"
            placeholder={t('audit.searchPlaceholder')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="block w-full pl-10 pr-3 py-2 border border-input rounded-md text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/50"
          />
        </div>
      </div>

      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="p-4 border-b border-border bg-muted/20 flex items-center justify-between">
          <h2 className="font-bold text-foreground">{t('audit.systemActivity')}</h2>
          <span className="text-xs font-medium px-2.5 py-0.5 bg-primary/10 text-primary rounded-full">
            {t('audit.placeholderData')}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-muted text-muted-foreground uppercase text-xs font-semibold">
              <tr>
                <th className="px-6 py-3">{t('audit.dateTime')}</th>
                <th className="px-6 py-3">{t('audit.user')}</th>
                <th className="px-6 py-3">{t('audit.module')}</th>
                <th className="px-6 py-3">{t('audit.action')}</th>
                <th className="px-6 py-3">{t('audit.referenceId')}</th>
                <th className="px-6 py-3">{t('audit.remarks')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-muted/50 transition-colors">
                  <td className="px-6 py-4 text-foreground whitespace-nowrap">
                    {formatDate(log.datetime)} <span className="text-muted-foreground ml-1 text-xs">{new Date(log.datetime).toLocaleTimeString()}</span>
                  </td>
                  <td className="px-6 py-4 font-medium">{log.user}</td>
                  <td className="px-6 py-4">
                    <span className="px-2 py-1 bg-indigo-100 text-indigo-800 rounded text-xs font-medium">
                      {log.module}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 rounded text-xs font-medium ${
                      log.action === 'Created' || log.action === 'Collected' ? 'bg-emerald-100 text-emerald-800' :
                      log.action === 'Deleted' ? 'bg-rose-100 text-rose-800' :
                      'bg-blue-100 text-blue-800'
                    }`}>
                      {log.action}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-muted-foreground font-mono text-xs">{log.reference_id}</td>
                  <td className="px-6 py-4 text-muted-foreground truncate max-w-xs" title={log.remarks}>{log.remarks}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
