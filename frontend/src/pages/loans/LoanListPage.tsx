import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getLoans, createLoan } from '@/services/loan.service';
import { getCustomers } from '@/services/customer.service';
import { getSettings } from '@/services/setting.service';
import type { LoanResponse, CreateLoanRequest } from '@/contracts/loan.contract';
import type { CustomerResponse } from '@/contracts/customer.contract';
import { assertAllowedDate, getMaxAllowedDate } from '@/utils/dateValidation';
import { Search, Plus, Eye, ShieldAlert } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { formatCurrency, formatDate, getSelectedFYDates, getCustomerFullName } from '@/utils/format';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { TruncatedText } from '@/components/ui/TruncatedText';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { toast } from 'sonner';

export function LoanListPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  
  const [loans, setLoans] = useState<LoanResponse[]>([]);
  const [customers, setCustomers] = useState<CustomerResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  
  const [defaultInterestRate, setDefaultInterestRate] = useState('15');
  const [isAddModalOpen, setIsAddModalOpen] = useState(searchParams.get('add') === 'true');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    customer_id: '',
    principal_amount: '',
    annual_interest_rate: '',
    duration_months: '',
    loan_date: new Date().toISOString().split('T')[0],
    tentative_return_date: '',
    remarks: ''
  });
  
  // Financial Year Filter State
  const [selectedFYDates, setSelectedFYDates] = useState(getSelectedFYDates);

  // Synchronize with global FY selector
  useEffect(() => {
    const handleFYChange = () => {
      setSelectedFYDates(getSelectedFYDates());
    };
    window.addEventListener('financial-year-changed', handleFYChange);
    return () => {
      window.removeEventListener('financial-year-changed', handleFYChange);
    };
  }, []);

  const fetchLoans = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const { startDate, endDate } = selectedFYDates;
      const response = await getLoans(0, 1000, startDate, endDate);
      setLoans(response.loans);
    } catch (err: any) {
      console.error("Failed to fetch loans", err);
      setError(err.message || "Failed to load loans");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLoans();
  }, [selectedFYDates]);

  useEffect(() => {
    getCustomers(1, 1000).then(res => setCustomers(res.customers)).catch(console.error);
  }, []);

  useEffect(() => {
    getSettings().then(data => {
      if (data && data.DEFAULT_INTEREST_RATE) {
        const rate = parseFloat(data.DEFAULT_INTEREST_RATE);
        if (!isNaN(rate) && rate >= 0) {
          setDefaultInterestRate(data.DEFAULT_INTEREST_RATE);
        }
      }
    }).catch(err => console.error("Failed to load settings default interest rate", err));
  }, []);

  useEffect(() => {
    if (isAddModalOpen && !formData.annual_interest_rate) {
      setFormData(prev => ({ ...prev, annual_interest_rate: defaultInterestRate }));
    }
  }, [isAddModalOpen, defaultInterestRate]);

  const filteredLoans = loans.filter(loan => {
    if (!searchTerm.trim()) return true;
    const s = searchTerm.toLowerCase().trim();
    const fullName = getCustomerFullName(loan).toLowerCase();
    return (
      loan.loan_number.toLowerCase().includes(s) ||
      (loan.customer_code || '').toLowerCase().includes(s) ||
      (loan.first_name || '').toLowerCase().includes(s) ||
      (loan.last_name  || '').toLowerCase().includes(s) ||
      fullName.includes(s) ||
      (loan.remarks || '').toLowerCase().includes(s)
    );
  });

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.customer_id) {
      toast.error(t('messages.customerIsRequired'));
      return;
    }
    const { endDate } = getSelectedFYDates();
    if (!assertAllowedDate(formData.loan_date, t, false, endDate)) return;
    if (!assertAllowedDate(formData.tentative_return_date, t, true, endDate)) return;

    if (parseFloat(formData.principal_amount) <= 0) {
      toast.error(t('messages.principalMustBeGreaterThan0'));
      return;
    }
    if (parseFloat(formData.annual_interest_rate) <= 0) {
      toast.error(t('messages.interestRateMustBeGreaterThan0'));
      return;
    }
    if (parseInt(formData.duration_months) <= 0) {
      toast.error(t('messages.durationMustBeGreaterThan0'));
      return;
    }
    if (!formData.loan_date) {
      toast.error(t('messages.loanDateIsRequired'));
      return;
    }
    if (!formData.tentative_return_date) {
      toast.error(t('messages.returnDateIsRequired'));
      return;
    }

    try {
      setIsSubmitting(true);
      const payload: CreateLoanRequest = {
        customer_id: parseInt(formData.customer_id),
        principal_amount: parseFloat(formData.principal_amount),
        annual_interest_rate: parseFloat(formData.annual_interest_rate),
        duration_months: parseInt(formData.duration_months),
        loan_date: new Date(formData.loan_date).toISOString(),
        tentative_return_date: new Date(formData.tentative_return_date).toISOString(),
        remarks: formData.remarks || undefined
      };
      await createLoan(payload);
      toast.success(t('messages.loanCreatedSuccessfully'));
      setIsAddModalOpen(false);
      setFormData({
        customer_id: '',
        principal_amount: '',
        annual_interest_rate: defaultInterestRate,
        duration_months: '',
        loan_date: new Date().toISOString().split('T')[0],
        tentative_return_date: '',
        remarks: ''
      });
      
      // Remove ?add=true from URL
      searchParams.delete('add');
      setSearchParams(searchParams);
      
      fetchLoans();
    } catch (err: any) {
      toast.error(err.message || 'Failed to create loan');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-2xl font-bold text-foreground">{t('loans.title')}</h1>
        <button 
          onClick={() => setIsAddModalOpen(true)}
          className="flex items-center px-4 py-2 bg-primary text-primary-foreground rounded-md shadow-sm hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-5 h-5 mr-2" />
          {t('loans.addLoan')}
        </button>
      </div>

      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
        {/* Filters Area */}
        <div className="p-4 border-b border-border bg-muted/20 flex flex-wrap gap-4 items-center">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-5 w-5 text-muted-foreground" />
            </div>
            <input
              type="text"
              placeholder={t('loans.search')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="block w-full pl-10 pr-3 py-2 border border-input rounded-md leading-5 bg-background focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary sm:text-sm"
            />
          </div>
        </div>

        <div className="overflow-x-auto w-full">
          <table className="w-full text-left text-sm whitespace-nowrap table-fixed" style={{ minWidth: '1120px' }}>
            <colgroup>
              <col style={{ width: '128px' }} />
              <col style={{ width: '192px' }} />
              <col style={{ width: '140px' }} />
              <col style={{ width: '128px' }} />
              <col style={{ width: '150px' }} />
              <col style={{ width: '150px' }} />
              <col style={{ width: '128px' }} />
              <col style={{ width: '96px' }} />
            </colgroup>
            <thead className="bg-muted text-muted-foreground uppercase text-xs font-semibold">
              <tr>
                <th className="px-6 py-3">{t('loans.loanNumber')}</th>
                <th className="px-6 py-3">{t('loans.customer')}</th>
                <th className="px-6 py-3 text-right">{t("loans.principalAmount")}</th>
                <th className="px-6 py-3 text-right">{t('loans.interestRate')}</th>
                <th className="px-6 py-3 text-right">{t("loans.interestTillToday")}</th>
                <th className="px-6 py-3 text-right">{t('loans.outstanding')}</th>
                <th className="px-6 py-3 text-center">{t('loans.status')}</th>
                <th className="px-6 py-3 text-right">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-8 text-center text-muted-foreground">
                    <div className="flex justify-center items-center gap-2">
                       <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
                       {t('common.loading')}
                    </div>
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={8} className="px-6 py-8 text-center">
                    <div className="flex flex-col items-center text-rose-500">
                      <ShieldAlert className="w-8 h-8 mb-2 opacity-80" />
                      <p>{error}</p>
                      <button onClick={fetchLoans} className="mt-2 text-sm text-primary hover:underline">Retry</button>
                    </div>
                  </td>
                </tr>
              ) : filteredLoans.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-muted-foreground">
                    {t('loans.noLoans')}
                  </td>
                </tr>
              ) : (
                filteredLoans.map((loan) => (
                  <tr key={loan.loan_id} className="hover:bg-muted/50 transition-colors">
                    <td className="px-6 py-4 font-medium text-primary">{loan.loan_number}</td>
                    {/* Customer: max-w-0 forces truncation to stay within fixed column width */}
                    <td className="px-6 py-4 max-w-0 overflow-hidden text-foreground">
                      <TruncatedText text={getCustomerFullName(loan)} />
                    </td>
                    <td className="px-6 py-4 text-right text-foreground">{formatCurrency(loan.principal_amount)}</td>
                    <td className="px-6 py-4 text-right text-foreground">{loan.annual_interest_rate}%</td>
                    <td className="px-6 py-4 text-right text-rose-600">{formatCurrency(loan.interest_till_today)}</td>
                    <td className="px-6 py-4 text-right font-medium text-amber-600">
                      {formatCurrency(loan.outstanding)}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <StatusBadge status={loan.status} />
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Link 
                        to={`/loans/${loan.loan_id}`}
                        className="inline-flex p-1.5 text-primary hover:bg-primary/10 rounded-md transition-colors"
                      >
                        <Eye className="w-4 h-4" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Loan Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in zoom-in duration-200">
          <div className="bg-card w-full max-w-lg rounded-xl shadow-lg border border-border overflow-hidden">
            <div className="p-6 border-b border-border flex justify-between items-center">
              <h2 className="text-xl font-bold">{t('loans.addLoan')}</h2>
              <button onClick={() => setIsAddModalOpen(false)} className="text-muted-foreground hover:text-foreground">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              </button>
            </div>
            <form onSubmit={handleAddSubmit} className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              <div className="space-y-2">
                <label className="text-sm font-medium">{t('loans.customer')} <span className="text-rose-500">*</span></label>
                <SearchableSelect
                  options={customers.map(c => ({
                    value: c.customer_id.toString(),
                    label: `${c.customer_code} - ${getCustomerFullName(c)}`
                  }))}
                  value={formData.customer_id}
                  onChange={val => setFormData({...formData, customer_id: val})}
                  placeholder={customers.length === 0 ? "Loading customers..." : "Select Customer"}
                  searchPlaceholder="Search customer..."
                />
                {customers.length === 0 && <p className="text-xs text-muted-foreground">No customers found. Create a customer first.</p>}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">{t('loans.principalAmount')} <span className="text-rose-500">*</span></label>
                  <input required type="number" min="1" step="0.01" className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-1 focus:ring-primary" value={formData.principal_amount} onChange={e => setFormData({...formData, principal_amount: e.target.value})} />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">{t('loans.interestRate')} <span className="text-rose-500">*</span></label>
                  <input required type="number" min="0" max="100" step="0.01" className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-1 focus:ring-primary" value={formData.annual_interest_rate} onChange={e => setFormData({...formData, annual_interest_rate: e.target.value})} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Duration (Months) <span className="text-rose-500">*</span></label>
                  <input required type="number" min="1" className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-1 focus:ring-primary" value={formData.duration_months} onChange={e => {
                    const months = e.target.value;
                    setFormData(prev => {
                      const newDate = new Date(prev.loan_date);
                      newDate.setMonth(newDate.getMonth() + parseInt(months || '0'));
                      return { ...prev, duration_months: months, tentative_return_date: newDate.toISOString().split('T')[0] };
                    });
                  }} />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">{t('loans.loanDate')} <span className="text-rose-500">*</span></label>
                  <input required type="date" max={getMaxAllowedDate(getSelectedFYDates().endDate)} className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-1 focus:ring-primary" value={formData.loan_date} onChange={e => setFormData({...formData, loan_date: e.target.value})} />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">{t('loans.returnDate')} <span className="text-rose-500">*</span></label>
                <input required type="date" className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-1 focus:ring-primary" value={formData.tentative_return_date} onChange={e => setFormData({...formData, tentative_return_date: e.target.value})} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Remarks <span className="text-muted-foreground font-normal">(Optional)</span></label>
                <textarea className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-1 focus:ring-primary min-h-[60px]" value={formData.remarks} onChange={e => setFormData({...formData, remarks: e.target.value})} />
              </div>
              <div className="pt-4 flex justify-end gap-3 border-t border-border mt-6">
                <button type="button" onClick={() => setIsAddModalOpen(false)} className="px-4 py-2 border border-input rounded-md hover:bg-muted transition-colors">
                  {t('common.cancel')}
                </button>
                <button type="submit" disabled={isSubmitting} className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors disabled:opacity-50">
                  {isSubmitting ? 'Saving...' : t('common.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
