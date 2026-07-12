import { useEffect, useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { getCapital, getCapitalTransactions, addCapital, removeCapital } from '@/services/capital.service';
import { getTodayString } from '@/utils/date_utils';
import type { CapitalResponse, CapitalTransactionResponse } from '@/contracts/capital.contract';
import { formatCurrency, formatDateTime, getSelectedFYDates } from '@/utils/format';
import { assertAllowedDate, getMaxAllowedDate } from '@/utils/dateValidation';
import { toast } from 'sonner';
import { StatCard } from '@/components/ui/StatCard';
import { 
  PiggyBank, 
  Wallet, 
  TrendingUp,
  PlusCircle,
  MinusCircle,
  ArrowDownToLine,
  FileText,
  Search,
  X,
  Printer,
  Download
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/EmptyState';
import { TruncatedText } from '@/components/ui/TruncatedText';
import { CAPITAL_VALIDATION } from '@/utils/validation';

export function CapitalManagementPage() {
  const { t, i18n } = useTranslation();
  const [capital, setCapital] = useState<CapitalResponse | null>(null);
  const [transactions, setTransactions] = useState<CapitalTransactionResponse[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // Form states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isRemoveModalOpen, setIsRemoveModalOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().substring(0, 10));
  const [remarks, setRemarks] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Drawer state
  const [selectedTx, setSelectedTx] = useState<CapitalTransactionResponse | null>(null);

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

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const capData = await getCapital();
      setCapital(capData);
      
      const { startDate, endDate } = selectedFYDates;
      // Fetch latest 100 transactions within range to allow frontend search (backend max is 100)
      const transData = await getCapitalTransactions(1, 100, startDate, endDate);
      const sortedTransactions = [...transData.transactions].sort((a, b) => {
        const timeA = new Date(a.created_at).getTime();
        const timeB = new Date(b.created_at).getTime();
        if (timeA !== timeB) return timeB - timeA;
        return b.transaction_id - a.transaction_id;
      });
      setTransactions(sortedTransactions);
    } catch (error) {
      console.error("Failed to fetch capital data", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedFYDates]);

  // Debounced Search implementation
  const [debouncedSearch, setDebouncedSearch] = useState('');
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchTerm.toLowerCase().replace(/\s+/g, ''));
    }, 300);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  const filteredTransactions = useMemo(() => {
    if (!debouncedSearch) return transactions;
    
    return transactions.filter(tx => {
      const translationKey = `enums.transactionType.${tx.transaction_type}`;
      const translatedType = (i18n.exists(translationKey) ? t(translationKey) : tx.transaction_type).toLowerCase().replace(/\s+/g, '');
      const txId = tx.transaction_id?.toString() || '';
      const createdBy = (tx.created_by_name || 'System').toLowerCase().replace(/\s+/g, '');
      const reference = (tx.reference_id?.toString() || '') + (tx.reference_type || '').toLowerCase().replace(/\s+/g, '');
      
      return (
        txId.includes(debouncedSearch) ||
        createdBy.includes(debouncedSearch) ||
        translatedType.includes(debouncedSearch) ||
        reference.includes(debouncedSearch) ||
        (tx.amount != null && tx.amount.toString().includes(debouncedSearch))
      );
    });
  }, [transactions, debouncedSearch, t, i18n]);

  const handleAddCapital = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount) return;
    const { endDate } = selectedFYDates;
    if (!assertAllowedDate(date, t, false, endDate)) return;
    setIsSubmitting(true);
    try {
      const selectedDate = new Date(date);
      const now = new Date();
      selectedDate.setHours(now.getHours(), now.getMinutes(), now.getSeconds(), now.getMilliseconds());
      const ISOdate = selectedDate.toISOString();
      await addCapital({ amount: Number(amount), date: ISOdate, remarks });
      toast.success(t('common.success'));
      setIsAddModalOpen(false);
      fetchData();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('common.error'));
    } finally {
      setIsSubmitting(false);
      setAmount('');
      setRemarks('');
      setDate(new Date().toISOString().substring(0, 10));
    }
  };

  const handleRemoveCapital = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount) return;
    const { endDate } = selectedFYDates;
    if (!assertAllowedDate(date, t, false, endDate)) return;
    setIsSubmitting(true);
    try {
      const selectedDate = new Date(date);
      const now = new Date();
      selectedDate.setHours(now.getHours(), now.getMinutes(), now.getSeconds(), now.getMilliseconds());
      const ISOdate = selectedDate.toISOString();
      await removeCapital({ amount: Number(amount), date: ISOdate, remarks });
      toast.success(t('common.success'));
      setIsRemoveModalOpen(false);
      fetchData();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('common.error'));
    } finally {
      setIsSubmitting(false);
      setAmount('');
      setRemarks('');
      setDate(new Date().toISOString().substring(0, 10));
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-2xl font-bold text-foreground tracking-tight">{t('capital.title')}</h1>
        <div className="flex gap-3">
          <Button 
            onClick={() => {
              setDate(new Date().toISOString().substring(0, 10));
              setIsAddModalOpen(true);
            }}
            className="bg-emerald-600 hover:bg-emerald-700 shadow-sm"
          >
            <PlusCircle className="w-4 h-4 mr-2" />
            {t('capital.addCapital')}
          </Button>
          <Button 
            onClick={() => {
              setDate(new Date().toISOString().substring(0, 10));
              setIsRemoveModalOpen(true);
            }}
            variant="destructive"
            className="shadow-sm"
          >
            <MinusCircle className="w-4 h-4 mr-2" />
            {t('capital.removeCapital')}
          </Button>
        </div>
      </div>

      {/* KPI Cards - Layout preserved perfectly */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title={t('capital.totalCapital')}
          value={isLoading ? '...' : formatCurrency(capital?.total_capital)}
          icon={PiggyBank}
          iconColorClass="text-blue-600"
          iconBgClass="bg-blue-100"
        />
        <StatCard
          title={t('capital.availableCapital')}
          value={isLoading ? '...' : formatCurrency(capital?.available_capital)}
          icon={Wallet}
          iconColorClass="text-green-600"
          iconBgClass="bg-green-100"
        />
        <StatCard
          title={t('capital.capitalDeployed')}
          value={isLoading ? '...' : formatCurrency(capital?.capital_deployed)}
          icon={TrendingUp}
          iconColorClass="text-indigo-600"
          iconBgClass="bg-indigo-100"
        />
        <StatCard
          title={t('capital.collectionsReceived')}
          value={isLoading ? '...' : formatCurrency(capital?.collections_received || 0)}
          icon={ArrowDownToLine}
          iconColorClass="text-emerald-600"
          iconBgClass="bg-emerald-100"
        />
      </div>

      {/* Transaction History - Layout Preserved */}
      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden mt-8">
        <div className="p-4 border-b border-border bg-muted/20 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-bold text-foreground">{t('capital.transactionHistory')}</h2>
          </div>
          <div className="relative w-full sm:max-w-xs">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-4 w-4 text-muted-foreground" />
            </div>
            <input
              type="text"
              placeholder={t('common.search')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="block w-full pl-9 pr-3 py-2 border border-input rounded-md leading-5 bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary sm:text-sm shadow-sm transition-colors"
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm table-fixed" style={{ minWidth: '900px' }}>
            <thead className="bg-muted/50 text-muted-foreground uppercase text-xs font-semibold tracking-wider">
              <tr>
                <th className="px-6 py-3 w-40">{t('capital.date')}</th>
                <th className="px-6 py-3 w-44">{t('capital.type')}</th>
                <th className="px-6 py-3 w-32 text-right">{t('capital.amount')}</th>
                <th className="px-6 py-3 w-36 text-right">{t('capital.balanceBefore')}</th>
                <th className="px-6 py-3 w-36 text-right">{t('capital.balanceAfter')}</th>
                <th className="px-6 py-3 w-40">{t('capital.createdBy')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                // Skeleton Loaders
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="px-6 py-4"><div className="h-4 bg-muted rounded w-24"></div></td>
                    <td className="px-6 py-4"><div className="h-4 bg-muted rounded w-32"></div></td>
                    <td className="px-6 py-4"><div className="h-4 bg-muted rounded w-20 ml-auto"></div></td>
                    <td className="px-6 py-4"><div className="h-4 bg-muted rounded w-24 ml-auto"></div></td>
                    <td className="px-6 py-4"><div className="h-4 bg-muted rounded w-24 ml-auto"></div></td>
                    <td className="px-6 py-4"><div className="h-4 bg-muted rounded w-24"></div></td>
                  </tr>
                ))
              ) : filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-16">
                    <EmptyState 
                      icon={FileText} 
                      title={t('capital.noTransactions')} 
                      description={debouncedSearch ? "No capital transactions match your search." : "No capital transactions found for the selected period."}
                    />
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((tx) => {
                  // Centralized Mapping for Finance Standards
                  const isPositive = tx.transaction_type === 'CAPITAL_ADD' || tx.transaction_type === 'PAYMENT_COLLECTION' || tx.transaction_type === 'LOAN_REPAYMENT' || tx.transaction_type === 'CAPITAL_ADDED';
                  const isNegative = tx.transaction_type === 'CAPITAL_REMOVE' || tx.transaction_type === 'CAPITAL_WITHDRAW' || tx.transaction_type === 'LOAN_DISBURSEMENT' || tx.transaction_type === 'CAPITAL_WITHDRAWAL';
                  
                  const translationKey = `enums.transactionType.${tx.transaction_type}`;
                  const displayType = i18n.exists(translationKey) ? t(translationKey) : tx.transaction_type.replace(/_/g, ' ');

                  return (
                    <tr 
                      key={tx.transaction_id} 
                      onClick={() => setSelectedTx(tx)}
                      className="hover:bg-muted/50 transition-colors cursor-pointer group"
                    >
                      <td className="px-6 py-4 text-foreground whitespace-nowrap align-middle">
                        {formatDateTime(tx.created_at)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap align-middle">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                          isPositive 
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                          : isNegative 
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}>
                          {displayType}
                        </span>
                      </td>
                      <td className={`px-6 py-4 text-right font-medium whitespace-nowrap align-middle ${
                        isPositive ? 'text-emerald-600' : isNegative ? 'text-rose-600' : 'text-foreground'
                      }`}>
                        {formatCurrency(tx.amount)}
                      </td>
                      <td className="px-6 py-4 text-right text-muted-foreground whitespace-nowrap align-middle">
                        {formatCurrency(tx.balance_before)}
                      </td>
                      <td className="px-6 py-4 text-right text-muted-foreground font-medium whitespace-nowrap align-middle">
                        {formatCurrency(tx.balance_after)}
                      </td>
                      <td className="px-6 py-4 text-sm text-foreground align-middle">
                        <TruncatedText text={tx.created_by_name || 'System'} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Transaction Details Drawer */}
      {selectedTx && (
        <div 
          className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-sm animate-fade-in" 
          onClick={() => setSelectedTx(null)}
        >
          <div 
            className="w-full max-w-md bg-card h-full shadow-2xl flex flex-col animate-slide-in-right"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-6 border-b border-border bg-muted/10">
              <h2 className="text-lg font-bold text-foreground">Transaction Details</h2>
              <button 
                onClick={() => setSelectedTx(null)}
                className="p-2 hover:bg-muted rounded-full transition-colors"
              >
                <X className="w-5 h-5 text-muted-foreground" />
              </button>
            </div>
            
            <div className="p-6 flex-1 overflow-y-auto space-y-6">
              <div className="flex flex-col items-center justify-center p-6 bg-muted/20 rounded-xl border border-border">
                <span className="text-sm font-medium text-muted-foreground mb-1">
                  {i18n.exists(`enums.transactionType.${selectedTx.transaction_type}`) ? t(`enums.transactionType.${selectedTx.transaction_type}`) : selectedTx.transaction_type.replace(/_/g, ' ')}
                </span>
                <span className={`text-3xl font-bold ${
                  ['CAPITAL_ADD', 'PAYMENT_COLLECTION', 'LOAN_REPAYMENT', 'CAPITAL_ADDED'].includes(selectedTx.transaction_type)
                  ? 'text-emerald-600' 
                  : ['CAPITAL_REMOVE', 'CAPITAL_WITHDRAW', 'LOAN_DISBURSEMENT', 'CAPITAL_WITHDRAWAL'].includes(selectedTx.transaction_type)
                    ? 'text-rose-600'
                    : 'text-foreground'
                }`}>
                  {formatCurrency(selectedTx.amount)}
                </span>
                <span className="text-xs text-muted-foreground mt-2">
                  ID: #{selectedTx.transaction_id}
                </span>
              </div>

              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-foreground uppercase tracking-wider">Information</h3>
                
                <div className="grid grid-cols-2 gap-y-4 text-sm">
                  <div className="text-muted-foreground">{t('capital.date')}</div>
                  <div className="font-medium text-right text-foreground">{formatDateTime(selectedTx.created_at)}</div>
                  
                  <div className="text-muted-foreground">{t('capital.balanceBefore')}</div>
                  <div className="font-medium text-right text-foreground">{formatCurrency(selectedTx.balance_before)}</div>
                  
                  <div className="text-muted-foreground">{t('capital.balanceAfter')}</div>
                  <div className="font-medium text-right text-foreground">{formatCurrency(selectedTx.balance_after)}</div>
                  
                  <div className="text-muted-foreground">{t('capital.createdBy')}</div>
                  <div className="font-medium text-right text-foreground">{selectedTx.created_by_name || 'System'}</div>

                  {selectedTx.reference_type && (
                    <>
                      <div className="text-muted-foreground">Reference Type</div>
                      <div className="font-medium text-right text-foreground">{selectedTx.reference_type}</div>
                    </>
                  )}

                  {selectedTx.reference_id && (
                    <>
                      <div className="text-muted-foreground">Reference ID</div>
                      <div className="font-medium text-right text-foreground">{selectedTx.reference_id}</div>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-border bg-muted/10 flex gap-3">
              <Button onClick={handlePrint} className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm">
                <Printer className="w-4 h-4 mr-2" />
                Print
              </Button>
              <Button variant="outline" className="flex-1 shadow-sm">
                <Download className="w-4 h-4 mr-2" />
                Export
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Remove Modals */}
      {(isAddModalOpen || isRemoveModalOpen) && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 animate-fade-in backdrop-blur-sm">
          <div className="bg-card rounded-xl shadow-2xl w-full max-w-md overflow-hidden transform transition-all">
            <div className={`px-6 py-4 border-b border-border ${isAddModalOpen ? 'bg-emerald-50' : 'bg-rose-50'}`}>
              <h2 className={`text-xl font-bold ${isAddModalOpen ? 'text-emerald-800' : 'text-rose-800'}`}>
                {isAddModalOpen ? t('capital.addCapital') : t('capital.removeCapital')}
              </h2>
            </div>
            
            <form onSubmit={isAddModalOpen ? handleAddCapital : handleRemoveCapital} className="p-6 space-y-5">
              <div>
                <label className="block text-sm font-medium mb-1.5 text-foreground">{t('capital.amount')} <span className="text-destructive">*</span></label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-muted-foreground font-medium">₹</span>
                  <input
                    type="number"
                    required
                    min="1"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full pl-8 pr-3 py-2.5 border border-input rounded-md bg-background text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-shadow font-medium"
                    placeholder="0.00"
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1.5 text-foreground">{t('capital.date')} <span className="text-destructive">*</span></label>
                <input
                  type="date"
                  max={getMaxAllowedDate(selectedFYDates.endDate)}
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2.5 border border-input rounded-md bg-background text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-shadow"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1.5">
                  <label className="block text-sm font-medium text-foreground">{t('capital.remarks')}</label>
                  <span className="text-xs text-muted-foreground">{remarks.length} / {CAPITAL_VALIDATION.remarksMax}</span>
                </div>
                <input
                  type="text"
                  maxLength={CAPITAL_VALIDATION.remarksMax}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  className="w-full px-3 py-2.5 border border-input rounded-md bg-background text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-shadow"
                  placeholder="Optional reference or description..."
                />
              </div>
              
              <div className="flex justify-end gap-3 pt-4 border-t border-border mt-6">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => { setIsAddModalOpen(false); setIsRemoveModalOpen(false); }}
                  className="shadow-sm"
                >
                  {t('common.cancel')}
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className={`shadow-sm ${isAddModalOpen ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'}`}
                >
                  {isSubmitting ? t('capital.submitting') : t('capital.submit')}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
