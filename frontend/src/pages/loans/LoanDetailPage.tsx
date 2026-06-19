import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getLoan } from '@/services/loan.service';
import type { LoanResponse } from '@/contracts/loan.contract';
import { formatCurrency, formatDate } from '@/utils/format';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { 
  ArrowLeft,
  Banknote,
  Percent,
  TrendingUp,
  Wallet,
  Clock,
  User,
  Phone
} from 'lucide-react';

export function LoanDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const [loan, setLoan] = useState<LoanResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    const fetchLoan = async () => {
      setIsLoading(true);
      try {
        const data = await getLoan(parseInt(id, 10));
        setLoan(data);
      } catch (error) {
        console.error("Failed to fetch loan", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchLoan();
  }, [id]);

  if (isLoading) {
    return (
      <div className="flex justify-center p-12">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!loan) {
    return (
      <div className="text-center p-12">
        <p className="text-muted-foreground">{t('common.noData')}</p>
        <Link to="/loans" className="text-primary hover:underline mt-4 inline-block">
          {t('common.actions')} {t('loans.title')}
        </Link>
      </div>
    );
  }

  const summaryCards = [
    { title: t('loans.detail.principalAmount'), value: formatCurrency(loan.principal_amount), icon: Banknote, color: 'text-blue-600', bg: 'bg-blue-100' },
    { title: t('loans.detail.currentPrincipal'), value: formatCurrency(loan.current_principal_amount), icon: Wallet, color: 'text-indigo-600', bg: 'bg-indigo-100' },
    { title: t('loans.detail.interestTillToday'), value: formatCurrency(loan.interest_till_today), icon: Percent, color: 'text-purple-600', bg: 'bg-purple-100' },
    { title: t('loans.detail.totalCollected'), value: formatCurrency(loan.total_amount_collected), icon: Wallet, color: 'text-emerald-600', bg: 'bg-emerald-100' },
    { title: t('loans.detail.totalDue'), value: formatCurrency(loan.outstanding), icon: TrendingUp, color: 'text-amber-600', bg: 'bg-amber-100' },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link to="/loans" className="p-2 bg-card border border-border rounded-md hover:bg-muted transition-colors">
            <ArrowLeft className="w-5 h-5 text-muted-foreground" />
          </Link>
          <h1 className="text-2xl font-bold text-foreground">
            {t('loans.detail.title')} <span className="text-primary">#{loan.loan_number}</span>
          </h1>
        </div>
        <StatusBadge status={loan.status} />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {summaryCards.map((stat, i) => (
          <div key={i} className="bg-card rounded-xl border border-border shadow-sm p-4 flex flex-col justify-center">
            <div className="flex items-center mb-2">
              <div className={`p-2 rounded-lg ${stat.bg} ${stat.color} mr-3`}>
                <stat.icon className="w-4 h-4" />
              </div>
              <p className="text-xs font-medium text-muted-foreground leading-tight">{stat.title}</p>
            </div>
            <h3 className="text-lg font-bold text-foreground pl-1">{stat.value}</h3>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Info & Timeline */}
        <div className="space-y-6">
          <div className="bg-card rounded-xl border border-border shadow-sm p-6">
            <h3 className="text-lg font-bold text-foreground mb-4 border-b border-border pb-2">{t('loans.detail.loanInformation')}</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t('loans.loanNumber')}</span>
                <span className="font-medium text-primary">#{loan.loan_number}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t('loans.customer')}</span>
                <span className="font-medium text-foreground">{loan.customer_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t('loans.principalAmount')}</span>
                <span className="font-medium text-foreground">{formatCurrency(loan.principal_amount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t('loans.interestRate')}</span>
                <span className="font-medium text-foreground">{loan.annual_interest_rate}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t('loans.duration')}</span>
                <span className="font-medium text-foreground">{loan.duration_months} Months</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t('loans.loanDate')}</span>
                <span className="font-medium text-foreground">{formatDate(loan.loan_date)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t('loans.returnDate')}</span>
                <span className="font-medium text-foreground">{formatDate(loan.tentative_return_date)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t('loans.status')}</span>
                <span className="font-medium text-foreground"><StatusBadge status={loan.status} /></span>
              </div>
            </div>
          </div>

          <div className="bg-card rounded-xl border border-border shadow-sm p-6">
            <h3 className="text-lg font-bold text-foreground mb-4 border-b border-border pb-2">{t('loans.detail.calculatedSection')}</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t('loans.currentPrincipal')}</span>
                <span className="font-medium text-foreground">{formatCurrency(loan.current_principal_amount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t('loans.interestTillToday')}</span>
                <span className="font-medium text-rose-600">{formatCurrency(loan.interest_till_today)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t('loans.detail.totalCollected')}</span>
                <span className="font-medium text-emerald-600">{formatCurrency(loan.total_amount_collected)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t('loans.outstanding')}</span>
                <span className="font-bold text-amber-600">{formatCurrency(loan.outstanding)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-border">
                <span className="text-muted-foreground">{t('loans.detail.todaysInterest')}</span>
                <span className="font-medium text-purple-600">{formatCurrency(loan.daily_interest)}</span>
              </div>
            </div>
          </div>

          {/* Timeline Section */}
          <div className="bg-card rounded-xl border border-border shadow-sm p-6">
            <h3 className="text-lg font-bold text-foreground mb-4 border-b border-border pb-2">{t('loans.detail.timeline')}</h3>
            <div className="relative border-l border-muted-foreground/30 ml-3 space-y-6">
              <div className="pl-6 relative">
                <span className="absolute -left-[5px] top-1 w-2.5 h-2.5 rounded-full bg-primary ring-4 ring-background"></span>
                <p className="text-sm font-medium">{t('loans.detail.loanCreated')}</p>
                <p className="text-xs text-muted-foreground">{formatDate(loan.loan_date)}</p>
              </div>
              {loan.last_payment_date && (
                <div className="pl-6 relative">
                  <span className="absolute -left-[5px] top-1 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-4 ring-background"></span>
                  <p className="text-sm font-medium">{t('loans.detail.paymentsReceived')}</p>
                  <p className="text-xs text-muted-foreground">{t('loans.detail.lastPaymentOn')} {formatDate(loan.last_payment_date)}</p>
                </div>
              )}
              {loan.status === 'CLOSED' && (
                <div className="pl-6 relative">
                  <span className="absolute -left-[5px] top-1 w-2.5 h-2.5 rounded-full bg-blue-500 ring-4 ring-background"></span>
                  <p className="text-sm font-medium">{t('loans.detail.loanClosed')}</p>
                  <p className="text-xs text-muted-foreground">{t('loans.detail.fullySettled')}</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Payment History */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden h-full flex flex-col">
            <div className="p-4 border-b border-border bg-muted/20 flex justify-between items-center">
              <h3 className="text-lg font-bold text-foreground">{t('loans.detail.paymentHistory')}</h3>
              {loan.status === 'ACTIVE' && (
                <Link to={`/payments?loan_id=${loan.loan_id}`} className="text-sm text-primary hover:underline font-medium">
                  {t('payments.collectPayment')}
                </Link>
              )}
            </div>
            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="bg-muted text-muted-foreground uppercase text-xs font-semibold">
                  <tr>
                    <th className="px-6 py-3">{t('payments.history.date')}</th>
                    <th className="px-6 py-3 text-right">{t('payments.history.amount')}</th>
                    <th className="px-6 py-3 text-right">{t('loans.detail.principalReduced')}</th>
                    <th className="px-6 py-3 text-right">{t('loans.detail.interestCollected')}</th>
                    <th className="px-6 py-3">{t('payments.history.mode')}</th>
                    <th className="px-6 py-3">{t('loans.detail.receivedBy')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-muted-foreground">
                      {t('payments.history.noPayments')}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
