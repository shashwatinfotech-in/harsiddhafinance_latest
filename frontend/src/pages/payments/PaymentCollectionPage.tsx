import { useState, useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { getCustomers, getCustomer } from '@/services/customer.service';
import { getCustomerLoans, getLoan } from '@/services/loan.service';
import { getPaymentHistory, collectPayment } from '@/services/payment.service';
import type { CustomerResponse } from '@/contracts/customer.contract';
import type { LoanResponse } from '@/contracts/loan.contract';
import type { PaymentResponse } from '@/contracts/payment.contract';
import { formatCurrency, formatDate, getSelectedFYDates } from '@/utils/format';
import { assertAllowedDate, getMaxAllowedDate } from '@/utils/dateValidation';
import { toast } from 'sonner';
import { TruncatedText } from '@/components/ui/TruncatedText';
import { useAuth } from '@/hooks/useAuth';
import { printElement } from '@/utils/print';
import { exportElementToPDF } from '@/utils/exportPdf';
import { 
  Search, 
  User, 
  Wallet, 
  Percent, 
  TrendingUp, 
  Banknote, 
  CheckCircle2, 
  AlertCircle, 
  Printer, 
  Download, 
  X, 
  FileText, 
  Calendar, 
  CreditCard, 
  Loader2,
  Clock,
  ArrowRight
} from 'lucide-react';

export function PaymentCollectionPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedLoanId = searchParams.get('loan_id');
  const preselectedCustomerId = searchParams.get('customer_id');

  const { user: currentUser } = useAuth();

  // Search & Selection State
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [customers, setCustomers] = useState<CustomerResponse[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerResponse | null>(null);
  const [selectedLoan, setSelectedLoan] = useState<LoanResponse | null>(null);
  const [loans, setLoans] = useState<LoanResponse[]>([]);
  const [paymentHistory, setPaymentHistory] = useState<PaymentResponse[]>([]);

  // Loading States
  const [isCustomersLoading, setIsCustomersLoading] = useState(false);
  const [isLoansLoading, setIsLoansLoading] = useState(false);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    amount_paid: '',
    payment_mode: 'CASH',
    payment_date: new Date().toISOString().split('T')[0],
    reference_number: '',
    remarks: '',
  });

  // Success Receipt State
  const [receipt, setReceipt] = useState<PaymentResponse | null>(null);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);

  // Refs to handle race conditions
  const activeSearchRef = useRef<number>(0);
  const activeLoansRef = useRef<number>(0);
  const activeHistoryRef = useRef<number>(0);

  // 1. Debounce Search Query
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  // 2. Fetch Customers when Debounced Search query changes
  useEffect(() => {
    const fetchCustomersData = async () => {
      setIsCustomersLoading(true);
      const requestId = ++activeSearchRef.current;
      try {
        const response = await getCustomers(1, 100, debouncedSearch || undefined);
        if (requestId === activeSearchRef.current) {
          setCustomers(response.customers || []);
        }
      } catch (error) {
        console.error("Failed to fetch customers", error);
        if (requestId === activeSearchRef.current) {
          setCustomers([]);
        }
      } finally {
        if (requestId === activeSearchRef.current) {
          setIsCustomersLoading(false);
        }
      }
    };

    fetchCustomersData();
  }, [debouncedSearch]);

  // 3. Handle preselected Loan ID
  useEffect(() => {
    if (!preselectedLoanId) return;

    const loadPreselectedLoan = async () => {
      setIsLoansLoading(true);
      try {
        const loan = await getLoan(parseInt(preselectedLoanId, 10));
        const customer = await getCustomer(loan.customer_id);
        setSelectedCustomer(customer);
        setSelectedLoan(loan);
        setFormData(prev => ({
          ...prev,
          amount_paid: Number(loan.outstanding).toFixed(2),
        }));
      } catch (error) {
        console.error("Failed to load preselected loan", error);
        toast.error(t('messages.failedToFetchLoanDetails') || 'Failed to load preselected loan');
      } finally {
        setIsLoansLoading(false);
      }
    };

    loadPreselectedLoan();
  }, [preselectedLoanId]);

  // 4. Handle preselected Customer ID
  useEffect(() => {
    if (!preselectedCustomerId || preselectedLoanId) return;

    const loadPreselectedCustomer = async () => {
      setIsCustomersLoading(true);
      try {
        const customer = await getCustomer(parseInt(preselectedCustomerId, 10));
        setSelectedCustomer(customer);
      } catch (error) {
        console.error("Failed to load preselected customer", error);
      } finally {
        setIsCustomersLoading(false);
      }
    };

    loadPreselectedCustomer();
  }, [preselectedCustomerId, preselectedLoanId]);

  // 5. Load loans for the selected customer
  useEffect(() => {
    if (!selectedCustomer) {
      setLoans([]);
      setSelectedLoan(null);
      return;
    }

    // Skip reloading if we pre-selected the loan and it's already active
    if (selectedLoan && selectedLoan.customer_id === selectedCustomer.customer_id) {
      return;
    }

    const fetchLoans = async () => {
      setIsLoansLoading(true);
      setSelectedLoan(null);
      const requestId = ++activeLoansRef.current;
      try {
        const data = await getCustomerLoans(selectedCustomer.customer_id);
        if (requestId === activeLoansRef.current) {
          // Display only ACTIVE and OVERDUE loans, hide CLOSED
          const filteredLoans = data.filter(l => l.status === 'ACTIVE' || l.status === 'OVERDUE');
          setLoans(filteredLoans);
        }
      } catch (error) {
        console.error("Failed to fetch customer loans", error);
        if (requestId === activeLoansRef.current) {
          setLoans([]);
          toast.error(t('messages.failedToFetchLoanDetails'));
        }
      } finally {
        if (requestId === activeLoansRef.current) {
          setIsLoansLoading(false);
        }
      }
    };

    fetchLoans();
  }, [selectedCustomer]);

  // 6. Load payment history for the selected loan
  useEffect(() => {
    if (!selectedLoan) {
      setPaymentHistory([]);
      return;
    }

    const fetchHistory = async () => {
      setIsHistoryLoading(true);
      const requestId = ++activeHistoryRef.current;
      try {
        const response = await getPaymentHistory(0, 100, { loan_id: selectedLoan.loan_id });
        if (requestId === activeHistoryRef.current) {
          setPaymentHistory(response.payments || []);
        }
      } catch (error) {
        console.error("Failed to fetch payment history", error);
        if (requestId === activeHistoryRef.current) {
          setPaymentHistory([]);
        }
      } finally {
        if (requestId === activeHistoryRef.current) {
          setIsHistoryLoading(false);
        }
      }
    };

    fetchHistory();
  }, [selectedLoan]);

  // Frontend customer filter (case/space insensitive)
  const filteredCustomersList = useMemo(() => {
    const q = debouncedSearch.toLowerCase().trim().replace(/\s+/g, '');
    if (!q) return customers.slice(0, 5); // display top 5 when empty

    return customers.filter(c => {
      const code = (c.customer_code || '').toLowerCase().replace(/\s+/g, '');
      const firstName = (c.first_name || '').toLowerCase().replace(/\s+/g, '');
      const lastName = (c.last_name || '').toLowerCase().replace(/\s+/g, '');
      const fullName = `${c.first_name} ${c.last_name}`.toLowerCase().replace(/\s+/g, '');
      const addr = (c.address || '').toLowerCase().replace(/\s+/g, '');
      return code.includes(q) || firstName.includes(q) || lastName.includes(q) || fullName.includes(q) || addr.includes(q);
    });
  }, [customers, debouncedSearch]);

  // Live calculation values
  const calculations = useMemo(() => {
    if (!selectedLoan) return null;

    const amountPaid = Number(formData.amount_paid || 0);
    const principalBefore = Number(selectedLoan.current_principal_amount || 0);
    const interestBefore = Number(selectedLoan.interest_till_today || 0);
    const outstandingBefore = principalBefore + interestBefore;

    const interestCollected = Math.min(amountPaid, interestBefore);
    const principalReduced = Math.max(0, amountPaid - interestCollected);

    const interestRemaining = Math.max(0, interestBefore - interestCollected);
    const principalAfter = Math.max(0, principalBefore - principalReduced);
    const outstandingAfter = Math.max(0, outstandingBefore - amountPaid);
    
    // Status should be closed only if outstanding after payment drops exactly to 0 or below
    const statusAfter = outstandingAfter <= 0 && amountPaid > 0 ? 'CLOSED' : selectedLoan.status;

    return {
      principalBefore,
      interestBefore,
      outstandingBefore,
      interestCollected,
      principalReduced,
      interestRemaining,
      principalAfter,
      outstandingAfter,
      statusAfter,
    };
  }, [selectedLoan, formData.amount_paid]);

  // Form Validation
  const isFormValid = useMemo(() => {
    if (!selectedCustomer || !selectedLoan) return false;
    const amount = Number(formData.amount_paid || 0);
    if (amount <= 0) return false;

    // Cannot exceed backend outstanding rules (cannot pay more than outstanding)
    const maxAllowed = Number(selectedLoan.current_principal_amount || 0) + Number(selectedLoan.interest_till_today || 0);
    if (amount > maxAllowed) return false;

    // Reference required for UPI, BANK_TRANSFER, CHEQUE
    if (formData.payment_mode !== 'CASH' && !formData.reference_number.trim()) {
      return false;
    }

    return true;
  }, [selectedCustomer, selectedLoan, formData]);

  // Refresh helper (Dynamic UI Update)
  const refreshSummaryData = async () => {
    if (!selectedCustomer) return;
    try {
      // Refresh Customer details
      const freshCust = await getCustomer(selectedCustomer.customer_id);
      setSelectedCustomer(freshCust);

      // Refresh Loan details list
      const freshLoans = await getCustomerLoans(selectedCustomer.customer_id);
      const active = freshLoans.filter(l => l.status === 'ACTIVE' || l.status === 'OVERDUE');
      setLoans(active);

      // Refresh currently selected loan if it is still active/overdue
      if (selectedLoan) {
        const freshSelected = freshLoans.find(l => l.loan_id === selectedLoan.loan_id);
        if (freshSelected) {
          setSelectedLoan(freshSelected);
        }
      }

      // Dispatch global refresh events so dashboard / capital / rokad mel update
      window.dispatchEvent(new Event('financial-year-changed'));
    } catch (e) {
      console.error("Refresh sync failed", e);
    }
  };

  // Submit collection
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid || isSubmitting || !selectedLoan) return;

    const { endDate } = getSelectedFYDates();
    if (!assertAllowedDate(formData.payment_date, t, false, endDate)) return;

    setIsSubmitting(true);
    try {
      const response = await collectPayment({
        loan_id: selectedLoan.loan_id,
        amount_paid: Number(formData.amount_paid),
        payment_mode: formData.payment_mode as any,
        payment_date: formData.payment_date,
        remarks: formData.remarks || undefined,
        reference_number: formData.payment_mode !== 'CASH' ? formData.reference_number : undefined,
      });

      toast.success(t('common.success') || 'Payment Collected Successfully!');
      
      // Store receipt and display success modal
      setReceipt(response);
      setIsReceiptOpen(true);

      // Reset form variables
      setFormData(prev => ({
        ...prev,
        amount_paid: '',
        reference_number: '',
        remarks: '',
      }));

      // Trigger automatic re-fetching of all states
      await refreshSummaryData();

    } catch (error: any) {
      console.error("Payment submission failed", error);
      const msg = error.message || t('common.error') || 'Payment failed';
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // PDF Download Trigger
  const handleDownloadPDF = async () => {
    if (!receipt) return;
    try {
      await exportElementToPDF({
        elementId: 'printable-receipt-card',
        filename: `Receipt-${receipt.payment_number || receipt.payment_id}.pdf`
      });
      toast.success('PDF Downloaded successfully!');
    } catch (e) {
      console.error('PDF export failed', e);
      toast.error('Failed to generate PDF');
    }
  };

  // Print Trigger
  const handlePrint = () => {
    if (!receipt) return;
    printElement('printable-receipt-card', `Receipt-${receipt.payment_number || receipt.payment_id}`);
  };

  // UI Render Components
  const renderSkeleton = () => (
    <div className="animate-pulse space-y-4 bg-card border border-border rounded-xl p-6 shadow-sm">
      <div className="flex items-center space-x-4">
        <div className="rounded-full bg-muted h-12 w-12"></div>
        <div className="flex-1 space-y-2 py-1">
          <div className="h-4 bg-muted rounded w-3/4"></div>
          <div className="h-3 bg-muted rounded w-1/2"></div>
        </div>
      </div>
      <div className="space-y-2 pt-4">
        <div className="h-4 bg-muted rounded w-full"></div>
        <div className="h-4 bg-muted rounded w-5/6"></div>
      </div>
    </div>
  );

  const collectedByName = currentUser?.full_name || 'System Admin';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Title */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{t('payments.title')}</h1>
          <p className="text-sm text-muted-foreground">{t('payments.searchSubtitle')}</p>
        </div>
        <button
          onClick={() => navigate('/payments/history', { 
            state: { 
              from: '/payments', 
              customerId: selectedCustomer?.customer_id, 
              loanId: selectedLoan?.loan_id 
            } 
          })}
          className="flex items-center px-4 py-2 border border-input bg-background hover:bg-muted text-foreground rounded-md text-sm font-medium transition-colors"
        >
          <Clock className="w-4 h-4 mr-2" />
          {t('payments.history.title', 'Payment History')}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (Search, Summary, Loan Cards) */}
        <div className="md:col-span-1 lg:col-span-5 space-y-6">
          {/* Customer Search Card */}
          <div className="bg-card border border-border shadow-sm rounded-xl p-5 space-y-4">
            <h2 className="text-base font-bold text-foreground flex items-center gap-2">
              <Search className="w-4 h-4 text-primary" />
              {t('payments.searchCustomer')}
            </h2>
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('payments.searchPlaceholder')}
                className="w-full pl-9 pr-4 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background text-sm"
              />
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
            </div>

            {/* Debounced list search result */}
            {isCustomersLoading ? (
              <div className="flex justify-center py-4">
                <Loader2 className="w-5 h-5 animate-spin text-primary" />
              </div>
            ) : searchQuery.trim() && filteredCustomersList.length === 0 ? (
              <p className="text-xs text-center text-muted-foreground">{t('customers.noCustomers')}</p>
            ) : searchQuery.trim() ? (
              <div className="border border-border rounded-md divide-y divide-border max-h-48 overflow-y-auto bg-background">
                {filteredCustomersList.map((c) => (
                  <button
                    key={c.customer_id}
                    onClick={() => {
                      setSelectedCustomer(c);
                      setSearchQuery('');
                    }}
                    className={`w-full text-left px-3 py-2 text-xs transition-colors hover:bg-muted/50 flex justify-between items-center ${
                      selectedCustomer?.customer_id === c.customer_id ? 'bg-muted font-semibold' : ''
                    }`}
                  >
                    <span className="truncate pr-2">
                      {c.first_name} {c.last_name}
                    </span>
                    <span className="text-muted-foreground font-mono text-[10px]">{c.customer_code}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {/* Customer Summary Card */}
          {isCustomersLoading ? (
            renderSkeleton()
          ) : !selectedCustomer ? (
            <div className="flex flex-col items-center justify-center py-12 px-4 bg-card rounded-xl border border-border border-dashed text-center">
              <div className="w-12 h-12 bg-muted rounded-full flex items-center justify-center mb-3 text-muted-foreground">
                <User className="w-6 h-6 opacity-40" />
              </div>
              <p className="text-muted-foreground text-sm font-medium">{t('payments.noCustomerSelected')}</p>
            </div>
          ) : (
            <div className="bg-card border border-border shadow-sm rounded-xl p-5 space-y-4 relative overflow-hidden">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-primary/10 text-primary rounded-full flex items-center justify-center font-bold text-sm shrink-0">
                  {selectedCustomer.first_name[0]}{selectedCustomer.last_name[0]}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold text-foreground text-sm truncate" title={`${selectedCustomer.first_name} ${selectedCustomer.last_name}`}>
                    <TruncatedText text={`${selectedCustomer.first_name} ${selectedCustomer.last_name}`} />
                  </h3>
                  <p className="text-xs text-muted-foreground font-mono">{selectedCustomer.customer_code}</p>
                </div>
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium whitespace-nowrap ${
                  (selectedCustomer.active_loan_count || 0) > 0 
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400' 
                    : 'bg-muted text-muted-foreground'
                }`}>
                  {(selectedCustomer.active_loan_count || 0) > 0 ? t('customers.active') : t('customers.inactive')}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs border-t border-border pt-4 mt-4">
                <div className="flex flex-col">
                  <span className="text-muted-foreground">{t('payments.totalLoans')}</span>
                  <span className="font-semibold text-foreground">{selectedCustomer.loan_count !== undefined ? selectedCustomer.loan_count : (selectedCustomer.total_loans || 0)}</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-muted-foreground">{t('payments.activeLoans')}</span>
                  <span className="font-semibold text-foreground">{selectedCustomer.active_loan_count !== undefined ? selectedCustomer.active_loan_count : (selectedCustomer.active_loans || 0)}</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-muted-foreground">{t('payments.closedLoans')}</span>
                  <span className="font-semibold text-foreground">
                    {Math.max(0, (selectedCustomer.loan_count || 0) - (selectedCustomer.active_loan_count || 0))}
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="text-muted-foreground">{t('loans.outstanding')}</span>
                  <span className="font-semibold text-foreground">{formatCurrency(selectedCustomer.total_outstanding)}</span>
                </div>
                <div className="flex flex-col col-span-2">
                  <span className="text-muted-foreground">{t('payments.interestTillToday')}</span>
                  <span className="font-semibold text-purple-600">{formatCurrency(selectedCustomer.interest_till_today)}</span>
                </div>
                <div className="flex flex-col col-span-2 border-t border-border pt-3">
                  <span className="text-muted-foreground mb-0.5">{t('customers.address')}</span>
                  <span className="text-foreground max-w-full">
                    <TruncatedText text={selectedCustomer.address || '—'} />
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Loan List Selection Cards */}
          {selectedCustomer && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-foreground px-1">{t('payments.step2')}</h3>
              {isLoansLoading ? (
                renderSkeleton()
              ) : loans.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 px-4 bg-card rounded-xl border border-border border-dashed text-center">
                  <div className="w-10 h-10 bg-muted rounded-full flex items-center justify-center mb-2 text-muted-foreground">
                    <Wallet className="w-5 h-5 opacity-40" />
                  </div>
                  <p className="text-muted-foreground text-xs font-medium">{t('payments.noActiveLoans')}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {loans.map((l) => (
                    <button
                      key={l.loan_id}
                      type="button"
                      onClick={() => {
                        setSelectedLoan(l);
                        setFormData(prev => ({
                          ...prev,
                          amount_paid: Number(l.outstanding).toFixed(2),
                        }));
                      }}
                      className={`w-full text-left px-4 py-3 rounded-xl border transition-colors relative overflow-hidden bg-card shadow-sm block hover:bg-muted/30 ${
                        selectedLoan?.loan_id === l.loan_id
                          ? 'border-primary bg-primary/5 hover:bg-primary/5'
                          : 'border-border'
                      }`}
                    >
                      <div className="flex justify-between items-center mb-2">
                        <span className="font-mono text-xs font-bold text-foreground">
                          <TruncatedText text={l.loan_number} />
                        </span>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium uppercase tracking-wider ${
                          l.status === 'OVERDUE' 
                            ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/20 dark:text-rose-400' 
                            : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400'
                        }`}>
                          {t(`loans.statuses.${l.status}`)}
                        </span>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-x-2 gap-y-1.5 text-[11px] text-muted-foreground">
                        <div className="flex justify-between">
                          <span>{t('loans.principalAmount')}</span>
                          <span className="font-semibold text-foreground">{formatCurrency(l.principal_amount)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>{t('loans.currentPrincipal')}</span>
                          <span className="font-semibold text-foreground">{formatCurrency(l.current_principal_amount)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>{t('loans.interestTillToday')}</span>
                          <span className="font-semibold text-purple-600">{formatCurrency(l.interest_till_today)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>{t('payments.totalDue')}</span>
                          <span className="font-semibold text-indigo-600">{formatCurrency(l.outstanding)}</span>
                        </div>
                        <div className="col-span-2 pt-2 mt-1 border-t border-border flex justify-between items-center text-[10px]">
                          <span>{t('loans.loanDate')}: {formatDate(l.loan_date)}</span>
                          {selectedLoan?.loan_id === l.loan_id && (
                            <span className="text-primary font-bold flex items-center gap-1">
                              Selected <CheckCircle2 className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column (Form, Calculations, History) */}
        <div className="md:col-span-1 lg:col-span-7 space-y-6">
          {/* Payment Form */}
          <div className="bg-card border border-border shadow-sm rounded-xl p-6">
            <h2 className="text-base font-bold text-foreground border-b border-border pb-3 mb-4">
              {t('payments.step4')}
            </h2>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Date */}
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1">
                    {t('payments.labels.paymentDate')} <span className="text-destructive">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    disabled={!selectedLoan}
                    max={getMaxAllowedDate(getSelectedFYDates().endDate)}
                    value={formData.payment_date}
                    onChange={(e) => setFormData(prev => ({ ...prev, payment_date: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background disabled:opacity-50"
                  />
                </div>

                {/* Mode */}
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1">
                    {t('payments.paymentMode')} <span className="text-destructive">*</span>
                  </label>
                  <select
                    required
                    disabled={!selectedLoan}
                    value={formData.payment_mode}
                    onChange={(e) => setFormData(prev => ({ ...prev, payment_mode: e.target.value, reference_number: '' }))}
                    className="w-full px-3 py-2 text-sm border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background disabled:opacity-50"
                  >
                    <option value="CASH">{t('payments.modes.CASH')}</option>
                    <option value="UPI">{t('payments.modes.UPI')}</option>
                    <option value="BANK_TRANSFER">{t('payments.modes.BANK_TRANSFER')}</option>
                    <option value="CHEQUE">{t('payments.modes.CHEQUE')}</option>
                  </select>
                </div>

                {/* Amount */}
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1">
                    {t('payments.paymentAmount')} <span className="text-destructive">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2 text-muted-foreground text-sm font-semibold">₹</span>
                    <input
                      type="number"
                      step="0.01"
                      required
                      disabled={!selectedLoan}
                      value={formData.amount_paid}
                      onChange={(e) => setFormData(prev => ({ ...prev, amount_paid: e.target.value }))}
                      placeholder="0.00"
                      className="w-full pl-7 pr-3 py-2 text-sm border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background disabled:opacity-50 font-bold"
                    />
                  </div>
                </div>

                {/* Reference */}
                {formData.payment_mode !== 'CASH' && (
                  <div>
                    <label className="block text-xs font-semibold text-foreground mb-1">
                      {t('payments.referenceNumber')} <span className="text-destructive">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      disabled={!selectedLoan}
                      value={formData.reference_number}
                      onChange={(e) => setFormData(prev => ({ ...prev, reference_number: e.target.value }))}
                      placeholder={t('payments.referencePlaceholder')}
                      className="w-full px-3 py-2 text-sm border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background disabled:opacity-50"
                    />
                  </div>
                )}

                {/* Remarks */}
                <div className={formData.payment_mode === 'CASH' ? 'md:col-span-2' : ''}>
                  <label className="block text-xs font-semibold text-foreground mb-1">
                    {t('payments.remarks')}
                  </label>
                  <input
                    type="text"
                    disabled={!selectedLoan}
                    value={formData.remarks}
                    onChange={(e) => setFormData(prev => ({ ...prev, remarks: e.target.value }))}
                    placeholder={t('payments.placeholders.remarks')}
                    className="w-full px-3 py-2 text-sm border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background disabled:opacity-50"
                  />
                </div>

                {/* Collected By */}
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-foreground mb-1">
                    {t('payments.collectedBy')}
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={collectedByName}
                    className="w-full px-3 py-2 text-sm border border-input rounded-md bg-muted text-muted-foreground cursor-not-allowed font-medium"
                  />
                </div>
              </div>

              {/* Live Calculation Panel */}
              {calculations && (
                <div className="bg-muted/30 border border-border rounded-xl p-5 space-y-4 mt-6">
                  <h3 className="text-sm font-bold text-foreground">
                    {t('payments.liveCalculation')}
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="border border-border/80 rounded-lg p-3 bg-card shadow-sm flex flex-col">
                      <span className="text-muted-foreground text-[11px] mb-1">{t('payments.principalBefore')}</span>
                      <span className="font-semibold text-foreground text-sm">{formatCurrency(calculations.principalBefore)}</span>
                    </div>
                    <div className="border border-border/80 rounded-lg p-3 bg-card shadow-sm flex flex-col">
                      <span className="text-muted-foreground text-[11px] mb-1">{t('payments.interestBefore')}</span>
                      <span className="font-semibold text-foreground text-sm">{formatCurrency(calculations.interestBefore)}</span>
                    </div>
                    <div className="border border-border/80 rounded-lg p-3 bg-card shadow-sm flex flex-col col-span-1 sm:col-span-2">
                      <span className="text-muted-foreground text-[11px] mb-1">{t('payments.outstandingBefore')}</span>
                      <span className="font-bold text-foreground text-sm">{formatCurrency(calculations.outstandingBefore)}</span>
                    </div>

                    <div className="border border-primary/20 bg-primary/5 rounded-lg p-3 shadow-sm flex flex-col col-span-1 sm:col-span-2">
                      <span className="text-primary text-[11px] font-medium mb-1">{t('payments.paymentAmount')}</span>
                      <span className="font-bold text-primary text-base">{formatCurrency(formData.amount_paid)}</span>
                    </div>

                    <div className="border border-border/80 rounded-lg p-3 bg-card shadow-sm flex flex-col">
                      <span className="text-emerald-600/80 dark:text-emerald-500/80 text-[11px] mb-1 font-medium">{t('payments.principalReduced')}</span>
                      <span className="font-bold text-emerald-700 dark:text-emerald-400 text-sm">{formatCurrency(calculations.principalReduced)}</span>
                    </div>
                    <div className="border border-border/80 rounded-lg p-3 bg-card shadow-sm flex flex-col">
                      <span className="text-purple-600/80 dark:text-purple-500/80 text-[11px] mb-1 font-medium">{t('payments.interestCollected')}</span>
                      <span className="font-bold text-purple-700 dark:text-purple-400 text-sm">{formatCurrency(calculations.interestCollected)}</span>
                    </div>

                    <div className="border border-border/80 rounded-lg p-3 bg-card shadow-sm flex flex-col">
                      <span className="text-muted-foreground text-[11px] mb-1">{t('payments.principalAfter')}</span>
                      <span className="font-semibold text-foreground text-sm">{formatCurrency(calculations.principalAfter)}</span>
                    </div>
                    <div className="border border-border/80 rounded-lg p-3 bg-card shadow-sm flex flex-col">
                      <span className="text-muted-foreground text-[11px] mb-1">{t('payments.interestRemaining')}</span>
                      <span className="font-semibold text-foreground text-sm">{formatCurrency(calculations.interestRemaining)}</span>
                    </div>
                    <div className="border border-border/80 rounded-lg p-3 bg-card shadow-sm flex flex-col">
                      <span className="text-muted-foreground text-[11px] mb-1">{t('payments.outstandingAfter')}</span>
                      <span className="font-bold text-foreground text-sm">{formatCurrency(calculations.outstandingAfter)}</span>
                    </div>
                    <div className="border border-border/80 rounded-lg p-3 bg-card shadow-sm flex flex-col justify-between">
                      <span className="text-muted-foreground text-[11px] mb-1">{t('payments.loanStatusAfter')}</span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium uppercase tracking-wider self-start ${
                        calculations.statusAfter === 'CLOSED' 
                          ? 'bg-muted text-muted-foreground' 
                          : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400'
                      }`}>
                        {t(`loans.statuses.${calculations.statusAfter}`)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Submit Buttons */}
              <div className="pt-5 mt-2 border-t border-border">
                <button
                  type="submit"
                  disabled={!isFormValid || isSubmitting}
                  className="w-full flex items-center justify-center px-5 py-2.5 bg-primary text-primary-foreground font-semibold rounded-md shadow-sm hover:bg-primary/95 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      {t('payments.collecting')}
                    </>
                  ) : (
                    <>
                      <Banknote className="w-4 h-4 mr-2" />
                      {t('payments.collectPayment')}
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* Success Receipt Modal */}
      {isReceiptOpen && receipt && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-card border border-border shadow-xl rounded-xl max-w-lg w-full overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex justify-between items-center px-6 py-4 bg-muted border-b border-border">
              <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                {t('payments.receipt.title')}
              </h2>
              <button 
                type="button"
                onClick={() => setIsReceiptOpen(false)}
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Printable Area */}
            <div id="printable-receipt-card" className="p-6 space-y-6 bg-white dark:bg-card">
              {/* Logo / Header */}
              <div className="text-center space-y-1">
                <h1 className="text-xl font-bold text-foreground">{t('app.name')}</h1>
                <p className="text-xs text-muted-foreground font-mono">
                  {t('payments.receipt.receiptNo')}: {receipt.payment_number || receipt.payment_id}
                </p>
              </div>

              {/* Receipt Details Grid */}
              <div className="grid grid-cols-2 gap-4 text-xs border-t border-b border-border/80 py-4">
                <div className="space-y-1.5">
                  <p className="text-muted-foreground">{t('payments.receipt.customerName')}</p>
                  <p className="font-semibold text-foreground text-sm">
                    {selectedCustomer ? `${selectedCustomer.first_name} ${selectedCustomer.last_name}` : '—'}
                  </p>
                </div>
                <div className="space-y-1.5 text-right">
                  <p className="text-muted-foreground">{t('payments.receipt.customerCode')}</p>
                  <p className="font-mono font-semibold text-foreground text-sm">{selectedCustomer?.customer_code || '—'}</p>
                </div>

                <div className="space-y-1.5">
                  <p className="text-muted-foreground">{t('payments.receipt.loanNo')}</p>
                  <p className="font-semibold text-foreground text-sm">{selectedLoan?.loan_number || '—'}</p>
                </div>
                <div className="space-y-1.5 text-right">
                  <p className="text-muted-foreground">{t('payments.receipt.date')}</p>
                  <p className="font-semibold text-foreground text-sm">{formatDate(receipt.payment_date)}</p>
                </div>

                <div className="space-y-1.5">
                  <p className="text-muted-foreground">{t('payments.receipt.mode')}</p>
                  <p className="font-semibold text-foreground uppercase tracking-wider">
                    {t(`payments.modes.${receipt.payment_mode}`)}
                  </p>
                </div>
                <div className="space-y-1.5 text-right">
                  <p className="text-muted-foreground">{t('payments.receipt.reference')}</p>
                  <p className="font-semibold text-foreground">{receipt.reference_number || '—'}</p>
                </div>
              </div>

              {/* Calculations / Summary component */}
              <div className="space-y-2 text-xs">
                <div className="flex justify-between font-semibold border-b border-border pb-1 text-muted-foreground">
                  <span>Description</span>
                  <span className="text-right">Amount</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-muted-foreground">{t('payments.receipt.interest')}</span>
                  <span className="font-semibold text-purple-600">{formatCurrency(receipt.interest_component)}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-border/40">
                  <span className="text-muted-foreground">{t('payments.receipt.principal')}</span>
                  <span className="font-semibold text-emerald-600">{formatCurrency(receipt.principal_component)}</span>
                </div>
                <div className="flex justify-between py-2 text-sm font-bold bg-muted/30 px-2 rounded">
                  <span className="text-foreground">{t('payments.receipt.amount')}</span>
                  <span className="text-primary">{formatCurrency(receipt.amount_paid)}</span>
                </div>

                {/* Remaining summary details */}
                <div className="grid grid-cols-2 gap-2 text-[10px] text-muted-foreground pt-3">
                  <div>
                    <span>{t('payments.remainingPrincipal')}: </span>
                    <span className="font-semibold text-foreground">{formatCurrency(receipt.principal_after)}</span>
                  </div>
                  <div className="text-right">
                    <span>{t('payments.remainingInterest')}: </span>
                    <span className="font-semibold text-foreground">
                      {formatCurrency(Math.max(0, (receipt.outstanding_before - receipt.principal_before) - receipt.interest_component))}
                    </span>
                  </div>
                  <div className="col-span-2 text-right pt-1 font-semibold text-foreground">
                    <span>{t('payments.receipt.outstanding')}: {formatCurrency(receipt.outstanding_after)}</span>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="border-t border-border/80 pt-4 flex justify-between items-center text-[10px] text-muted-foreground">
                <span>{t('payments.receipt.collectedBy')}: {receipt.received_by_name || collectedByName}</span>
                <span className="italic">Thank you!</span>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="bg-muted px-6 py-4 flex flex-col sm:flex-row justify-end gap-2 border-t border-border">
              <button
                type="button"
                onClick={handlePrint}
                className="flex items-center justify-center px-4 py-2 border border-input bg-background hover:bg-muted text-foreground rounded-md text-xs font-semibold shadow-sm transition-colors"
              >
                <Printer className="w-4 h-4 mr-2 text-muted-foreground" />
                {t('payments.receipt.print')}
              </button>
              <button
                type="button"
                onClick={handleDownloadPDF}
                className="flex items-center justify-center px-4 py-2 border border-input bg-background hover:bg-muted text-foreground rounded-md text-xs font-semibold shadow-sm transition-colors"
              >
                <Download className="w-4 h-4 mr-2 text-muted-foreground" />
                {t('payments.receipt.download')}
              </button>
              <button
                type="button"
                onClick={() => setIsReceiptOpen(false)}
                className="flex items-center justify-center px-4 py-2 bg-primary text-primary-foreground hover:bg-primary/95 rounded-md text-xs font-semibold shadow-sm transition-colors"
              >
                {t('payments.receipt.close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
