import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { getFinancialYears } from '@/utils/format';
import { getCustomers } from '@/services/customer.service';
import { getLoans } from '@/services/loan.service';
import type { CustomerResponse } from '@/contracts/customer.contract';
import type { LoanResponse } from '@/contracts/loan.contract';
import { toast } from 'sonner';
import { 
  PieChart, 
  Download, 
  Search,
  Filter,
  FileText
} from 'lucide-react';

type ReportType = 'customer' | 'loan' | 'capital' | 'payment' | 'rokad_mel' | 'audit_log';

export function ReportsPage() {
  const { t } = useTranslation();
  const financialYears = getFinancialYears();
  
  const [selectedType, setSelectedType] = useState<ReportType>('customer');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [selectedLoanId, setSelectedLoanId] = useState('');
  
  const [customers, setCustomers] = useState<CustomerResponse[]>([]);
  const [loans, setLoans] = useState<LoanResponse[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    if (financialYears.length > 0) {
      setStartDate(financialYears[0].startDate);
      setEndDate(financialYears[0].endDate);
    }
    const fetchData = async () => {
      setIsLoadingData(true);
      try {
        const [custRes, loanRes] = await Promise.all([
          getCustomers(1, 1000).catch(() => ({ customers: [], total: 0 })),
          getLoans(0, 1000).catch(() => ({ loans: [], total: 0 }))
        ]);
        setCustomers(custRes.customers || []);
        setLoans(loanRes.loans || []);
      } catch (err) {
        console.error("Error fetching dropdown data", err);
      } finally {
        setIsLoadingData(false);
      }
    };
    fetchData();
  }, []);

  const handleGenerate = () => {
    if (!startDate || !endDate) {
      toast.error(t('common.error') || "Please select a date range");
      return;
    }
    if (selectedType === 'customer' && !selectedCustomerId) {
      toast.error(t('common.error') || "Please select a customer");
      return;
    }
    if (selectedType === 'loan' && !selectedLoanId) {
      toast.error(t('common.error') || "Please select a loan");
      return;
    }
    setShowPreview(true);
    toast.success(t('reports.generating', 'Generating preview...'));
  };

  const handleDownload = (format: 'pdf' | 'excel') => {
    if (!showPreview) {
      toast.error(t('reports.selectToPreview', 'Please generate preview first'));
      return;
    }
    toast.info(`Downloading ${format.toUpperCase()}... (UI Only)`);
  };

  const renderPreviewContent = () => {
    if (!showPreview) {
      return (
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground bg-muted/20 rounded-lg border border-dashed border-border/60 h-full min-h-[250px]">
           <Filter className="w-12 h-12 mb-4 text-primary/40" />
           <p className="font-medium text-lg">{t('reports.selectToPreview', 'Select filters and click Generate')}</p>
        </div>
      );
    }

    switch (selectedType) {
      case 'customer':
        return (
          <div className="space-y-4 animate-fade-in">
            <h3 className="text-xl font-bold border-b border-border pb-3 flex items-center">
              <FileText className="w-6 h-6 mr-2 text-primary" />
              {t('reports.types.customer')} Preview
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-6 bg-muted/20 p-6 rounded-lg border border-border/50">
              <div><div className="text-sm text-muted-foreground">{t('customers.customerName')}</div><div className="font-semibold text-foreground mt-1">Placeholder Name</div></div>
              <div><div className="text-sm text-muted-foreground">{t('customers.customerCode')}</div><div className="font-semibold text-foreground mt-1">CUST-001</div></div>
              <div><div className="text-sm text-muted-foreground">{t('customers.mobile')}</div><div className="font-semibold text-foreground mt-1">+91 9999999999</div></div>
              <div><div className="text-sm text-muted-foreground">{t('customers.loansCount', 'Total Loans')}</div><div className="font-semibold text-foreground mt-1">3</div></div>
              <div><div className="text-sm text-muted-foreground">{t('dashboard.totalOutstanding')}</div><div className="text-2xl font-bold text-rose-600 mt-1">₹ 1,50,000</div></div>
            </div>
          </div>
        );
      case 'loan':
        return (
          <div className="space-y-4 animate-fade-in">
            <h3 className="text-xl font-bold border-b border-border pb-3 flex items-center">
              <FileText className="w-6 h-6 mr-2 text-primary" />
              {t('reports.types.loan')} Preview
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-6 bg-muted/20 p-6 rounded-lg border border-border/50">
              <div><div className="text-sm text-muted-foreground">{t('loans.loanNumber')}</div><div className="font-semibold text-foreground mt-1">LOAN-1004</div></div>
              <div><div className="text-sm text-muted-foreground">{t('customers.customerName')}</div><div className="font-semibold text-foreground mt-1">Placeholder Name</div></div>
              <div><div className="text-sm text-muted-foreground">{t('loans.principalAmount')}</div><div className="font-semibold text-foreground mt-1">₹ 50,000</div></div>
              <div><div className="text-sm text-muted-foreground">{t('loans.interestRate')}</div><div className="font-semibold text-foreground mt-1">₹ 5,000</div></div>
              <div><div className="text-sm text-muted-foreground">{t('dashboard.totalOutstanding')}</div><div className="text-2xl font-bold text-rose-600 mt-1">₹ 55,000</div></div>
            </div>
          </div>
        );
      case 'capital':
        return (
          <div className="space-y-4 animate-fade-in">
            <h3 className="text-xl font-bold border-b border-border pb-3 flex items-center">
              <FileText className="w-6 h-6 mr-2 text-primary" />
              {t('reports.types.capital')} Preview
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 bg-muted/20 p-6 rounded-lg border border-border/50">
              <div><div className="text-sm text-muted-foreground">{t('dashboard.totalCapital')}</div><div className="text-2xl font-bold text-primary mt-1">₹ 10,00,000</div></div>
              <div><div className="text-sm text-muted-foreground">{t('dashboard.availableCapital')}</div><div className="text-2xl font-bold text-emerald-600 mt-1">₹ 2,00,000</div></div>
              <div><div className="text-sm text-muted-foreground">{t('dashboard.capitalDeployed')}</div><div className="text-2xl font-bold text-rose-600 mt-1">₹ 8,00,000</div></div>
              <div><div className="text-sm text-muted-foreground">{t('dashboard.recentActivities', 'Transactions')}</div><div className="text-2xl font-bold text-foreground mt-1">145</div></div>
            </div>
          </div>
        );
      case 'payment':
        return (
          <div className="space-y-4 animate-fade-in">
            <h3 className="text-xl font-bold border-b border-border pb-3 flex items-center">
              <FileText className="w-6 h-6 mr-2 text-primary" />
              {t('reports.types.payment')} Preview
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 bg-muted/20 p-6 rounded-lg border border-border/50">
              <div><div className="text-sm text-muted-foreground">{t('dashboard.collections', 'Total Collections')}</div><div className="text-2xl font-bold text-emerald-600 mt-1">₹ 45,000</div></div>
              <div><div className="text-sm text-muted-foreground">Cash</div><div className="text-2xl font-bold text-foreground mt-1">₹ 25,000</div></div>
              <div><div className="text-sm text-muted-foreground">UPI</div><div className="text-2xl font-bold text-foreground mt-1">₹ 20,000</div></div>
              <div><div className="text-sm text-muted-foreground">{t('dashboard.recentActivities', 'Transactions')}</div><div className="text-2xl font-bold text-foreground mt-1">12</div></div>
            </div>
          </div>
        );
      case 'rokad_mel':
        return (
          <div className="space-y-4 animate-fade-in">
            <h3 className="text-xl font-bold border-b border-border pb-3 flex items-center">
              <FileText className="w-6 h-6 mr-2 text-primary" />
              {t('reports.types.rokadMel')} Preview
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 bg-muted/20 p-6 rounded-lg border border-border/50">
              <div><div className="text-sm text-muted-foreground">{t('rokadMel.openingBalance', 'Opening Balance')}</div><div className="font-semibold text-foreground mt-1">₹ 1,00,000</div></div>
              <div><div className="text-sm text-muted-foreground">{t('rokadMel.collectionsIn', 'Collections In')}</div><div className="font-semibold text-emerald-600 mt-1">₹ 45,000</div></div>
              <div><div className="text-sm text-muted-foreground">{t('rokadMel.loansOut', 'Loans Out')}</div><div className="font-semibold text-rose-600 mt-1">₹ 20,000</div></div>
              <div><div className="text-sm text-muted-foreground">{t('rokadMel.closingBalance', 'Closing Balance')}</div><div className="font-semibold text-primary mt-1">₹ 1,25,000</div></div>
            </div>
          </div>
        );
      case 'audit_log':
        return (
          <div className="space-y-4 animate-fade-in">
            <h3 className="text-xl font-bold border-b border-border pb-3 flex items-center">
              <FileText className="w-6 h-6 mr-2 text-primary" />
              {t('nav.auditLogs', 'Audit Logs')} Preview
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 bg-muted/20 p-6 rounded-lg border border-border/50">
              <div><div className="text-sm text-muted-foreground">Total Events</div><div className="font-semibold text-foreground mt-1">1,240</div></div>
              <div><div className="text-sm text-muted-foreground">Logins</div><div className="font-semibold text-foreground mt-1">45</div></div>
              <div><div className="text-sm text-muted-foreground">Data Modifications</div><div className="font-semibold text-foreground mt-1">12</div></div>
              <div><div className="text-sm text-muted-foreground">System Alerts</div><div className="font-semibold text-rose-600 mt-1">3</div></div>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-7xl mx-auto pb-8">
      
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
            onClick={() => handleDownload('pdf')} 
            disabled={!showPreview}
            className="flex items-center px-4 py-2 bg-rose-600 text-white rounded-md shadow-sm hover:bg-rose-700 transition disabled:opacity-50 font-medium"
          >
             <Download className="w-5 h-5 mr-2" /> {t('reports.pdf', 'Export PDF')}
          </button>
          <button 
            onClick={() => handleDownload('excel')} 
            disabled={!showPreview}
            className="flex items-center px-4 py-2 bg-emerald-600 text-white rounded-md shadow-sm hover:bg-emerald-700 transition disabled:opacity-50 font-medium"
          >
             <Download className="w-5 h-5 mr-2" /> {t('reports.excel', 'Export Excel')}
          </button>
        </div>
      </div>

      {/* Compact Filter Bar */}
      <div className="bg-card rounded-xl border border-border shadow-sm p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-5 items-end">
          
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-foreground">{t('reports.type', 'Report Type')}</label>
            <select 
              className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background"
              value={selectedType}
              onChange={(e) => {
                setSelectedType(e.target.value as ReportType);
                setShowPreview(false);
              }}
            >
              <option value="customer">{t('reports.types.customer')}</option>
              <option value="loan">{t('reports.types.loan')}</option>
              <option value="capital">{t('reports.types.capital')}</option>
              <option value="payment">{t('reports.types.payment')}</option>
              <option value="rokad_mel">{t('reports.types.rokadMel')}</option>
              <option value="audit_log">{t('nav.auditLogs', 'Audit Logs')}</option>
            </select>
          </div>

          {(selectedType === 'customer' || selectedType === 'payment') && (
            <div className="space-y-1.5 animate-fade-in">
              <label className="text-sm font-medium text-foreground">{t('nav.customers')} {(selectedType === 'customer') && <span className="text-rose-500">*</span>}</label>
              <select className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background" value={selectedCustomerId} onChange={e => {setSelectedCustomerId(e.target.value); setShowPreview(false);}}>
                <option value="">-- Select --</option>
                {customers.map(c => <option key={c.customer_id} value={c.customer_id}>{c.customer_code} - {c.customer_name}</option>)}
              </select>
            </div>
          )}

          {(selectedType === 'loan' || selectedType === 'payment') && (
            <div className="space-y-1.5 animate-fade-in">
              <label className="text-sm font-medium text-foreground">{t('nav.loans')} {(selectedType === 'loan') && <span className="text-rose-500">*</span>}</label>
              <select className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background" value={selectedLoanId} onChange={e => {setSelectedLoanId(e.target.value); setShowPreview(false);}}>
                <option value="">-- Select --</option>
                {loans.map(l => <option key={l.loan_id} value={l.loan_id}>{l.loan_number} - {l.customer_name}</option>)}
              </select>
            </div>
          )}

          {/* FY Selector */}
          <div className="space-y-1.5">
             <label className="text-sm font-medium text-foreground">{t('dashboard.financialYear', 'Financial Year')}</label>
             <select 
                className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background"
                onChange={e => {
                  const fy = financialYears.find(f => f.value === e.target.value);
                  if (fy) { setStartDate(fy.startDate); setEndDate(fy.endDate); }
                  setShowPreview(false);
                }}
             >
                <option value="">{t('reports.filters.dateRange', 'Custom Range')}</option>
                {financialYears.map(fy => <option key={fy.value} value={fy.value}>{fy.label}</option>)}
             </select>
          </div>

          <div className="space-y-1.5">
            <button onClick={handleGenerate} className="w-full flex items-center justify-center px-4 py-2 bg-primary text-primary-foreground font-medium rounded-md hover:bg-primary/90 transition shadow-sm h-[42px]">
              <Search className="w-5 h-5 mr-2" />
              {t('reports.generate', 'Generate')}
            </button>
          </div>

        </div>
      </div>

      {/* Preview Section */}
      <div className="bg-card rounded-xl border border-border shadow-sm p-6 min-h-[300px]">
        {renderPreviewContent()}
      </div>

    </div>
  );
}
