import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getPayment } from '@/services/payment.service';
import type { PaymentResponse } from '@/contracts/payment.contract';
import { formatCurrency, formatDate, formatDateTime } from '@/utils/format';
import { formatCustomerName } from '@/utils/customer_utils';
import { toast } from 'sonner';
import { 
  ArrowLeft,
  Printer,
  Download,
  Building,
  User,
  Banknote,
  Calendar,
  CheckCircle2,
  Clock,
  Wallet
} from 'lucide-react';
import { TruncatedText } from '@/components/ui/TruncatedText';

export function PaymentDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();
  
  const [payment, setPayment] = useState<PaymentResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    
    const fetchPayment = async () => {
      try {
        const data = await getPayment(parseInt(id, 10));
        setPayment(data);
      } catch (error) {
        console.error("Failed to fetch payment details", error);
        navigate('/payments/history');
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchPayment();
  }, [id, navigate, t]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full min-h-[400px]">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!payment) return null;

  return (
    <div className="space-y-6 animate-fade-in max-w-4xl mx-auto pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center">
          <Link to="/payments/history" className="mr-4 p-2 rounded-full hover:bg-muted transition-colors">
            <ArrowLeft className="w-5 h-5 text-muted-foreground" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-foreground">{t('payments.receiptTitle')}</h1>
            <p className="text-muted-foreground text-sm flex items-center mt-1">
              {payment.payment_number} 
              <span className="mx-2">•</span> 
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                payment.payment_type === 'FULL' ? 'bg-emerald-100 text-emerald-800' : 'bg-indigo-100 text-indigo-800'
              }`}>
                {payment.payment_type === 'FULL' ? t('payments.fullSettlement') : t('payments.partialPayment')}
              </span>
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <button className="inline-flex items-center px-4 py-2 bg-secondary text-secondary-foreground font-medium rounded-md shadow-sm hover:bg-secondary/80 transition-colors">
            <Printer className="w-4 h-4 mr-2" />
            {t('payments.print')}
          </button>
          <button className="inline-flex items-center px-4 py-2 bg-primary text-primary-foreground font-medium rounded-md shadow-sm hover:bg-primary/90 transition-colors">
            <Download className="w-4 h-4 mr-2" />
            {t('payments.pdf')}
          </button>
        </div>
      </div>

      {/* Receipt Card */}
      <div className="bg-card rounded-xl shadow-sm border border-border overflow-hidden">
        
        {/* Company Header */}
        <div className="bg-muted/30 p-6 sm:p-8 border-b border-border flex justify-between items-start">
          <div className="flex items-center">
            <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center mr-4 shadow-sm">
              <Building className="w-6 h-6 text-primary-foreground" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-foreground">{t('payments.companyTitle')}</h2>
              <p className="text-sm text-muted-foreground">{t('payments.officialReceipt')}</p>
            </div>
          </div>
          <div className="text-right space-y-1">
            <p className="text-sm text-muted-foreground">{t('payments.dateOfCollection')}</p>
            <p className="font-semibold">{formatDate(payment.payment_date)}</p>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-8">
          {/* Info Grids */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wider flex items-center">
                <User className="w-4 h-4 mr-2" />
                {t('payments.customerDetails')}
              </h3>
              <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-lg border border-border space-y-2 text-sm">
                <div className="flex justify-between items-center gap-4">
                  <span className="text-muted-foreground shrink-0">{t('payments.name')}</span>
                  <TruncatedText 
                    text={payment.full_name || formatCustomerName(payment as any)}
                    className="font-medium text-foreground text-right"
                  />
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('loans.loanNumber')}</span>
                  <Link to={`/loans/${payment.loan_id}`} className="font-medium text-primary hover:underline">
                    {payment.loan_number}
                  </Link>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wider flex items-center">
                <Banknote className="w-4 h-4 mr-2" />
                {t('payments.collectionDetails')}
              </h3>
              <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-lg border border-border space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('payments.mode')}</span>
                  <span className="font-medium text-foreground">{t(`payments.modes.${payment.payment_mode}`)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('payments.reference')}</span>
                  <span className="font-medium text-foreground">{payment.reference_number || 'N/A'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('payments.collectedBy')}</span>
                  <span className="font-medium text-foreground">{payment.received_by_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('payments.systemEntry')}</span>
                  <span className="font-medium text-foreground">{formatDateTime(payment.created_at)}</span>
                </div>
                {payment.remarks && (
                  <div className="pt-2 mt-2 border-t border-border flex flex-col">
                    <span className="text-muted-foreground text-xs">{t('payments.remarksLabel')}</span>
                    <span className="text-foreground italic">"{payment.remarks}"</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Amount Box */}
          <div className="bg-primary/5 rounded-xl border border-primary/20 p-6 sm:p-8 text-center flex flex-col items-center justify-center">
            <p className="text-sm font-medium text-primary uppercase tracking-widest mb-2">{t('payments.totalAmountPaid')}</p>
            <p className="text-4xl sm:text-5xl font-black text-primary">{formatCurrency(payment.amount_paid)}</p>
          </div>

          {/* Financial Breakdown Before & After */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wider flex items-center">
              <Wallet className="w-4 h-4 mr-2" />
              {t('payments.financialBreakdown')}
            </h3>
            
            <div className="border border-border rounded-lg overflow-hidden">
              <table className="w-full text-sm text-left">
                <thead className="bg-muted/50 border-b border-border">
                  <tr>
                    <th className="px-4 py-3 font-semibold text-muted-foreground">{t('payments.metric')}</th>
                    <th className="px-4 py-3 font-semibold text-muted-foreground text-right border-l border-border">{t('payments.beforePayment')}</th>
                    <th className="px-4 py-3 font-semibold text-primary text-center border-l border-border bg-primary/5">{t('payments.transaction')}</th>
                    <th className="px-4 py-3 font-semibold text-muted-foreground text-right border-l border-border">{t('payments.afterPayment')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  <tr>
                    <td className="px-4 py-3 font-medium">{t('payments.accruedInterest')}</td>
                    <td className="px-4 py-3 text-right">
                      {formatCurrency(payment.outstanding_before !== undefined ? (payment.outstanding_before - payment.principal_before) : payment.interest_component)}
                    </td>
                    <td className="px-4 py-3 text-center text-purple-600 font-medium bg-purple-50 dark:bg-purple-900/10 border-l border-r border-border">
                      -{formatCurrency(payment.interest_component)}
                    </td>
                    <td className="px-4 py-3 text-right text-muted-foreground italic">{t('payments.settled')}</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-medium">{t('payments.principalBalance')}</td>
                    <td className="px-4 py-3 text-right">{formatCurrency(payment.principal_before)}</td>
                    <td className="px-4 py-3 text-center text-indigo-600 font-medium bg-indigo-50 dark:bg-indigo-900/10 border-l border-r border-border">
                      -{formatCurrency(payment.principal_component)}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-slate-700">{formatCurrency(payment.principal_after)}</td>
                  </tr>
                  <tr className="bg-muted/10">
                    <td className="px-4 py-3 font-bold text-foreground">{t('payments.totalOutstanding')}</td>
                    <td className="px-4 py-3 text-right font-semibold">{formatCurrency(payment.outstanding_before)}</td>
                    <td className="px-4 py-3 text-center font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-900/10 border-l border-r border-emerald-100">
                      -{formatCurrency(payment.amount_paid)}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-foreground">{formatCurrency(payment.outstanding_after)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Timeline Context */}
          <div className="pt-6 border-t border-border">
            <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wider mb-6 flex items-center">
              <Calendar className="w-4 h-4 mr-2" />
              {t('payments.transactionTimeline')}
            </h3>
            
            <div className="flex items-center justify-between relative px-2">
              <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-border -z-10"></div>
              
              <div className="flex flex-col items-center bg-card px-2">
                <div className="w-8 h-8 rounded-full bg-muted border-2 border-border flex items-center justify-center mb-2">
                  <Banknote className="w-4 h-4 text-muted-foreground" />
                </div>
                <p className="text-xs font-medium text-foreground">{t('payments.loanCreated')}</p>
              </div>

              <div className="flex flex-col items-center bg-card px-2">
                <div className="w-8 h-8 rounded-full bg-primary/20 border-2 border-primary flex items-center justify-center mb-2 shadow-sm">
                  <Clock className="w-4 h-4 text-primary" />
                </div>
                <p className="text-xs font-bold text-primary">{t('payments.thisPayment')}</p>
                <p className="text-[10px] text-muted-foreground">{formatDate(payment.payment_date)}</p>
              </div>

              <div className="flex flex-col items-center bg-card px-2">
                <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center mb-2 ${
                  payment.outstanding_after <= 0 
                    ? 'bg-emerald-100 border-emerald-500 text-emerald-600' 
                    : 'bg-muted border-border text-muted-foreground'
                }`}>
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <p className={`text-xs font-medium ${payment.outstanding_after <= 0 ? 'text-emerald-700' : 'text-foreground'}`}>
                  {payment.outstanding_after <= 0 ? t('payments.loanClosed') : t('payments.balanceRemaining')}
                </p>
              </div>
            </div>
          </div>
          
        </div>
      </div>
    </div>
  );
}
