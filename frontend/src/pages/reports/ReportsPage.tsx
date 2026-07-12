import { useState, useEffect, useRef, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { getFinancialYears, getCustomerFullName } from '@/utils/format';
import { getCustomers } from '@/services/customer.service';
import { getLoans } from '@/services/loan.service';
import { getReportTypes, generateReport } from '@/services/report.service';
import type { CustomerResponse } from '@/contracts/customer.contract';
import type { LoanResponse } from '@/contracts/loan.contract';
import type { ReportResponse, ReportRequest } from '@/contracts/report.contract';
import { toast } from 'sonner';
import { PieChart, Download, Search, Printer } from 'lucide-react';
import {
  ReportContainer,
  ReportEmptyState,
  type EmptyStateType,
  ReportFilters,
  ReportFooter,
  ReportHeader,
  ReportLoading,
  ReportMetadata,
  ReportMetadataItem,
  ReportSummary,
  ReportTable,
  ReportPagination,
  ReportSearch
} from '@/components/reports';
import { exportToExcel, exportToPDF } from '@/utils/export';
import { assertAllowedDate, getMaxAllowedDate } from '@/utils/dateValidation';

export function ReportsPage() {
  const { t } = useTranslation();
  const financialYears = getFinancialYears();
  
  const [reportTypes, setReportTypes] = useState<string[]>([]);
  const [selectedType, setSelectedType] = useState<string>('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [selectedLoanId, setSelectedLoanId] = useState('');
  
  const [customers, setCustomers] = useState<CustomerResponse[]>([]);
  const [loans, setLoans] = useState<LoanResponse[]>([]);
  
  // Loading & Error States
  const [isLoadingFilters, setIsLoadingFilters] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorState, setErrorState] = useState<{type: EmptyStateType, message: string} | null>(null);
  
  const [reportData, setReportData] = useState<ReportResponse | null>(null);

  // Search States
  const [searchQuery, setSearchQuery] = useState('');

  // Abort Controllers
  const generateAbortController = useRef<AbortController | null>(null);
  const filterAbortController = useRef<AbortController | null>(null);

  useEffect(() => {
    
    const fetchFilters = async () => {
      setIsLoadingFilters(true);
      setErrorState(null);
      filterAbortController.current = new AbortController();
      
      try {
        const [custRes, loanRes, typesRes] = await Promise.all([
          getCustomers(1, 1000).catch((e) => { return { customers: [], total: 0 }; }),
          getLoans(0, 1000).catch((e) => { return { loans: [], total: 0 }; }),
          getReportTypes({ signal: filterAbortController.current.signal })
        ]);
        
        if (filterAbortController.current?.signal.aborted) return;

        setCustomers(custRes.customers || []);
        setLoans(loanRes.loans || []);
        setReportTypes(typesRes || []);
        if (typesRes && typesRes.length > 0) {
          setSelectedType(typesRes[0]);
        }
      } catch (err: any) {
        if (err?.name === 'AbortError' || err?.code === 'ERR_CANCELED') {
          return;
        }
        console.error("Error fetching dropdown data", err);
        const msg = err?.message || err?.response?.data?.detail || "Failed to load report configurations.";
        if (msg.toLowerCase().includes('permission') || msg.includes('403')) {
          setErrorState({ type: 'forbidden', message: 'Permission Denied' });
        } else {
          setErrorState({ type: 'error', message: msg });
        }
      } finally {
        setIsLoadingFilters(false);
      }
    };
    
    fetchFilters();
    return () => {
      filterAbortController.current?.abort();
      generateAbortController.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGenerate = async () => {
    if (isGenerating) return;
    
    if (generateAbortController.current) {
      generateAbortController.current.abort();
    }
    generateAbortController.current = new AbortController();

    setIsGenerating(true);
    setReportData(null);
    setErrorState(null);
    setSearchQuery('');
    
    const request: ReportRequest = {
      report_type: selectedType,
      start_date: startDate,
      end_date: endDate,
      customer_id: selectedCustomerId || undefined,
      loan_id: selectedLoanId || undefined,
    };

    try {
      const response = await generateReport(request, { signal: generateAbortController.current.signal });
      
      if (!response || !response.columns || !response.data || !response.metadata || !response.summary) {
        setErrorState({ type: 'validation', message: 'Invalid Report Data' });
        return;
      }
      
      setReportData(response);
      toast.success(t('reports.generationSuccess', 'Report generated successfully'));
    } catch (err: any) {
      if (err?.name === 'AbortError' || err?.code === 'ERR_CANCELED') {
        return;
      }
      console.error("Failed to generate report", err);
      const msg = err?.message || err?.response?.data?.detail || "Failed to generate report";
      if (msg.toLowerCase().includes('permission') || msg.includes('403')) {
        setErrorState({ type: 'forbidden', message: 'Permission Denied' });
      } else {
        setErrorState({ type: 'error', message: msg });
        toast.error(msg);
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const clearReportState = () => {
    if (generateAbortController.current) {
      generateAbortController.current.abort();
    }
    setReportData(null);
    setErrorState(null);
    setSearchQuery('');
  };

  const { fullFilteredData, totalFiltered } = useMemo(() => {
    if (!reportData) return { fullFilteredData: [], totalFiltered: 0 };
    let filtered = reportData.data;
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(row => {
        return Object.values(row).some(val => 
          String(val).toLowerCase().includes(query)
        );
      });
    }
    
    return { fullFilteredData: filtered, totalFiltered: filtered.length };
  }, [reportData, searchQuery]);


  const handleExportExcel = () => {
    if (!reportData || errorState || isGenerating) return;
    const filename = `${reportData.metadata.report_type.replace(/\s+/g, '_')}_${reportData.metadata.generated_on}`;
    // Export exact backend dataset as filtered by search
    exportToExcel(fullFilteredData, reportData.columns, reportData.metadata.report_type, filename);
  };

  const handlePrintOrPdf = () => {
    if (!reportData || errorState || isGenerating) return;
    const filename = `${reportData.metadata.report_type.replace(/\s+/g, '_')}_${reportData.metadata.generated_on}`;
    void exportToPDF('report-document', filename);
  };

  const renderPreviewContent = () => {
    if (isGenerating || isLoadingFilters) {
      return <ReportLoading />;
    }

    if (errorState) {
      return <ReportEmptyState type={errorState.type} message={errorState.message} onRetry={handleGenerate} />;
    }

    if (!reportData) {
      return <ReportEmptyState type="idle" />;
    }

    if (reportData.data.length === 0) {
      return <ReportEmptyState type="empty" message="No records found" subMessage="Adjust your filters and try again." />;
    }

    const metadataItems: ReportMetadataItem[] = [
      { label: 'Generated On', value: reportData.metadata.generated_on },
      { label: 'Generated By', value: reportData.metadata.generated_by },
      { label: 'FY', value: reportData.metadata.financial_year },
      { label: 'Branch', value: reportData.metadata.branch },
      { label: 'Total Records', value: totalFiltered.toString() },
    ];
    if (reportData.metadata.report_period) {
      metadataItems.splice(4, 0, { label: 'Report Period', value: reportData.metadata.report_period });
    }

    const isLandscape = reportData.columns.length > 8;

    return (
      <div id="report-document" className="animate-fade-in bg-gray-100 print:bg-white print:p-0 pt-4 pb-8">
        <ReportContainer isLandscape={isLandscape}>
          <style>{`
            @media print {
              @page { size: A4 ${isLandscape ? 'landscape' : 'portrait'}; margin: 10mm; }
              body { -webkit-print-color-adjust: exact; print-color-adjust: exact; background: white; }
              .print\\:hidden { display: none !important; }
            }
          `}</style>
          
          <div className="print:block">
            <ReportHeader title={reportData.metadata.report_type} />
            <ReportMetadata items={metadataItems} />
            
            {reportData.summary && reportData.summary.length > 0 && (
              <ReportSummary items={reportData.summary} />
            )}

            <ReportTable columns={reportData.columns} data={fullFilteredData} />
            
            <ReportFooter 
              generatedOn={reportData.metadata.generated_on} 
              generatedTime={reportData.metadata.generated_time} 
            />
          </div>
        </ReportContainer>
      </div>
    );
  };

  const typeLower = selectedType.toLowerCase();
  const showCustomerDropdown = typeLower.includes('customer') || typeLower.includes('payment') || typeLower.includes('collection');
  const showLoanDropdown = typeLower.includes('loan') && !typeLower.includes('active') && !typeLower.includes('closed') && !typeLower.includes('overdue');
  const isExportDisabled = !reportData || errorState !== null || isGenerating;

  return (
    <div className="space-y-6 animate-fade-in max-w-7xl mx-auto pb-8 print:m-0 print:p-0 print:space-y-0">
      
      {/* TOOLBAR WRAPPER */}
      <div className="sticky top-0 z-40 space-y-4 pt-4 bg-gray-100 print:hidden pb-2 shadow-sm border-b border-gray-200 px-4 -mx-4 rounded-b-md">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center">
          <div className="bg-primary/10 p-2.5 rounded-lg mr-4">
            <PieChart className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-foreground">{t('reports.title')}</h1>
            <p className="text-muted-foreground mt-1">{t('reports.description', 'Generate, preview, and export system reports')}</p>
          </div>
        </div>
        <div className="flex space-x-3">
          <button 
            onClick={handlePrintOrPdf} 
            disabled={isExportDisabled}
            className="flex items-center px-4 py-2 bg-secondary text-secondary-foreground font-semibold rounded-md hover:bg-secondary/80 transition-all border shadow-sm disabled:opacity-50"
          >
             <Printer className="w-5 h-5 mr-2" /> {t('reports.print', 'Print')}
          </button>
          <button 
            onClick={handlePrintOrPdf} 
            disabled={isExportDisabled}
            className="flex items-center px-4 py-2 bg-rose-600 text-white rounded-md shadow-sm hover:bg-rose-700 transition disabled:opacity-50 font-medium"
          >
             <Download className="w-5 h-5 mr-2" /> {t('reports.pdf', 'Export PDF')}
          </button>
          <button 
            onClick={handleExportExcel} 
            disabled={isExportDisabled}
            className="flex items-center px-4 py-2 bg-emerald-600 text-white rounded-md shadow-sm hover:bg-emerald-700 transition disabled:opacity-50 font-medium"
          >
             <Download className="w-5 h-5 mr-2" /> {t('reports.excel', 'Export Excel')}
          </button>
        </div>
      </div>

      {/* Compact Filter Bar */}
      <div className="bg-card rounded-xl border border-border shadow-sm p-5 print:hidden">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-5 items-end">
          
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-foreground">{t('reports.type', 'Report Type')}</label>
            <select 
              className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background"
              value={selectedType}
              onChange={(e) => {
                setSelectedType(e.target.value);
                clearReportState();
              }}
              disabled={isLoadingFilters}
            >
              {reportTypes.length === 0 && <option value="">Loading...</option>}
              {reportTypes.map(type => (
                <option key={type} value={type}>
                  {t(`reports.types.${type}`, type)}
                </option>
              ))}
            </select>
          </div>

          {showCustomerDropdown && (
            <div className="space-y-1.5 animate-fade-in">
              <label className="text-sm font-medium text-foreground">{t('nav.customers')}</label>
              <select 
                className="w-full max-w-full truncate px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background" 
                value={selectedCustomerId} 
                onChange={e => {setSelectedCustomerId(e.target.value); clearReportState();}}
                disabled={isLoadingFilters}
              >
                <option value="">-- All / Select --</option>
                {customers.map(c => {
                  const fullName = `${c.customer_code} - ${getCustomerFullName(c)}`;
                  return (
                    <option key={c.customer_id} value={c.customer_id} title={fullName}>
                      {fullName}
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          {showLoanDropdown && (
            <div className="space-y-1.5 animate-fade-in">
              <label className="text-sm font-medium text-foreground">{t('nav.loans')}</label>
              <select 
                className="w-full max-w-full truncate px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background" 
                value={selectedLoanId} 
                onChange={e => {setSelectedLoanId(e.target.value); clearReportState();}}
                disabled={isLoadingFilters}
              >
                <option value="">-- All / Select --</option>
                {loans.map(l => {
                  const fullName = `${l.loan_number} - ${getCustomerFullName(l)}`;
                  return (
                    <option key={l.loan_id} value={l.loan_id} title={fullName}>
                      {fullName}
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          {/* FY Selector */}
          <div className="space-y-1.5">
             <label className="text-sm font-medium text-foreground">{t('dashboard.financialYear', 'Financial Year')}</label>
             <select 
                className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background"
                value={financialYears.find(f => f.startDate === startDate && f.endDate === endDate)?.value || ""}
                onChange={e => {
                  const fy = financialYears.find(f => f.value === e.target.value);
                  if (fy) { 
                    setStartDate(fy.startDate); 
                    setEndDate(fy.endDate); 
                  } else {
                    setStartDate('');
                    setEndDate('');
                  }
                  setSelectedCustomerId('');
                  setSelectedLoanId('');
                  clearReportState();
                }}
             >
                <option value="">{t('reports.filters.dateRange', 'Custom Range')}</option>
                {financialYears.map(fy => <option key={fy.value} value={fy.value}>{fy.label}</option>)}
             </select>
          </div>

          {!financialYears.find(f => f.startDate === startDate && f.endDate === endDate) && (
            <>
              <div className="space-y-1.5 animate-fade-in">
                <label className="text-sm font-medium text-foreground">{t('reports.filters.startDate', 'Start Date')}</label>
                <input 
                  type="date"
                  max={getMaxAllowedDate()}
                  value={startDate}
                  onChange={(e) => { 
                    const val = e.target.value;
                    if (val && !assertAllowedDate(val, t, false, financialYears[0]?.endDate)) return;
                    setStartDate(val); 
                    clearReportState(); 
                  }}
                  className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background"
                />
              </div>
              <div className="space-y-1.5 animate-fade-in">
                <label className="text-sm font-medium text-foreground">{t('reports.filters.endDate', 'End Date')}</label>
                <input 
                  type="date"
                  max={getMaxAllowedDate()}
                  value={endDate}
                  onChange={(e) => { 
                    const val = e.target.value;
                    if (val && !assertAllowedDate(val, t, false, financialYears[0]?.endDate)) return;
                    setEndDate(val); 
                    clearReportState(); 
                  }}
                  className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background"
                />
              </div>
            </>
          )}

          <div className="space-y-1.5 flex items-end">
            <button 
              onClick={handleGenerate} 
              disabled={isGenerating || isLoadingFilters}
              className="w-full flex justify-center items-center px-4 py-2 bg-primary text-primary-foreground rounded-md shadow-sm hover:bg-primary/90 transition-all font-semibold disabled:opacity-50"
            >
              {isGenerating ? t('auto.generating', 'Generating...') : t('reports.generate', 'Generate Report')}
            </button>
          </div>

        </div>
      </div>
      
      {/* Search Toolbar (Only visible when report is generated) */}
      {reportData && !errorState && (
        <div className="bg-card rounded-xl border border-border shadow-sm p-4 print:hidden flex justify-between items-center">
          <div className="text-sm text-muted-foreground font-medium">
             {totalFiltered} {t('auto.recordsFound', 'Records Found')}
          </div>
          <div className="w-72">
            <ReportSearch onSearch={setSearchQuery} />
          </div>
        </div>
      )}
      
      </div> {/* END TOOLBAR WRAPPER */}

      {/* Preview Section */}
      <div className="min-h-[400px] overflow-x-auto overflow-y-hidden print:overflow-visible">
        {renderPreviewContent()}
      </div>

    </div>
  );
}
