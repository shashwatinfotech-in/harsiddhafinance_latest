import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getLoan } from '@/services/loan.service';
import { getPaymentHistory } from '@/services/payment.service';
import type { LoanResponse } from '@/contracts/loan.contract';
import type { PaymentResponse } from '@/contracts/payment.contract';
import { formatCurrency, formatDate, getCustomerFullName } from '@/utils/format';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { TruncatedText } from '@/components/ui/TruncatedText';
import { 
  ArrowLeft,
  Banknote,
  Percent,
  TrendingUp,
  Wallet,
} from 'lucide-react';

export function LoanDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const [loan, setLoan] = useState<LoanResponse | null>(null);
  const [payments, setPayments] = useState<PaymentResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isPaymentsLoading, setIsPaymentsLoading] = useState(false);

  useEffect(() => {
    if (!id) return;
    const fetchLoan = async () => {
      setIsLoading(true);
      try {
        const data = await getLoan(parseInt(id, 10));
        setLoan(data);
      } catch (error) {
        console.error('Failed to fetch loan', error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchLoan();
  }, [id]);

  useEffect(() => {
    if (!id) return;
    const fetchPayments = async () => {
      setIsPaymentsLoading(true);
      try {
        const result = await getPaymentHistory(0, 200, { loan_id: parseInt(id, 10) });
        // Backend returns { payments: [...], total, page, per_page }
        // apiRequest unwraps the data envelope, but payment service response
        // may be wrapped differently — handle both shapes defensively
        const list = Array.isArray((result as any).payments)
          ? (result as any).payments
          : Array.isArray(result)
          ? (result as any)
          : [];
        setPayments(list);
      } catch (error) {
        console.error('Failed to fetch payment history', error);
      } finally {
        setIsPaymentsLoading(false);
      }
    };
    fetchPayments();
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
          ← {t('loans.title')}
        </Link>
      </div>
    );
  }

  const summaryCards = [
    { title: t('loans.detail.principalAmount'),   value: formatCurrency(loan.principal_amount),         icon: Banknote,    color: 'text-blue-600',    bg: 'bg-blue-100'    },
    { title: t('loans.detail.currentPrincipal'),  value: formatCurrency(loan.current_principal_amount), icon: Wallet,      color: 'text-indigo-600',  bg: 'bg-indigo-100'  },
    { title: t('loans.detail.interestTillToday'), value: formatCurrency(loan.interest_till_today),      icon: Percent,     color: 'text-purple-600',  bg: 'bg-purple-100'  },
    { title: t('loans.detail.totalCollected'),    value: formatCurrency(loan.total_amount_collected),   icon: Wallet,      color: 'text-emerald-600', bg: 'bg-emerald-100' },
    { title: t('loans.detail.totalDue'),          value: formatCurrency(loan.outstanding),              icon: TrendingUp,  color: 'text-amber-600',   bg: 'bg-amber-100'   },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* ── Page header ── */}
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

      {/* ── Summary KPI cards ── */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {summaryCards.map((stat, i) => (
          <div key={i} className="bg-card rounded-xl border border-border shadow-sm p-4 flex flex-col justify-center min-w-0">
            <div className="flex items-center mb-2 min-w-0">
              <div className={`p-2 rounded-lg ${stat.bg} ${stat.color} mr-3 shrink-0`}>
                <stat.icon className="w-4 h-4" />
              </div>
              <p className="text-xs font-medium text-muted-foreground leading-tight truncate flex-1" title={stat.title}>{stat.title}</p>
            </div>
            <h3 className="text-lg font-bold text-foreground pl-1 truncate" title={stat.value}>{stat.value}</h3>
          </div>
        ))}
      </div>

      {/* ── Main 3-column grid ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* ── Left column: Loan Info + Calculations + Timeline ── */}
        <div className="space-y-6">

          {/* Loan Information */}
          <div className="bg-card rounded-xl border border-border shadow-sm p-6">
            <h3 className="text-lg font-bold text-foreground mb-4 border-b border-border pb-2">
              {t('loans.detail.loanInformation')}
            </h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t('loans.loanNumber')}</span>
                <span className="font-medium text-primary">#{loan.loan_number}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t('customers.customerCode')}</span>
                <span className="font-medium text-foreground">{loan.customer_code || '—'}</span>
              </div>
              <div className="flex justify-between items-start gap-4">
                <span className="text-muted-foreground whitespace-nowrap">{t('loans.customer')}</span>
                <span className="font-medium text-foreground text-right break-words flex-1 min-w-0">{getCustomerFullName(loan)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t('loans.principalAmount')}</span>
                <span className="font-medium text-foreground">{formatCurrency(loan.principal_amount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t('loans.interestRate')}</span>
                <span className="font-medium text-foreground">{loan.annual_interest_rate}% p.a.</span>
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
                <StatusBadge status={loan.status} />
              </div>
              {loan.remarks && (
                <div className="flex flex-col gap-1 pt-1 border-t border-border">
                  <span className="text-muted-foreground text-xs">Remarks</span>
                  <span className="text-foreground text-sm whitespace-pre-wrap break-words">{loan.remarks}</span>
                </div>
              )}
            </div>
          </div>

          {/* Calculated Values */}
          <div className="bg-card rounded-xl border border-border shadow-sm p-6">
            <h3 className="text-lg font-bold text-foreground mb-4 border-b border-border pb-2">
              {t('loans.detail.calculatedSection')}
            </h3>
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

          {/* Timeline */}
          <div className="bg-card rounded-xl border border-border shadow-sm p-6">
            <h3 className="text-lg font-bold text-foreground mb-4 border-b border-border pb-2">
              {t('loans.detail.timeline')}
            </h3>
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

        {/* ── Right column: Payment History (2/3 width) ── */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden flex flex-col">
            <div className="p-4 border-b border-border bg-muted/20 flex justify-between items-center">
              <h3 className="text-lg font-bold text-foreground">{t('loans.detail.paymentHistory')}</h3>
              {loan.status === 'ACTIVE' && (
                <Link
                  to={`/payments?loan_id=${loan.loan_id}`}
                  className="text-sm text-primary hover:underline font-medium"
                >
                  {t('payments.collectPayment')}
                </Link>
              )}
            </div>

            {/* Payment History Table — fixed layout with overflow-x-auto */}
            <div className="overflow-x-auto flex-1 w-full">
              <table className="w-full text-left text-sm table-fixed" style={{ minWidth: '890px' }}>
                <colgroup>
                  <col style={{ width: '130px' }} />
                  <col style={{ width: '130px' }} />
                  <col style={{ width: '160px' }} />
                  <col style={{ width: '160px' }} />
                  <col style={{ width: '130px' }} />
                  <col style={{ width: '180px' }} />
                </colgroup>
                <thead className="bg-muted text-muted-foreground uppercase text-xs font-semibold">
                  <tr>
                    <th className="px-4 py-3 whitespace-nowrap">{t('payments.history.date')}</th>
                    <th className="px-4 py-3 whitespace-nowrap text-right">{t('payments.history.amount')}</th>
                    <th className="px-4 py-3 whitespace-nowrap text-right">{t('loans.detail.principalReduced')}</th>
                    <th className="px-4 py-3 whitespace-nowrap text-right">{t('loans.detail.interestCollected')}</th>
                    <th className="px-4 py-3 whitespace-nowrap">{t('payments.history.mode')}</th>
                    <th className="px-4 py-3 whitespace-nowrap">{t('loans.detail.receivedBy')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {isPaymentsLoading ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                        <div className="flex justify-center items-center gap-2">
                          <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
                          {t('common.loading')}
                        </div>
                      </td>
                    </tr>
                  ) : payments.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                        {t('payments.history.noPayments')}
                      </td>
                    </tr>
                  ) : (
                    payments.map((p) => (
                      <tr key={p.payment_id} className="hover:bg-muted/50 transition-colors">
                        {/* Date — never truncate */}
                        <td className="px-4 py-3 whitespace-nowrap text-foreground">
                          {formatDate(p.payment_date)}
                        </td>
                        {/* Amount */}
                        <td className="px-4 py-3 text-right font-medium text-foreground">
                          {formatCurrency(p.amount_paid)}
                        </td>
                        {/* Principal component */}
                        <td className="px-4 py-3 text-right text-emerald-600">
                          {formatCurrency(p.principal_component)}
                        </td>
                        {/* Interest component */}
                        <td className="px-4 py-3 text-right text-rose-600">
                          {formatCurrency(p.interest_component)}
                        </td>
                        {/* Payment mode */}
                        <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                          {p.payment_mode}
                        </td>
                        {/* Received by — truncate long names */}
                        <td className="px-4 py-3 max-w-0 overflow-hidden">
                          <TruncatedText text={p.received_by_name || '—'} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Footer: payment count */}
            {payments.length > 0 && (
              <div className="px-4 py-2 border-t border-border bg-muted/10 text-xs text-muted-foreground text-right">
                {payments.length} payment{payments.length !== 1 ? 's' : ''} recorded
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
