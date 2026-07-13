import { useState, useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { getPaymentHistory } from '@/services/payment.service';
import type { PaymentResponse } from '@/contracts/payment.contract';
import { formatCurrency, formatDate, getCustomerFullName, getSelectedFYDates } from '@/utils/format';
import { getMaxAllowedDate } from '@/utils/dateValidation';
import { printElement } from '@/utils/print';
import { exportElementToPDF } from '@/utils/exportPdf';
import { toast } from 'sonner';
import { 
  ArrowLeft, Search, Printer, Download, FileText, Loader2, 
  CheckCircle2, X, ChevronLeft, ChevronRight, Filter,
  ChevronDown, ChevronUp, Copy, Eye, ExternalLink,
  CheckSquare, Square
} from 'lucide-react';

// Helpers
const getPaymentStatus = (p: PaymentResponse) => {
  const outstandingAfter = Math.max(0, (p.outstanding_before || 0) - (p.amount_paid || 0));
  if (outstandingAfter <= 0 && p.amount_paid > 0) return 'FULL SETTLEMENT';
  if (p.principal_component === 0 && p.interest_component > 0) return 'INTEREST ONLY';
  if (outstandingAfter > 0 && p.principal_component > 0) return 'PARTIAL PAYMENT';
  if ((p.outstanding_before || 0) <= 0 && p.amount_paid > 0) return 'ADVANCE';
  return 'UNKNOWN';
};

const StatusBadge = ({ status }: { status: string }) => {
  let colorClass = 'bg-muted text-muted-foreground border-border';
  switch(status) {
    case 'FULL SETTLEMENT': 
      colorClass = 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800';
      break;
    case 'PARTIAL PAYMENT': 
      colorClass = 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-900/30 dark:text-orange-400 dark:border-orange-800';
      break;
    case 'INTEREST ONLY': 
      colorClass = 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800';
      break;
    case 'ADVANCE': 
      colorClass = 'bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
      break;
  }
  return (
    <span className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold border ${colorClass}`}>
      {status}
    </span>
  );
};

export function PaymentHistoryPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();

  const [payments, setPayments] = useState<PaymentResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [paymentMode, setPaymentMode] = useState('ALL');
  const [paymentStatus, setPaymentStatus] = useState('ALL');
  
  // Advanced Filters
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [financialYear, setFinancialYear] = useState('ALL');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  
  // Sorting
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' }>({ key: 'date', direction: 'desc' });
  
  // Bulk Selection
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);

  // Receipt Drawer
  const [selectedReceipt, setSelectedReceipt] = useState<PaymentResponse | null>(null);

  // Fetch logic
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const fetchAllPayments = async () => {
    if (abortControllerRef.current) abortControllerRef.current.abort();
    abortControllerRef.current = new AbortController();
    setIsLoading(true);
    try {
      const res = await getPaymentHistory(0, 5000);
      if (res && res.payments) {
        setPayments(res.payments);
      }
    } catch (error: any) {
      if (error.name !== 'AbortError') {
        console.error("Failed to fetch payment history", error);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAllPayments();
    return () => {
      if (abortControllerRef.current) abortControllerRef.current.abort();
    };
  }, [t]);

  const handleBack = () => {
    const state = location.state as any;
    if (state && state.from) {
      navigate(state.from, { state: { customer_id: state.customerId, loan_id: state.loanId } });
    } else {
      navigate('/payments');
    }
  };

  // Derived filtered data
  const filteredPayments = useMemo(() => {
    let filtered = payments.filter(p => {
      if (dateRange.start && new Date(p.payment_date) < new Date(dateRange.start)) return false;
      if (dateRange.end && new Date(p.payment_date) > new Date(dateRange.end)) return false;
      if (paymentMode !== 'ALL' && p.payment_mode !== paymentMode) return false;
      if (paymentStatus !== 'ALL' && getPaymentStatus(p) !== paymentStatus) return false;
      if (minAmount && p.amount_paid < Number(minAmount)) return false;
      if (maxAmount && p.amount_paid > Number(maxAmount)) return false;
      
      if (financialYear !== 'ALL') {
        const py = new Date(p.payment_date);
        const y = py.getFullYear();
        const m = py.getMonth(); // 0-based
        const fy = m >= 3 ? y : y - 1;
        if (`${fy}-${fy+1}` !== financialYear) return false;
      }

      if (debouncedSearch) {
        const term = debouncedSearch.toLowerCase().replace(/\s+/g, '');
        const receiptNo = (p.payment_number || String(p.payment_id)).toLowerCase().replace(/\s+/g, '');
        const custName = getCustomerFullName(p).toLowerCase().replace(/\s+/g, '');
        const loanNo = (p.loan_number || '').toLowerCase().replace(/\s+/g, '');
        const amtStr = String(p.amount_paid);

        if (
          !receiptNo.includes(term) &&
          !custName.includes(term) &&
          !loanNo.includes(term) &&
          !amtStr.includes(term)
        ) {
          return false;
        }
      }
      return true;
    });

    // Sorting
    filtered.sort((a, b) => {
      let aVal: any = '';
      let bVal: any = '';
      
      switch(sortConfig.key) {
        case 'date':
          aVal = new Date(a.payment_date).getTime();
          bVal = new Date(b.payment_date).getTime();
          break;
        case 'amount':
          aVal = a.amount_paid;
          bVal = b.amount_paid;
          break;
        case 'interest':
          aVal = a.interest_component;
          bVal = b.interest_component;
          break;
        case 'principal':
          aVal = a.principal_component;
          bVal = b.principal_component;
          break;
        case 'outstanding':
          aVal = Math.max(0, (a.outstanding_before || 0) - (a.amount_paid || 0));
          bVal = Math.max(0, (b.outstanding_before || 0) - (b.amount_paid || 0));
          break;
        case 'customer':
          aVal = getCustomerFullName(a).toLowerCase();
          bVal = getCustomerFullName(b).toLowerCase();
          break;
        case 'loan':
          aVal = (a.loan_number || '').toLowerCase();
          bVal = (b.loan_number || '').toLowerCase();
          break;
      }
      
      if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });

    return filtered;
  }, [payments, dateRange, paymentMode, paymentStatus, minAmount, maxAmount, financialYear, debouncedSearch, sortConfig]);

  // KPIs
  const kpis = useMemo(() => {
    let totalAmount = 0;
    let totalPrincipal = 0;
    let totalInterest = 0;
    let fullSettlements = 0;
    let partialPayments = 0;

    filteredPayments.forEach(p => {
      totalAmount += p.amount_paid;
      totalPrincipal += p.principal_component;
      totalInterest += p.interest_component;
      const status = getPaymentStatus(p);
      if (status === 'FULL SETTLEMENT') fullSettlements++;
      if (status === 'PARTIAL PAYMENT') partialPayments++;
    });

    return {
      count: filteredPayments.length,
      totalAmount,
      totalPrincipal,
      totalInterest,
      fullSettlements,
      partialPayments
    };
  }, [filteredPayments]);

  const totalPages = Math.ceil(filteredPayments.length / rowsPerPage) || 1;
  const paginatedPayments = filteredPayments.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);

  useEffect(() => {
    setCurrentPage(1);
    setSelectedIds(new Set()); // Reset selection on filter change
  }, [dateRange, paymentMode, paymentStatus, minAmount, maxAmount, financialYear, debouncedSearch, rowsPerPage]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setDebouncedSearch('');
    setDateRange({ start: '', end: '' });
    setPaymentMode('ALL');
    setPaymentStatus('ALL');
    setFinancialYear('ALL');
    setMinAmount('');
    setMaxAmount('');
    setCurrentPage(1);
  };

  const handleSort = (key: string) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === paginatedPayments.length && paginatedPayments.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(paginatedPayments.map(p => p.payment_id)));
    }
  };

  const toggleSelect = (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setSelectedIds(newSet);
  };

  const copyReceipt = (receiptNo: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(receiptNo);
    toast.success('Copied to clipboard');
  };

  const navigateToLoan = (loanId: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    navigate(`/loans/${loanId}`);
  };

  const handleExportPDF = async (bulk = false) => {
    try {
      await exportElementToPDF({
        elementId: bulk ? 'payment-history-table' : 'printable-receipt-card',
        filename: bulk ? 'Bulk-Payment-History.pdf' : `Receipt-${selectedReceipt?.payment_number || selectedReceipt?.payment_id}.pdf`
      });
      toast.success('PDF Downloaded successfully!');
    } catch (e) {
      toast.error('Failed to generate PDF');
    }
  };

  const handlePrint = (bulk = false) => {
    printElement(bulk ? 'payment-history-table' : 'printable-receipt-card', bulk ? 'Bulk-Payment-Report' : `Receipt-${selectedReceipt?.payment_number || selectedReceipt?.payment_id}`);
  };

  const SortIcon = ({ columnKey }: { columnKey: string }) => {
    if (sortConfig.key !== columnKey) return null;
    return sortConfig.direction === 'asc' ? <ChevronUp className="w-3 h-3 inline ml-1" /> : <ChevronDown className="w-3 h-3 inline ml-1" />;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 pb-24">
      {/* Sticky Top Action Bar */}
      <div className="sticky top-0 z-40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 pb-4 pt-2 -mt-2">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="flex items-center gap-4">
            <button 
              onClick={handleBack}
              className="p-2 border border-input rounded-md hover:bg-muted text-muted-foreground transition-colors"
              title="Go Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-2xl font-bold text-foreground">Payment History</h1>
              <p className="text-sm text-muted-foreground hidden sm:block">View and analyze all collections.</p>
            </div>
          </div>
          
          <div className="flex flex-wrap items-center gap-2">
            {selectedIds.size > 0 && (
              <span className="text-sm font-medium text-primary mr-2 bg-primary/10 px-3 py-1 rounded-full border border-primary/20">
                {selectedIds.size} selected
              </span>
            )}
            <button onClick={() => fetchAllPayments()} className="px-4 py-2 border border-input bg-background hover:bg-muted text-foreground rounded-md text-sm font-medium transition-colors">
              Refresh
            </button>
            <button onClick={() => handleExportPDF(true)} className="flex items-center px-4 py-2 bg-background border border-input hover:bg-muted text-foreground rounded-md text-sm font-medium transition-colors">
              <Download className="w-4 h-4 mr-2" />
              Export PDF
            </button>
            <button onClick={() => handlePrint(true)} className="flex items-center px-4 py-2 bg-background border border-input hover:bg-muted text-foreground rounded-md text-sm font-medium transition-colors">
              <Printer className="w-4 h-4 mr-2" />
              Print
            </button>
          </div>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="bg-card border border-border rounded-lg p-4 shadow-sm flex flex-col justify-between">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Payments</p>
          <p className="text-xl font-bold text-foreground mt-1">{kpis.count}</p>
        </div>
        <div className="bg-card border border-border rounded-lg p-4 shadow-sm flex flex-col justify-between">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Total Collected</p>
          <p className="text-xl font-bold text-primary mt-1">{formatCurrency(kpis.totalAmount)}</p>
        </div>
        <div className="bg-card border border-border rounded-lg p-4 shadow-sm flex flex-col justify-between">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Principal</p>
          <p className="text-xl font-bold text-emerald-600 mt-1">{formatCurrency(kpis.totalPrincipal)}</p>
        </div>
        <div className="bg-card border border-border rounded-lg p-4 shadow-sm flex flex-col justify-between">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Interest</p>
          <p className="text-xl font-bold text-purple-600 mt-1">{formatCurrency(kpis.totalInterest)}</p>
        </div>
        <div className="bg-card border border-border rounded-lg p-4 shadow-sm flex flex-col justify-between">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Full Settlements</p>
          <p className="text-xl font-bold text-emerald-600 mt-1">{kpis.fullSettlements}</p>
        </div>
        <div className="bg-card border border-border rounded-lg p-4 shadow-sm flex flex-col justify-between">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Partial Payments</p>
          <p className="text-xl font-bold text-orange-600 mt-1">{kpis.partialPayments}</p>
        </div>
      </div>

      {/* Filters Area */}
      <div className="bg-card border border-border shadow-sm rounded-xl overflow-hidden">
        <div className="p-5 flex flex-col gap-4">
          {/* Top Row Filters */}
          <div className="flex flex-col md:flex-row gap-4 items-end">
            <div className="flex-1 w-full relative">
              <label className="block text-xs font-medium text-muted-foreground mb-1 uppercase">Global Search</label>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Receipt, Name, Loan No, Amount..."
                className="w-full pl-9 pr-4 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background text-sm h-10 transition-shadow"
              />
              <Search className="absolute left-3 top-7 w-4 h-4 text-muted-foreground" />
            </div>

            <div className="w-full md:w-40">
              <label className="block text-xs font-medium text-muted-foreground mb-1 uppercase">Start Date</label>
              <input
                type="date"
                max={getMaxAllowedDate(getSelectedFYDates().endDate)}
                value={dateRange.start}
                onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                className="w-full px-3 py-2 border border-input rounded-md bg-background text-sm h-10 focus:ring-2 focus:ring-primary/50 transition-shadow"
              />
            </div>
            <div className="w-full md:w-40">
              <label className="block text-xs font-medium text-muted-foreground mb-1 uppercase">End Date</label>
              <input
                type="date"
                max={getMaxAllowedDate(getSelectedFYDates().endDate)}
                value={dateRange.end}
                onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
                className="w-full px-3 py-2 border border-input rounded-md bg-background text-sm h-10 focus:ring-2 focus:ring-primary/50 transition-shadow"
              />
            </div>
          </div>

          {/* Advanced Filters Toggle */}
          <button 
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="flex items-center text-sm font-medium text-muted-foreground hover:text-foreground transition-colors self-start"
          >
            {showAdvanced ? <ChevronUp className="w-4 h-4 mr-1" /> : <ChevronDown className="w-4 h-4 mr-1" />}
            Advanced Filters
          </button>

          {/* Advanced Filters Section */}
          {showAdvanced && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 pt-2 border-t border-border/50 animate-in slide-in-from-top-2">
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1 uppercase">Status</label>
                <select
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value)}
                  className="w-full px-3 py-2 border border-input rounded-md bg-background text-sm h-10"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="FULL SETTLEMENT">Full Settlement</option>
                  <option value="PARTIAL PAYMENT">Partial Payment</option>
                  <option value="INTEREST ONLY">Interest Only</option>
                  <option value="ADVANCE">Advance</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1 uppercase">Mode</label>
                <select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value)}
                  className="w-full px-3 py-2 border border-input rounded-md bg-background text-sm h-10"
                >
                  <option value="ALL">All Modes</option>
                  <option value="CASH">CASH</option>
                  <option value="UPI">UPI</option>
                  <option value="BANK_TRANSFER">BANK TRANSFER</option>
                  <option value="CHEQUE">CHEQUE</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1 uppercase">Min Amount</label>
                <input
                  type="number"
                  value={minAmount}
                  onChange={(e) => setMinAmount(e.target.value)}
                  placeholder="₹0.00"
                  className="w-full px-3 py-2 border border-input rounded-md bg-background text-sm h-10"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1 uppercase">Max Amount</label>
                <input
                  type="number"
                  value={maxAmount}
                  onChange={(e) => setMaxAmount(e.target.value)}
                  placeholder="₹100,000.00"
                  className="w-full px-3 py-2 border border-input rounded-md bg-background text-sm h-10"
                />
              </div>
            </div>
          )}

          {/* Action Row */}
          <div className="flex justify-end pt-2 border-t border-border/50 mt-2">
             <button 
              onClick={handleResetFilters}
              className="flex items-center px-4 py-2 border border-input bg-background hover:bg-muted text-foreground rounded-md text-sm font-medium transition-colors h-10"
            >
              <Filter className="w-4 h-4 mr-2" />
              Reset Filters
            </button>
          </div>
        </div>
      </div>

      {/* Table Section */}
      <div className="bg-card border border-border shadow-sm rounded-xl overflow-hidden flex flex-col">
        {isLoading ? (
          <div className="flex flex-col justify-center items-center py-24 space-y-4">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
            <p className="text-muted-foreground animate-pulse text-sm">Loading financial records...</p>
          </div>
        ) : filteredPayments.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-32 px-4 text-center bg-muted/20">
            <div className="w-16 h-16 bg-background rounded-full flex items-center justify-center mb-4 shadow-sm text-muted-foreground border border-border">
              <FileText className="w-8 h-8 opacity-40" />
            </div>
            <h3 className="text-lg font-bold text-foreground">No payment records were found.</h3>
            <p className="text-muted-foreground text-sm max-w-sm mt-1 mb-6">
              Try changing your filters or search criteria.
            </p>
            <button onClick={handleResetFilters} className="px-4 py-2 bg-primary text-primary-foreground hover:bg-primary/90 rounded-md text-sm font-medium transition-colors shadow-sm">
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto w-full" id="payment-history-table">
            <table className="w-full text-left text-sm whitespace-nowrap min-w-[1400px]">
              <thead className="bg-muted/80 text-muted-foreground uppercase text-[10px] font-semibold border-b border-border select-none">
                <tr>
                  <th className="px-4 py-3 w-12 text-center">
                    <button onClick={toggleSelectAll} className="flex items-center justify-center w-full h-full text-muted-foreground hover:text-foreground">
                      {selectedIds.size === paginatedPayments.length && paginatedPayments.length > 0 ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
                    </button>
                  </th>
                  <th className="px-4 py-3 cursor-pointer hover:bg-muted transition-colors" onClick={() => handleSort('date')}>
                    Date <SortIcon columnKey="date" />
                  </th>
                  <th className="px-4 py-3">Receipt No</th>
                  <th className="px-4 py-3 cursor-pointer hover:bg-muted transition-colors" onClick={() => handleSort('customer')}>
                    Customer <SortIcon columnKey="customer" />
                  </th>
                  <th className="px-4 py-3 cursor-pointer hover:bg-muted transition-colors" onClick={() => handleSort('loan')}>
                    Loan No <SortIcon columnKey="loan" />
                  </th>
                  <th className="px-4 py-3 text-right cursor-pointer hover:bg-muted transition-colors" onClick={() => handleSort('amount')}>
                    Amount Paid <SortIcon columnKey="amount" />
                  </th>
                  <th className="px-4 py-3 text-right cursor-pointer hover:bg-muted transition-colors" onClick={() => handleSort('interest')}>
                    Interest <SortIcon columnKey="interest" />
                  </th>
                  <th className="px-4 py-3 text-right cursor-pointer hover:bg-muted transition-colors" onClick={() => handleSort('principal')}>
                    Principal <SortIcon columnKey="principal" />
                  </th>
                  <th className="px-4 py-3 text-right cursor-pointer hover:bg-muted transition-colors" onClick={() => handleSort('outstanding')}>
                    Outstanding <SortIcon columnKey="outstanding" />
                  </th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3">Collected By</th>
                  <th className="px-4 py-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 font-medium text-foreground">
                {paginatedPayments.map((p) => {
                  const isSelected = selectedIds.has(p.payment_id);
                  return (
                    <tr 
                      key={p.payment_id} 
                      onClick={() => setSelectedReceipt(p)}
                      className={`transition-colors cursor-pointer ${isSelected ? 'bg-primary/5 hover:bg-primary/10' : 'hover:bg-muted/40'}`}
                    >
                      <td className="px-4 py-3 text-center" onClick={(e) => toggleSelect(p.payment_id, e)}>
                        <div className="flex items-center justify-center text-muted-foreground hover:text-foreground">
                          {isSelected ? <CheckSquare className="w-4 h-4 text-primary" /> : <Square className="w-4 h-4" />}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{formatDate(p.payment_date)}</td>
                      <td className="px-4 py-3">
                        <div 
                          className="font-mono text-xs text-foreground hover:text-primary flex items-center gap-1 group w-max"
                          onClick={(e) => copyReceipt(p.payment_number || String(p.payment_id), e)}
                          title="Click to copy"
                        >
                          {p.payment_number || String(p.payment_id)}
                          <Copy className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="max-w-[200px] truncate" title={getCustomerFullName(p)}>
                          {getCustomerFullName(p)}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {p.loan_number ? (
                          <div 
                            className="font-mono text-xs font-semibold text-primary hover:underline hover:text-primary/80 flex items-center gap-1"
                            onClick={(e) => navigateToLoan(p.loan_id, e)}
                          >
                            {p.loan_number}
                            <ExternalLink className="w-3 h-3" />
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-foreground bg-emerald-50/10 dark:bg-emerald-900/10">
                        {formatCurrency(p.amount_paid)}
                      </td>
                      <td className="px-4 py-3 text-right text-purple-600 font-semibold">{formatCurrency(p.interest_component)}</td>
                      <td className="px-4 py-3 text-right text-emerald-600 font-semibold">{formatCurrency(p.principal_component)}</td>
                      <td className="px-4 py-3 text-right font-semibold">
                        {formatCurrency(Math.max(0, (p.outstanding_before || 0) - (p.amount_paid || 0)))}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <StatusBadge status={getPaymentStatus(p)} />
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          {p.payment_mode}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="max-w-[120px] truncate text-xs text-muted-foreground" title={p.received_by_name || '—'}>
                          {p.received_by_name || '—'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-2" onClick={e => e.stopPropagation()}>
                          <button onClick={() => setSelectedReceipt(p)} className="p-1.5 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded transition-colors" title="View Details">
                            <Eye className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {!isLoading && filteredPayments.length > 0 && (
          <div className="p-4 border-t border-border flex flex-col sm:flex-row justify-between items-center gap-4 bg-muted/10">
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Rows:</span>
              <select
                value={rowsPerPage}
                onChange={(e) => setRowsPerPage(Number(e.target.value))}
                className="border border-input rounded-md bg-background text-sm px-2 py-1 focus:outline-none focus:ring-1 focus:ring-primary/50 cursor-pointer"
              >
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={500}>500</option>
              </select>
            </div>
            <div className="text-sm text-muted-foreground font-medium">
              Showing {(currentPage - 1) * rowsPerPage + 1} to {Math.min(currentPage * rowsPerPage, filteredPayments.length)} of {filteredPayments.length} entries
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className="p-1.5 border border-input rounded-md disabled:opacity-50 hover:bg-muted transition-colors bg-background text-foreground"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm font-medium px-3 text-foreground">Page {currentPage} of {totalPages}</span>
              <button
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 border border-input rounded-md disabled:opacity-50 hover:bg-muted transition-colors bg-background text-foreground"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Advanced Receipt Drawer */}
      {selectedReceipt && (
        <div className="fixed inset-0 z-50 flex justify-end bg-background/80 backdrop-blur-sm">
          {/* Backdrop Click */}
          <div className="absolute inset-0" onClick={() => setSelectedReceipt(null)} />
          
          <div className="relative w-full max-w-lg h-full bg-card border-l border-border shadow-2xl flex flex-col animate-in slide-in-from-right-full duration-300">
            {/* Drawer Header */}
            <div className="px-6 py-5 border-b border-border bg-muted/30 flex justify-between items-center">
              <div>
                <h2 className="text-lg font-bold text-foreground">Payment Details</h2>
                <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-2">
                  <span className="font-mono">{selectedReceipt.payment_number || selectedReceipt.payment_id}</span>
                  <StatusBadge status={getPaymentStatus(selectedReceipt)} />
                </p>
              </div>
              <button 
                onClick={() => setSelectedReceipt(null)}
                className="p-2 text-muted-foreground hover:text-foreground hover:bg-muted rounded-full transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-8" id="printable-receipt-card">
              
              {/* Payment Info */}
              <section className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground border-b border-border pb-1">Payment Information</h3>
                <div className="grid grid-cols-2 gap-y-4 gap-x-2 text-sm">
                  <div>
                    <p className="text-muted-foreground text-xs">Payment Date</p>
                    <p className="font-semibold text-foreground">{formatDate(selectedReceipt.payment_date)}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground text-xs">Payment Mode</p>
                    <p className="font-semibold text-foreground uppercase">{selectedReceipt.payment_mode}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground text-xs">Collected By</p>
                    <p className="font-semibold text-foreground">{selectedReceipt.received_by_name || '—'}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground text-xs">System Timestamp</p>
                    <p className="font-medium text-muted-foreground text-xs mt-0.5">{formatDate(selectedReceipt.created_at)}</p>
                  </div>
                </div>
              </section>

              {/* Customer Info */}
              <section className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground border-b border-border pb-1">Customer</h3>
                <div className="text-sm">
                  <p className="font-bold text-lg text-foreground">{getCustomerFullName(selectedReceipt)}</p>
                </div>
              </section>

              {/* Loan Info */}
              <section className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground border-b border-border pb-1">Loan Information</h3>
                <div className="grid grid-cols-2 gap-y-4 text-sm">
                  <div>
                    <p className="text-muted-foreground text-xs">Loan Number</p>
                    <p className="font-mono font-semibold text-primary">{selectedReceipt.loan_number || '—'}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground text-xs">Outstanding Before</p>
                    <p className="font-semibold text-foreground">{formatCurrency(selectedReceipt.outstanding_before)}</p>
                  </div>
                </div>
              </section>

              {/* Payment Breakdown */}
              <section className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground border-b border-border pb-1">Payment Breakdown</h3>
                <div className="bg-muted/40 rounded-lg p-4 space-y-3 border border-border/60">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-muted-foreground">Interest Collected</span>
                    <span className="font-bold text-purple-600">{formatCurrency(selectedReceipt.interest_component)}</span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-muted-foreground">Principal Reduced</span>
                    <span className="font-bold text-emerald-600">{formatCurrency(selectedReceipt.principal_component)}</span>
                  </div>
                  <div className="flex justify-between items-center text-base font-bold pt-3 border-t border-border/80 mt-1">
                    <span className="text-foreground">Total Paid</span>
                    <span className="text-primary text-xl">{formatCurrency(selectedReceipt.amount_paid)}</span>
                  </div>
                </div>
                
                <div className="flex justify-between items-center bg-card border border-border rounded-lg p-4 mt-2 shadow-sm">
                  <span className="text-sm font-semibold text-muted-foreground">Outstanding After</span>
                  <span className="font-black text-foreground text-lg">
                    {formatCurrency(Math.max(0, (selectedReceipt.outstanding_before || 0) - (selectedReceipt.amount_paid || 0)))}
                  </span>
                </div>
              </section>

              {/* Notes */}
              <section className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground border-b border-border pb-1">Notes & References</h3>
                <div className="grid grid-cols-1 gap-4 text-sm">
                  <div>
                    <p className="text-muted-foreground text-xs mb-1">Reference Number</p>
                    <p className="font-mono bg-muted inline-block px-2 py-1 rounded text-foreground border border-border">{selectedReceipt.reference_number || 'None provided'}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground text-xs mb-1">Remarks</p>
                    <p className="text-foreground bg-muted/30 p-3 rounded-md border border-border/50 text-xs leading-relaxed">
                      {selectedReceipt.remarks || 'No remarks added for this payment.'}
                    </p>
                  </div>
                </div>
              </section>
            </div>

            {/* Drawer Footer Actions */}
            <div className="p-4 bg-muted/50 border-t border-border flex flex-wrap gap-2 justify-end">
              {selectedReceipt.loan_number && (
                <button
                  type="button"
                  onClick={() => navigateToLoan(selectedReceipt.loan_id)}
                  className="px-4 py-2 bg-background border border-input hover:bg-muted text-foreground rounded-md text-sm font-medium transition-colors flex items-center mr-auto"
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  Open Loan
                </button>
              )}
              <button
                type="button"
                onClick={() => handleExportPDF()}
                className="px-4 py-2 bg-background border border-input hover:bg-muted text-foreground rounded-md text-sm font-medium transition-colors flex items-center"
              >
                <Download className="w-4 h-4 mr-2" />
                PDF
              </button>
              <button
                type="button"
                onClick={() => handlePrint()}
                className="px-4 py-2 bg-primary text-primary-foreground hover:bg-primary/90 rounded-md text-sm font-medium transition-colors flex items-center shadow-sm"
              >
                <Printer className="w-4 h-4 mr-2" />
                Print
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
