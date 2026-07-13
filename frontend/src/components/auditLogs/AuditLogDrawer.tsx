import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { X, Copy, Check } from 'lucide-react';
import type { AuditLogResponse } from '@/contracts/auditLog.contract';

interface AuditLogDrawerProps {
  log: AuditLogResponse | null;
  onClose: () => void;
}

export const AuditLogDrawer: React.FC<AuditLogDrawerProps> = ({ log, onClose }) => {
  const { t } = useTranslation();
  const [copiedId, setCopiedId] = React.useState(false);
  const [copiedJson, setCopiedJson] = React.useState(false);

  // Focus trap and ESC key to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (log) {
      document.body.style.overflow = 'hidden';
      document.addEventListener('keydown', handleKeyDown);
    } else {
      document.body.style.overflow = 'auto';
    }
    return () => {
      document.body.style.overflow = 'auto';
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [log, onClose]);

  if (!log) return null;

  const handleCopy = (text: string, setCopied: React.Dispatch<React.SetStateAction<boolean>>) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const renderJsonBlock = (data: any, title: string) => {
    if (!data) return null;
    const jsonString = JSON.stringify(data, null, 2);
    return (
      <div className="mb-4">
        <div className="flex justify-between items-center mb-1">
          <label className="text-xs font-semibold text-gray-500 uppercase">{title}</label>
          <button 
            onClick={() => handleCopy(jsonString, setCopiedJson)}
            className="text-gray-400 hover:text-primary transition-colors flex items-center text-xs gap-1"
            title={t('common.copy', 'Copy')}
          >
            {copiedJson ? <Check size={14} className="text-green-500" /> : <Copy size={14} />}
            {copiedJson ? t('common.copied', 'Copied') : t('common.copy', 'Copy')}
          </button>
        </div>
        <div className="bg-gray-900 rounded-md p-3 max-h-60 overflow-y-auto overflow-x-auto text-sm text-gray-100 font-mono">
          <pre>{jsonString}</pre>
        </div>
      </div>
    );
  };

  const getStatusColor = (status?: number) => {
    if (!status) return 'text-gray-600 bg-gray-100 border-gray-200';
    if (status >= 200 && status < 300) return 'text-green-700 bg-green-50 border-green-200';
    if (status >= 400) return 'text-red-700 bg-red-50 border-red-200';
    return 'text-blue-700 bg-blue-50 border-blue-200';
  };

  return (
    <>
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black/40 z-40 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer */}
      <div className="fixed inset-y-0 right-0 w-full md:w-[600px] bg-white shadow-2xl z-50 transform transition-transform overflow-y-auto flex flex-col print:hidden">
        
        {/* Header */}
        <div className="flex justify-between items-center px-6 py-4 border-b border-gray-200 bg-gray-50 sticky top-0 z-10">
          <div>
            <h2 className="text-lg font-bold text-gray-900">{t('audit.detailsTitle', 'Audit Record Details')}</h2>
            <p className="text-xs text-gray-500">ID: {log.audit_id}</p>
          </div>
          <button 
            onClick={onClose}
            className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-200 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-primary"
            aria-label={t('common.close', 'Close')}
          >
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 flex-1 text-sm">
          
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">{t('audit.timestamp', 'Timestamp')}</label>
              <div className="font-medium text-gray-900">
                {new Date(log.created_at).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })}
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">{t('audit.status', 'HTTP Status')}</label>
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getStatusColor(log.http_status)}`}>
                {log.http_status || 'Unknown'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-6 border-t border-gray-100 pt-4">
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">{t('audit.user', 'User')}</label>
              <div className="font-medium text-gray-900">{log.username || t('common.system', 'System')}</div>
              {log.role && <div className="text-xs text-gray-500">{log.role}</div>}
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">{t('audit.module', 'Module')} / {t('audit.action', 'Action')}</label>
              <div className="font-medium text-gray-900">{log.module}</div>
              <div className="text-xs text-gray-500">{log.action}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-6 border-t border-gray-100 pt-4">
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">{t('audit.entity', 'Entity')}</label>
              <div className="font-medium text-gray-900">{log.entity_type}</div>
              <div className="text-xs text-gray-500 break-all">{log.entity_id || '-'}</div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">{t('audit.ipAddress', 'IP Address')}</label>
              <div className="font-medium text-gray-900">{log.ip_address || '-'}</div>
            </div>
          </div>

          {log.description && (
            <div className="mb-6 border-t border-gray-100 pt-4">
              <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">{t('audit.description', 'Description')}</label>
              <div className="text-gray-700 bg-gray-50 p-3 rounded-md border border-gray-100">
                {log.description}
              </div>
            </div>
          )}

          <div className="mb-6 border-t border-gray-100 pt-4">
             <label className="block text-xs font-semibold text-gray-500 uppercase mb-3">{t('audit.payload', 'Payload / Changes')}</label>
             {renderJsonBlock(log.old_values, t('audit.oldValues', 'Previous Values'))}
             {renderJsonBlock(log.new_values, t('audit.newValues', 'New Values'))}
             {!log.old_values && !log.new_values && (
               <div className="text-center text-gray-500 italic py-4 bg-gray-50 rounded-md border border-gray-100">
                 {t('audit.noChanges', 'No payload data recorded.')}
               </div>
             )}
          </div>

          <div className="border-t border-gray-100 pt-4 space-y-3">
             <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">{t('audit.technicalDetails', 'Technical Details')}</label>
             
             <div className="flex justify-between items-center text-xs">
                <span className="text-gray-500">Request ID</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-gray-900">{log.request_id || '-'}</span>
                  {log.request_id && (
                    <button onClick={() => handleCopy(log.request_id!, setCopiedId)} className="text-gray-400 hover:text-primary">
                      {copiedId ? <Check size={14} className="text-green-500"/> : <Copy size={14} />}
                    </button>
                  )}
                </div>
             </div>

             <div className="flex justify-between items-center text-xs">
                <span className="text-gray-500">Endpoint</span>
                <span className="font-mono text-gray-900 truncate max-w-[60%] text-right" title={log.endpoint}>{log.endpoint || '-'}</span>
             </div>

             <div className="flex justify-between items-center text-xs">
                <span className="text-gray-500">Method</span>
                <span className="font-mono text-gray-900">{log.request_method || '-'}</span>
             </div>

             <div className="flex justify-between items-center text-xs">
                <span className="text-gray-500">Execution Time</span>
                <span className="font-mono text-gray-900">{log.execution_time_ms ? `${log.execution_time_ms}ms` : '-'}</span>
             </div>

             <div className="flex justify-between items-center text-xs">
                <span className="text-gray-500">User Agent</span>
                <span className="text-gray-900 truncate max-w-[60%] text-right" title={log.user_agent}>{log.user_agent || '-'}</span>
             </div>

          </div>
        </div>
      </div>
    </>
  );
};
