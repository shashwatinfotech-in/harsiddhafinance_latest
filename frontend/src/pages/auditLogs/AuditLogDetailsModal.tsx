import { X } from 'lucide-react';
import type { AuditLog } from '@/types/auditLog';
import { formatDate, formatDateTime } from '@/utils/format';
import { JsonViewer } from '@/components/ui/JsonViewer';
import { useTranslation } from 'react-i18next';

interface AuditLogDetailsModalProps {
  log: AuditLog;
  onClose: () => void;
}

export function AuditLogDetailsModal({ log, onClose }: AuditLogDetailsModalProps) {
  const { t } = useTranslation();
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between p-6 border-b border-gray-100">
          <div>
            <h2 className="text-xl font-bold text-gray-900"> {t('auto.auditLogDetails', 'Audit Log Details')} </h2>
            <p className="text-sm text-gray-500 mt-1">ID: {log.audit_id}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="p-6 overflow-y-auto custom-scrollbar flex-1 space-y-6">
          
          {/* General Information */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-4"> {t('auto.generalInformation', 'General Information')} </h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-gray-50 p-3 rounded-lg">
                <span className="block text-xs text-gray-500 mb-1"> {t('auto.timestamp', 'Timestamp')} </span>
                <span className="font-medium text-gray-900 whitespace-pre-wrap">{formatDateTime(log.timestamp).replace(', ', '\n')}</span>
              </div>
              <div className="bg-gray-50 p-3 rounded-lg">
                <span className="block text-xs text-gray-500 mb-1"> {t('auto.user', 'User')} </span>
                <span className="font-medium text-gray-900">{log.username || 'System'} {log.role ? `(${log.role})` : ''}</span>
              </div>
              <div className="bg-gray-50 p-3 rounded-lg">
                <span className="block text-xs text-gray-500 mb-1"> {t('auto.module', 'Module')} </span>
                <span className="font-medium text-gray-900">{log.module}</span>
              </div>
              <div className="bg-gray-50 p-3 rounded-lg">
                <span className="block text-xs text-gray-500 mb-1"> {t('auto.action', 'Action')} </span>
                <span className="font-medium text-gray-900">{log.action}</span>
              </div>
            </div>
          </div>
          
          {/* Description */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-4"> {t('auto.description', 'Description')} </h3>
            <div className="bg-blue-50 p-4 rounded-lg border border-blue-100">
              <p className="text-blue-900">{log.description}</p>
            </div>
          </div>
          
          {/* Context Details */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-4"> {t('auto.context', 'Context')} </h3>
            <div className="grid grid-cols-2 gap-4">
              {log.entity_type && (
                <div className="bg-gray-50 p-3 rounded-lg">
                  <span className="block text-xs text-gray-500 mb-1"> {t('auto.entityType', 'Entity Type')} </span>
                  <span className="font-medium text-gray-900">{log.entity_type}</span>
                </div>
              )}
              {log.entity_id && (
                <div className="bg-gray-50 p-3 rounded-lg">
                  <span className="block text-xs text-gray-500 mb-1"> {t('auto.entityId', 'Entity ID')} </span>
                  <span className="font-medium text-gray-900">{log.entity_id}</span>
                </div>
              )}
              {log.ip_address && (
                <div className="bg-gray-50 p-3 rounded-lg">
                  <span className="block text-xs text-gray-500 mb-1"> {t('auto.ipAddress', 'IP Address')} </span>
                  <span className="font-medium text-gray-900">{log.ip_address}</span>
                </div>
              )}
              {log.request_id && (
                <div className="bg-gray-50 p-3 rounded-lg">
                  <span className="block text-xs text-gray-500 mb-1"> {t('auto.requestId', 'Request ID')} </span>
                  <span className="font-medium text-gray-900 text-xs truncate" title={log.request_id}>{log.request_id}</span>
                </div>
              )}
            </div>
            
            {log.user_agent && (
              <div className="mt-4 bg-gray-50 p-3 rounded-lg">
                <span className="block text-xs text-gray-500 mb-1"> {t('auto.userAgent', 'User Agent')} </span>
                <span className="font-medium text-gray-900 text-sm">{log.user_agent}</span>
              </div>
            )}
          </div>
          
          {/* Changes */}
          {(log.old_values || log.new_values) && (
            <div>
              <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-4"> {t('auto.dataChanges', 'Data Changes')} </h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="border border-red-200 rounded-lg overflow-hidden">
                  <div className="bg-red-50 p-2 border-b border-red-200 text-sm font-medium text-red-800"> {t('auto.oldValues', 'Old Values')} </div>
                  <div className="p-4 bg-white overflow-x-auto">
                    {log.old_values ? <JsonViewer data={log.old_values} /> : <span className="text-gray-500 text-sm"> {t('auto.none', 'None')} </span>}
                  </div>
                </div>
                
                <div className="border border-green-200 rounded-lg overflow-hidden">
                  <div className="bg-green-50 p-2 border-b border-green-200 text-sm font-medium text-green-800"> {t('auto.newValues', 'New Values')} </div>
                  <div className="p-4 bg-white overflow-x-auto">
                    {log.new_values ? <JsonViewer data={log.new_values} /> : <span className="text-gray-500 text-sm"> {t('auto.none', 'None')} </span>}
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>
        
        <div className="p-6 border-t border-gray-100 bg-gray-50 flex justify-end">
          <button
            onClick={onClose}
            className="px-6 py-2.5 bg-gray-200 text-gray-800 font-semibold rounded-lg hover:bg-gray-300 transition-colors"
          > {t('auto.close', 'Close')} </button>
        </div>
      </div>
    </div>
  );
}
