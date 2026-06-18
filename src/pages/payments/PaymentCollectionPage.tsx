import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { getPaymentDue } from '@/services/loan.service';
import { collectPayment } from '@/services/payment.service';
import type { PaymentDueResponse } from '@/contracts/loan.contract';
import type { CollectPaymentRequest } from '@/contracts/payment.contract';
import { formatCurrency } from '@/utils/format';
import { toast } from 'sonner';
import { 
  Banknote,
  Percent,
  TrendingUp,
  Wallet,
  Clock,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

export function PaymentCollectionPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedLoanId = searchParams.get('loan_id');

  const [loanId, setLoanId] = useState<string>(preselectedLoanId || '');
  const [paymentDue, setPaymentDue] = useState<PaymentDueResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [formData, setFormData] = useState<Partial<CollectPaymentRequest>>({
    payment_mode: 'CASH',
    payment_date: new Date().toISOString().split('T')[0],
  });

  // Fetch payment due details when loan is selected
  useEffect(() => {
    if (!loanId) {
      setPaymentDue(null);
      return;
    }

    const fetchPaymentDue = async () => {
      setIsLoading(true);
      try {
        const data = await getPaymentDue(parseInt(loanId, 10));
        setPaymentDue(data);
        setFormData(prev => ({ ...prev, amount_paid: data.total_due }));
      } catch (error) {
        console.error("Failed to fetch payment due details", error);
        toast.error("Failed to fetch loan details");
        setPaymentDue(null);
      } finally {
        setIsLoading(false);
      }
    };

    fetchPaymentDue();
  }, [loanId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loanId || !formData.amount_paid) return;

    setIsSubmitting(true);
    try {
      await collectPayment({
        loan_id: parseInt(loanId, 10),
        amount_paid: Number(formData.amount_paid),
        payment_mode: formData.payment_mode as any,
        payment_date: formData.payment_date as string,
        remarks: formData.remarks,
      });
      toast.success(t('common.success'));
      navigate(`/loans/${loanId}`);
    } catch (error) {
      console.error("Payment failed", error);
      toast.error(t('common.error'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-4xl mx-auto">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-foreground">{t('payments.title')}</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Step 1 & 2: Selection */}
        <div className="bg-card rounded-xl border border-border shadow-sm p-6 space-y-6">
          <h2 className="text-lg font-bold border-b border-border pb-2">{t('payments.steps.selectLoan')}</h2>
          
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              {t('payments.labels.loanId')}
            </label>
            <input
              type="text"
              value={loanId}
              onChange={(e) => setLoanId(e.target.value)}
              placeholder="{t('payments.placeholders.enterLoanId')}"
              className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background"
            />
            <p className="text-xs text-muted-foreground mt-1">{t('payments.helpers.autocomplete')}</p>
          </div>

          {isLoading && (
            <div className="flex items-center justify-center py-4">
              <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
            </div>
          )}

          {paymentDue && !isLoading && (
            <div className="bg-muted/30 rounded-lg p-4 border border-border space-y-3">
              <div className="flex items-center text-primary font-medium mb-2">
                <CheckCircle2 className="w-4 h-4 mr-2" />
                {t('payments.labels.loanFound')} {paymentDue.loan_number}
              </div>
              <p className="text-sm"><strong>{t('payments.labels.customer')}</strong> {paymentDue.customer_name}</p>
            </div>
          )}
        </div>

        {/* Step 3: API Calculated Fields (Read Only) */}
        <div className="bg-card rounded-xl border border-border shadow-sm p-6 space-y-4">
          <h2 className="text-lg font-bold border-b border-border pb-2 flex items-center">
            {t('payments.step3')}
            <span className="ml-2 text-xs font-normal text-muted-foreground px-2 py-0.5 bg-muted rounded-full">{t('payments.labels.calculatedByBackend')}</span>
          </h2>
          
          {!paymentDue ? (
            <div className="flex flex-col items-center justify-center h-40 text-muted-foreground">
              <AlertCircle className="w-8 h-8 mb-2 opacity-20" />
              <p className="text-sm">{t('payments.emptyStates.selectLoan')}</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex justify-between items-center p-3 bg-indigo-50 rounded-lg border border-indigo-100">
                <div className="flex items-center text-indigo-800">
                  <Wallet className="w-4 h-4 mr-2" />
                  <span className="text-sm font-medium">{t('payments.currentPrincipal')}</span>
                </div>
                <span className="font-bold text-indigo-900">{formatCurrency(paymentDue.current_principal)}</span>
              </div>
              
              <div className="flex justify-between items-center p-3 bg-purple-50 rounded-lg border border-purple-100">
                <div className="flex items-center text-purple-800">
                  <Percent className="w-4 h-4 mr-2" />
                  <span className="text-sm font-medium">{t('payments.interestTillToday')}</span>
                </div>
                <span className="font-bold text-purple-900">{formatCurrency(paymentDue.interest_till_today)}</span>
              </div>

              <div className="flex justify-between items-center p-3 bg-amber-50 rounded-lg border border-amber-100">
                <div className="flex items-center text-amber-800">
                  <TrendingUp className="w-4 h-4 mr-2" />
                  <span className="text-sm font-medium">{t('payments.totalDue')}</span>
                </div>
                <span className="text-xl font-bold text-amber-900">{formatCurrency(paymentDue.total_due)}</span>
              </div>
              
              <div className="flex items-center justify-end text-xs text-muted-foreground pt-2">
                <Clock className="w-3 h-3 mr-1" />
                {paymentDue.days_since_last_payment} {t('payments.daysSinceLastPayment')}
              </div>
            </div>
          )}
        </div>

        {/* Step 4: Payment Form */}
        <div className="bg-card rounded-xl border border-border shadow-sm p-6 md:col-span-2">
          <h2 className="text-lg font-bold border-b border-border pb-2 mb-4">{t('payments.step4')}</h2>
          
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">
                  {t('payments.paymentAmount')} <span className="text-destructive">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <span className="text-muted-foreground font-medium">₹</span>
                  </div>
                  <input
                    type="number"
                    required
                    disabled={!paymentDue}
                    value={formData.amount_paid || ''}
                    onChange={(e) => setFormData({...formData, amount_paid: Number(e.target.value)})}
                    className="block w-full pl-8 pr-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background disabled:opacity-50 text-lg font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-1">
                  {t('payments.paymentMode')} <span className="text-destructive">*</span>
                </label>
                <select
                  required
                  disabled={!paymentDue}
                  value={formData.payment_mode}
                  onChange={(e) => setFormData({...formData, payment_mode: e.target.value as any})}
                  className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background disabled:opacity-50"
                >
                  <option value="CASH">{t('payments.modes.CASH')}</option>
                  <option value="UPI">{t('payments.modes.UPI')}</option>
                  <option value="BANK_TRANSFER">{t('payments.modes.BANK_TRANSFER')}</option>
                  <option value="CHEQUE">{t('payments.modes.CHEQUE')}</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-1">
                  {t('payments.labels.paymentDate')} <span className="text-destructive">*</span>
                </label>
                <input
                  type="date"
                  required
                  disabled={!paymentDue}
                  value={formData.payment_date}
                  onChange={(e) => setFormData({...formData, payment_date: e.target.value})}
                  className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background disabled:opacity-50"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-1">
                  {t('payments.remarks')}
                </label>
                <input
                  type="text"
                  disabled={!paymentDue}
                  value={formData.remarks || ''}
                  onChange={(e) => setFormData({...formData, remarks: e.target.value})}
                  className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background disabled:opacity-50"
                  placeholder="{t('payments.placeholders.remarks')}"
                />
              </div>
            </div>

            {/* Step 5: Preview */}
            {paymentDue && formData.amount_paid !== undefined && (
              <div className="bg-muted/30 rounded-xl border border-border p-5 space-y-4">
                <h3 className="font-semibold text-foreground border-b border-border pb-2">{t('payments.steps.paymentPreview')}</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div className="space-y-1">
                    <p className="text-muted-foreground">{t('payments.labels.interestDeduction')}</p>
                    <p className="font-medium text-purple-600">{formatCurrency(Math.min(Number(formData.amount_paid || 0), paymentDue.interest_till_today))}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-muted-foreground">{t('payments.labels.principalDeduction')}</p>
                    <p className="font-medium text-indigo-600">{formatCurrency(Math.max(0, Number(formData.amount_paid || 0) - paymentDue.interest_till_today))}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-muted-foreground">{t('payments.labels.remainingInterest')}</p>
                    <p className="font-medium">{formatCurrency(Math.max(0, paymentDue.interest_till_today - Number(formData.amount_paid || 0)))}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-muted-foreground">{t('payments.labels.remainingPrincipal')}</p>
                    <p className="font-medium">{formatCurrency(Math.max(0, paymentDue.current_principal - Math.max(0, Number(formData.amount_paid || 0) - paymentDue.interest_till_today)))}</p>
                  </div>
                </div>
                <div className="flex justify-between items-center p-3 bg-amber-50 rounded-lg border border-amber-100 mt-2">
                  <div className="space-y-1">
                    <p className="text-xs text-amber-800 uppercase tracking-wider font-semibold">{t('payments.labels.outstandingBefore')}</p>
                    <p className="text-lg font-bold text-amber-900">{formatCurrency(paymentDue.total_due)}</p>
                  </div>
                  <div className="text-amber-300">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6"/></svg>
                  </div>
                  <div className="space-y-1 text-right">
                    <p className="text-xs text-amber-800 uppercase tracking-wider font-semibold">{t('payments.labels.outstandingAfter')}</p>
                    <p className="text-lg font-bold text-emerald-600">{formatCurrency(Math.max(0, paymentDue.total_due - Number(formData.amount_paid || 0)))}</p>
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-end pt-4 border-t border-border">
              <button
                type="submit"
                disabled={!paymentDue || isSubmitting}
                className="flex items-center px-6 py-2.5 bg-primary text-primary-foreground font-medium rounded-md shadow-sm hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <Banknote className="w-5 h-5 mr-2" />
                {isSubmitting ? t('payments.collecting') : t('payments.collectPayment')}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
