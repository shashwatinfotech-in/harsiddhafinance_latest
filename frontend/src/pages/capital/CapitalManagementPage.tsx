import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getCapital, getCapitalTransactions, addCapital, removeCapital } from '@/services/capital.service';
import type { CapitalResponse, CapitalTransactionResponse } from '@/contracts/capital.contract';
import { formatCurrency, formatDate, formatDateTime, getSelectedFYDates } from '@/utils/format';
import { toast } from 'sonner';
import { 
  PiggyBank, 
  Wallet, 
  TrendingUp,
  PlusCircle,
  MinusCircle
} from 'lucide-react';

export function CapitalManagementPage() {
  const { t } = useTranslation();
  const [capital, setCapital] = useState<CapitalResponse | null>(null);
  const [transactions, setTransactions] = useState<CapitalTransactionResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Form states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isRemoveModalOpen, setIsRemoveModalOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().substring(0, 10));
  const [remarks, setRemarks] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  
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
      // Fetch latest 20 transactions within range
      const transData = await getCapitalTransactions(1, 20, startDate, endDate);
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

  const handleAddCapital = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount) return;
    setIsSubmitting(true);
    try {
      // Parse dates relative to user's time zone for request payload and append current time
      const selectedDate = new Date(date);
      const now = new Date();
      selectedDate.setHours(now.getHours(), now.getMinutes(), now.getSeconds(), now.getMilliseconds());
      const ISOdate = selectedDate.toISOString();
      await addCapital({ amount: Number(amount), date: ISOdate, remarks });
      toast.success(t('common.success'));
      setIsAddModalOpen(false);
      fetchData(); // Refresh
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
    setIsSubmitting(true);
    try {
      // Parse dates relative to user's time zone for request payload and append current time
      const selectedDate = new Date(date);
      const now = new Date();
      selectedDate.setHours(now.getHours(), now.getMinutes(), now.getSeconds(), now.getMilliseconds());
      const ISOdate = selectedDate.toISOString();
      await removeCapital({ amount: Number(amount), date: ISOdate, remarks });
      toast.success(t('common.success'));
      setIsRemoveModalOpen(false);
      fetchData(); // Refresh
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('common.error'));
    } finally {
      setIsSubmitting(false);
      setAmount('');
      setRemarks('');
      setDate(new Date().toISOString().substring(0, 10));
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-2xl font-bold text-foreground">{t('capital.title')}</h1>
        <div className="flex gap-2">
          <button 
            onClick={() => {
              setDate(new Date().toISOString().substring(0, 10));
              setIsAddModalOpen(true);
            }}
            className="flex items-center px-4 py-2 bg-emerald-600 text-white rounded-md shadow-sm hover:bg-emerald-700 transition-colors"
          >
            <PlusCircle className="w-4 h-4 mr-2" />
            {t('capital.addCapital')}
          </button>
          <button 
            onClick={() => {
              setDate(new Date().toISOString().substring(0, 10));
              setIsRemoveModalOpen(true);
            }}
            className="flex items-center px-4 py-2 bg-rose-600 text-white rounded-md shadow-sm hover:bg-rose-700 transition-colors"
          >
            <MinusCircle className="w-4 h-4 mr-2" />
            {t('capital.removeCapital')}
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-card rounded-xl p-6 border border-border shadow-sm flex items-center">
          <div className="p-4 rounded-lg bg-blue-100 text-blue-600 mr-4">
            <PiggyBank className="w-8 h-8" />
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">{t('capital.totalCapital')}</p>
            <h3 className="text-3xl font-bold text-foreground mt-1">
              {isLoading ? '...' : formatCurrency(capital?.total_capital)}
            </h3>
          </div>
        </div>
        <div className="bg-card rounded-xl p-6 border border-border shadow-sm flex items-center">
          <div className="p-4 rounded-lg bg-green-100 text-green-600 mr-4">
            <Wallet className="w-8 h-8" />
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">{t('capital.availableCapital')}</p>
            <h3 className="text-3xl font-bold text-foreground mt-1">
              {isLoading ? '...' : formatCurrency(capital?.available_capital)}
            </h3>
          </div>
        </div>
        <div className="bg-card rounded-xl p-6 border border-border shadow-sm flex items-center">
          <div className="p-4 rounded-lg bg-indigo-100 text-indigo-600 mr-4">
            <TrendingUp className="w-8 h-8" />
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">{t('capital.capitalDeployed')}</p>
            <h3 className="text-3xl font-bold text-foreground mt-1">
              {isLoading ? '...' : formatCurrency(capital?.capital_deployed)}
            </h3>
          </div>
        </div>
        <div className="bg-card rounded-xl p-6 border border-border shadow-sm flex items-center">
          <div className="p-4 rounded-lg bg-emerald-100 text-emerald-600 mr-4">
            <PiggyBank className="w-8 h-8" />
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">{t('capital.collectionsReceived')}</p>
            <h3 className="text-3xl font-bold text-foreground mt-1">
              {isLoading ? '...' : formatCurrency(capital?.collections_received || 0)}
            </h3>
          </div>
        </div>
      </div>

      {/* Transaction History */}
      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden mt-8">
        <div className="p-4 border-b border-border bg-muted/20 flex justify-between items-center">
          <h2 className="text-lg font-bold text-foreground">{t('capital.transactionHistory')}</h2>
          {selectedFYDates.startDate && (
            <span className="text-xs text-muted-foreground font-medium">
              Range: {formatDate(selectedFYDates.startDate)} to {formatDate(selectedFYDates.endDate)}
            </span>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-muted text-muted-foreground uppercase text-xs font-semibold">
              <tr>
                <th className="px-6 py-3">{t('capital.date')}</th>
                <th className="px-6 py-3">{t('capital.type')}</th>
                <th className="px-6 py-3 text-right">{t('capital.amount')}</th>
                <th className="px-6 py-3 text-right">{t('capital.balanceBefore')}</th>
                <th className="px-6 py-3 text-right">{t('capital.balanceAfter')}</th>
                <th className="px-6 py-3">{t('capital.createdBy')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-muted-foreground">{t('common.loading')}</td>
                </tr>
              ) : transactions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-muted-foreground">{t('capital.noTransactions')}</td>
                </tr>
              ) : (
                transactions.map((tx) => (
                  <tr key={tx.transaction_id} className="hover:bg-muted/50 transition-colors">
                    <td className="px-6 py-4 text-foreground">{formatDateTime(tx.created_at)}</td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                        tx.transaction_type === 'CAPITAL_ADD' || tx.transaction_type === 'PAYMENT_COLLECTION' 
                        ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                      }`}>
                        {tx.transaction_type}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right font-medium text-foreground">{formatCurrency(tx.amount)}</td>
                    <td className="px-6 py-4 text-right text-muted-foreground">{formatCurrency(tx.balance_before)}</td>
                    <td className="px-6 py-4 text-right text-muted-foreground">{formatCurrency(tx.balance_after)}</td>
                    <td className="px-6 py-4 text-foreground text-xs">{tx.created_by_name || 'System'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Simplified Modals - In real app, use Radix UI Dialog */}
      {(isAddModalOpen || isRemoveModalOpen) && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 animate-fade-in">
          <div className="bg-card rounded-xl shadow-xl w-full max-w-md p-6">
            <h2 className="text-xl font-bold mb-4 border-b border-border pb-2 text-foreground">
              {isAddModalOpen ? t('capital.addCapital') : t('capital.removeCapital')}
            </h2>
            <form onSubmit={isAddModalOpen ? handleAddCapital : handleRemoveCapital} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1 text-foreground">{t('capital.amount')} <span className="text-destructive">*</span></label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-muted-foreground">₹</span>
                  <input
                    type="number"
                    required
                    min="1"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 border border-input rounded-md bg-background text-foreground focus:ring-2 focus:ring-primary/50 outline-none"
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1 text-foreground">{t('capital.date')} <span className="text-destructive">*</span></label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 border border-input rounded-md bg-background text-foreground focus:ring-2 focus:ring-primary/50 outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1 text-foreground">{t('capital.remarks')}</label>
                <input
                  type="text"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  className="w-full px-3 py-2 border border-input rounded-md bg-background text-foreground focus:ring-2 focus:ring-primary/50 outline-none"
                />
              </div>
              
              <div className="flex justify-end gap-2 pt-4">
                <button
                  type="button"
                  onClick={() => { setIsAddModalOpen(false); setIsRemoveModalOpen(false); }}
                  className="px-4 py-2 border border-input text-foreground rounded-md hover:bg-muted"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`px-4 py-2 text-white rounded-md ${isAddModalOpen ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'}`}
                >
                  {isSubmitting ? t('capital.submitting') : t('capital.submit')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
