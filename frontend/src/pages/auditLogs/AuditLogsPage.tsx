import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { AuditLogFilters } from '@/components/auditLogs/AuditLogFilters';
import { AuditLogTable } from '@/components/auditLogs/AuditLogTable';
import { AuditLogDrawer } from '@/components/auditLogs/AuditLogDrawer';
import { getAuditLogs } from '@/services/auditLog.service';
import type { AuditLogResponse, AuditLogFilters as IAuditLogFilters } from '@/contracts/auditLog.contract';
import { exportToPDF, exportToExcel } from '@/utils/export';
import { FileText, Download, Printer } from 'lucide-react';
import { toast } from 'sonner';

export function AuditLogsPage() {
  const { t } = useTranslation();
  
  const [logs, setLogs] = useState<AuditLogResponse[]>([]);
  const [totalLogs, setTotalLogs] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [errorState, setErrorState] = useState<{ type: string, message: string, code?: number } | null>(null);
  
  const [filters, setFilters] = useState<IAuditLogFilters>({ skip: 0, limit: 20 });
  const [hasActiveFilters, setHasActiveFilters] = useState(false);
  const [selectedLog, setSelectedLog] = useState<AuditLogResponse | null>(null);

  const abortController = useRef<AbortController | null>(null);
  const exportAbortController = useRef<AbortController | null>(null);

  const fetchLogs = async (currentFilters: IAuditLogFilters) => {
    if (abortController.current) {
      abortController.current.abort();
    }
    abortController.current = new AbortController();

    setIsLoading(true);
    setErrorState(null);

    try {
      const response = await getAuditLogs(currentFilters, { signal: abortController.current.signal });
      setLogs(response.logs || []);
      setTotalLogs(response.total || 0);
      
      const isFiltering = Object.entries(currentFilters).some(([key, val]) => 
        !['skip', 'limit'].includes(key) && val !== undefined && val !== null && val !== ''
      );
      setHasActiveFilters(isFiltering);
      
    } catch (err: any) {
      if (err?.name === 'AbortError' || err?.code === 'ERR_CANCELED') {
        return;
      }
      console.error("[AuditLogs] Failed to fetch:", err);
      
      const status = err?.status;
      let uiMessage = "Unable to retrieve audit logs.";
      let errType = 'error';
      
      if (status === 400) uiMessage = "Invalid filters.";
      else if (status === 401) { uiMessage = "Session expired."; errType = 'unauthorized'; }
      else if (status === 403) { uiMessage = "Permission denied."; errType = 'forbidden'; }
      else if (status === 404) uiMessage = "Audit endpoint not found.";
      else if (status === 422) uiMessage = "Invalid request.";
      else if (status === 500) uiMessage = "Unable to retrieve audit logs.";

      setErrorState({ type: errType, message: uiMessage, code: status });
      
      if (errType !== 'forbidden' && errType !== 'unauthorized') {
        toast.error(uiMessage);
      }
      
      setLogs([]);
      setTotalLogs(0);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs(filters);
    return () => {
      abortController.current?.abort();
      exportAbortController.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  const handleFilterChange = (newFilters: IAuditLogFilters) => {
    setFilters(newFilters);
  };

  const handleClearFilters = () => {
    setFilters({ skip: 0, limit: filters.limit || 20 });
  };

  const handlePageChange = (newSkip: number) => {
    setFilters({ ...filters, skip: newSkip });
  };

  const handleLimitChange = (newLimit: number) => {
    setFilters({ ...filters, limit: newLimit, skip: 0 });
  };

  const fetchAllForExport = async (): Promise<AuditLogResponse[]> => {
    if (exportAbortController.current) {
      exportAbortController.current.abort();
    }
    exportAbortController.current = new AbortController();
    
    const exportFilters = { ...filters };
    delete exportFilters.skip;
    delete exportFilters.limit;

    exportFilters.limit = 10000; // Large arbitrary number to fetch all matching

    const response = await getAuditLogs(exportFilters, { signal: exportAbortController.current.signal });
    return response.logs;
  };

  const handleExportPDF = async () => {
    if (logs.length === 0) return;
    setIsExporting(true);
    const toastId = toast.loading(t('auto.preparingExport', 'Preparing Export...'));
    try {
      const allData = await fetchAllForExport();
      exportToPDF('audit-document', 'Audit-Logs');
      toast.success(t('auto.exportSuccess', 'Export Successful'), { id: toastId });
    } catch (e: any) {
      if (e?.name !== 'AbortError') {
        toast.error(t('common.error', 'Export Failed'), { id: toastId });
      }
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportExcel = async () => {
    if (logs.length === 0) return;
    setIsExporting(true);
    const toastId = toast.loading(t('auto.preparingExport', 'Preparing Export...'));
    try {
      const allData = await fetchAllForExport();
      const mappedData = allData.map(l => ({
        'created_at': new Date(l.created_at).toLocaleString(),
        'username': l.username || 'System',
        'role': l.role || '-',
        'module': l.module,
        'action': l.action,
        'entity_type': l.entity_type,
        'entity_id': l.entity_id || '-',
        'http_status': l.http_status || '-',
        'ip_address': l.ip_address || '-',
        'request_id': l.request_id || '-'
      }));
      
      const columns = [
        { header: 'Timestamp', key: 'created_at' },
        { header: 'User', key: 'username' },
        { header: 'Role', key: 'role' },
        { header: 'Module', key: 'module' },
        { header: 'Action', key: 'action' },
        { header: 'Entity Type', key: 'entity_type' },
        { header: 'Entity ID', key: 'entity_id' },
        { header: 'Status', key: 'http_status' },
        { header: 'IP Address', key: 'ip_address' },
        { header: 'Request ID', key: 'request_id' },
      ];

      exportToExcel(mappedData, columns as any, 'Audit Logs Report', 'Audit_Logs');
      toast.success(t('auto.exportSuccess', 'Export Successful'), { id: toastId });
    } catch (e: any) {
      if (e?.name !== 'AbortError') {
        toast.error(t('common.error', 'Export Failed'), { id: toastId });
      }
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const currentSkip = filters.skip || 0;
  const currentLimit = filters.limit || 20;
  const currentPage = Math.floor(currentSkip / currentLimit) + 1;
  const totalPages = Math.max(1, Math.ceil(totalLogs / currentLimit));

  if (errorState?.type === 'forbidden') {
    return (
      <div className="p-8 flex flex-col items-center justify-center min-h-[60vh]">
        <div className="text-6xl mb-4">🔒</div>
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Permission Denied</h2>
        <p className="text-gray-500">You do not have permission to view audit logs.</p>
      </div>
    );
  }

  if (errorState?.type === 'unauthorized') {
    return (
      <div className="p-8 flex flex-col items-center justify-center min-h-[60vh]">
        <div className="text-6xl mb-4">🔑</div>
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Session Expired</h2>
        <p className="text-gray-500">Your session has expired or you are not logged in.</p>
      </div>
    );
  }

  if (errorState && errorState.type === 'error' && !isLoading) {
    return (
      <div className="p-8 flex flex-col items-center justify-center min-h-[60vh]">
        <div className="text-6xl mb-4">⚠️</div>
        <h2 className="text-2xl font-bold text-gray-900 mb-2">{errorState.message}</h2>
        <p className="text-gray-500">Failed to load logs. Please try again.</p>
        <button onClick={() => fetchLogs(filters)} className="mt-4 px-4 py-2 bg-primary text-white rounded-md">Retry</button>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto print:p-0 print:max-w-none animate-fade-in">
      
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('nav.auditLogs', 'Audit Logs')}</h1>
          <p className="text-sm text-gray-500 mt-1">{t('audit.subtitle', 'Immutable system activity trail')}</p>
        </div>
        <div className="flex gap-2 mt-4 sm:mt-0">
          <button onClick={handlePrint} disabled={logs.length === 0 || isLoading || isExporting} className="flex items-center gap-2 px-3 py-2 bg-white border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 transition-colors focus:outline-none focus:ring-2 focus:ring-primary">
            <Printer size={16} /> <span className="hidden sm:inline">{t('common.print', 'Print')}</span>
          </button>
          <button onClick={handleExportPDF} disabled={logs.length === 0 || isLoading || isExporting} className="flex items-center gap-2 px-3 py-2 bg-white border border-gray-300 rounded-md text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50 transition-colors focus:outline-none focus:ring-2 focus:ring-red-500">
            <FileText size={16} /> <span className="hidden sm:inline">PDF</span>
          </button>
          <button onClick={handleExportExcel} disabled={logs.length === 0 || isLoading || isExporting} className="flex items-center gap-2 px-3 py-2 bg-white border border-gray-300 rounded-md text-sm font-medium text-green-600 hover:bg-green-50 disabled:opacity-50 transition-colors focus:outline-none focus:ring-2 focus:ring-green-500">
            <Download size={16} /> <span className="hidden sm:inline">Excel</span>
          </button>
        </div>
      </div>

      <AuditLogFilters 
        filters={filters} 
        onChange={handleFilterChange} 
        onClear={handleClearFilters}
        isLoading={isLoading}
      />

      <div id="audit-document">
        <style>{`
          @media print {
            @page { size: A4 landscape; margin: 10mm; }
            body { -webkit-print-color-adjust: exact; print-color-adjust: exact; background: white; }
            .print\\:hidden { display: none !important; }
          }
        `}</style>
        <AuditLogTable 
          logs={logs} 
          onView={setSelectedLog} 
          isLoading={isLoading} 
          hasActiveFilters={hasActiveFilters}
        />
      </div>

      {!isLoading && logs.length > 0 && (
        <div className="mt-4 flex flex-col sm:flex-row justify-between items-center gap-4 bg-white p-4 rounded-md border border-gray-200 shadow-sm print:hidden">
          <div className="text-sm text-gray-500">
            {t('common.showing', 'Showing')} <span className="font-medium text-gray-900">{currentSkip + 1}</span> {t('common.to', 'to')} <span className="font-medium text-gray-900">{Math.min(currentSkip + currentLimit, totalLogs)}</span> {t('common.of', 'of')} <span className="font-medium text-gray-900">{totalLogs}</span> {t('common.entries', 'entries')}
          </div>
          
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-500">{t('common.rowsPerPage', 'Rows per page')}:</span>
              <select 
                value={currentLimit} 
                onChange={(e) => handleLimitChange(Number(e.target.value))}
                className="border border-gray-300 rounded-md px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-primary bg-white"
              >
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>

            <div className="flex gap-1">
              <button 
                onClick={() => handlePageChange(Math.max(0, currentSkip - currentLimit))}
                disabled={currentPage === 1}
                className="px-3 py-1 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-primary"
              >
                {t('common.previous', 'Previous')}
              </button>
              <button 
                onClick={() => handlePageChange(currentSkip + currentLimit)}
                disabled={currentPage >= totalPages}
                className="px-3 py-1 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-primary"
              >
                {t('common.next', 'Next')}
              </button>
            </div>
          </div>
        </div>
      )}

      <AuditLogDrawer 
        log={selectedLog} 
        onClose={() => setSelectedLog(null)} 
      />

    </div>
  );
}
