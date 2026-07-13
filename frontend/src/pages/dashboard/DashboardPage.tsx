import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getDashboardStats, getDashboardAlerts, getRecentActivity } from '@/services/dashboard.service';
import { getDashboardSummary } from '@/services/loan.service';
import { getCustomers } from '@/services/customer.service';
import type { DashboardStatsResponse, DashboardAlertsResponse, RecentActivityResponse } from '@/contracts/dashboard.contract';
import type { DashboardSummaryResponse } from '@/contracts/loan.contract';
import type { CustomerResponse } from '@/contracts/customer.contract';
import { formatCurrency, getSelectedFYDates, getCustomerFullName } from '@/utils/format';
import { Link } from 'react-router-dom';
import { 
  PiggyBank, 
  Wallet, 
  TrendingUp, 
  Percent, 
  Clock, 
  Users, 
  IndianRupee,
  Activity,
  UserPlus,
  FilePlus,
  Banknote,
  PlusCircle,
  FileCheck,
  ArrowDownToLine,
  ArrowUpCircle,
  AlertTriangle,
  AlertCircle,
  MessageSquare,
  CalendarClock
} from 'lucide-react';

export function DashboardPage() {
  const { t } = useTranslation();
  const [stats, setStats] = useState<DashboardStatsResponse | null>(null);
  const [alerts, setAlerts] = useState<DashboardAlertsResponse | null>(null);
  const [recent, setRecent] = useState<RecentActivityResponse | null>(null);
  const [loanSummary, setLoanSummary] = useState<DashboardSummaryResponse | null>(null);
  const [liveTotalCustomers, setLiveTotalCustomers] = useState<number>(0);
  const [liveRecentCustomers, setLiveRecentCustomers] = useState<CustomerResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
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

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const { startDate, endDate } = selectedFYDates;
        const [statsData, alertsData, recentData, loanSummaryData] = await Promise.all([
          getDashboardStats(startDate, endDate).catch(() => null),
          getDashboardAlerts(startDate, endDate).catch(() => null),
          getRecentActivity(startDate, endDate).catch(() => null),
          getDashboardSummary(startDate, endDate).catch(() => null)
        ]);
        setStats(statsData);
        setAlerts(alertsData);
        setRecent(recentData);
        if (loanSummaryData) {
          setLoanSummary(loanSummaryData);
        }
      } catch (error) {
        console.error("Failed to fetch dashboard data", error);
      }
      
      try {
        const { startDate, endDate } = selectedFYDates;
        const customersRes = await getCustomers(1, 100, undefined, startDate, endDate);
        setLiveTotalCustomers(customersRes.total);
        setLiveRecentCustomers(
          customersRes.customers
            .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
            .slice(0, 5)
        );
      } catch (error) {
        console.error("Failed to fetch live customers for dashboard", error);
        setLiveTotalCustomers(0);
        setLiveRecentCustomers([]);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, [selectedFYDates]);

  const statCards = [
    { title: t('dashboard.capitalDeployed'), value: formatCurrency(loanSummary?.deployed_capital), icon: PiggyBank, color: 'text-blue-600', bg: 'bg-blue-100' },
    { title: t('dashboard.availableCapital'), value: formatCurrency(loanSummary?.available_capital), icon: Wallet, color: 'text-green-600', bg: 'bg-green-100' },
    { title: t('dashboard.totalOutstanding'), value: formatCurrency(loanSummary?.outstanding || 0), icon: TrendingUp, color: 'text-amber-600', bg: 'bg-amber-100' },
    { title: t('dashboard.interestTillToday'), value: formatCurrency(loanSummary?.interest_till_today || 0), icon: Percent, color: 'text-purple-600', bg: 'bg-purple-100' },
    { title: t('dashboard.todaysInterest'), value: formatCurrency(stats?.todays_interest), icon: Clock, color: 'text-rose-600', bg: 'bg-rose-100' },
    { title: t('dashboard.activeLoans'), value: loanSummary?.active_loans ?? 0, icon: Activity, color: 'text-indigo-600', bg: 'bg-indigo-100' },
    { title: t('dashboard.totalCustomers'), value: liveTotalCustomers, icon: Users, color: 'text-cyan-600', bg: 'bg-cyan-100' },
    { title: t('dashboard.todaysCollection'), value: formatCurrency(stats?.todays_collection), icon: IndianRupee, color: 'text-emerald-600', bg: 'bg-emerald-100' },
    { title: t('dashboard.loansGivenToday'), value: loanSummary?.loans_given_today ?? 0, icon: FileCheck, color: 'text-teal-600', bg: 'bg-teal-100' },
    { title: t('dashboard.paymentsCollectedToday'), value: stats?.payments_collected_today ?? 0, icon: ArrowDownToLine, color: 'text-fuchsia-600', bg: 'bg-fuchsia-100' },
    { title: t('dashboard.capitalAddedToday'), value: formatCurrency(stats?.capital_added_today), icon: ArrowUpCircle, color: 'text-orange-600', bg: 'bg-orange-100' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-2xl font-bold text-foreground">{t('dashboard.title')}</h1>
        <div className="flex flex-wrap gap-2">
          <Link to="/customers?add=true" className="flex items-center px-3 py-1.5 bg-primary/10 text-primary hover:bg-primary/20 rounded-md text-sm font-medium transition-colors">
            <UserPlus className="w-4 h-4 mr-1.5" />
            {t('dashboard.actions.addCustomer')}
          </Link>
          <Link to="/loans?add=true" className="flex items-center px-3 py-1.5 bg-indigo-100 text-indigo-700 hover:bg-indigo-200 rounded-md text-sm font-medium transition-colors">
            <FilePlus className="w-4 h-4 mr-1.5" />
            {t('dashboard.actions.addLoan')}
          </Link>
          <Link to="/payments" className="flex items-center px-3 py-1.5 bg-emerald-100 text-emerald-700 hover:bg-emerald-200 rounded-md text-sm font-medium transition-colors">
            <Banknote className="w-4 h-4 mr-1.5" />
            {t('dashboard.actions.collectPayment')}
          </Link>
          <Link to="/capital" className="flex items-center px-3 py-1.5 bg-blue-100 text-blue-700 hover:bg-blue-200 rounded-md text-sm font-medium transition-colors">
            <PlusCircle className="w-4 h-4 mr-1.5" />
            {t('dashboard.actions.addCapital')}
          </Link>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="bg-card rounded-xl p-6 border border-border shadow-sm animate-pulse h-28" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map((stat, i) => (
            <div key={i} className="bg-card rounded-xl p-6 border border-border shadow-sm flex items-center">
              <div className={`p-4 rounded-lg ${stat.bg} ${stat.color} mr-4`}>
                <stat.icon className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">{stat.title}</p>
                <h3 className="text-2xl font-bold text-foreground mt-1">{stat.value}</h3>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Alerts Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Urgent Alerts */}
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 shadow-sm">
          <div className="flex items-center mb-4">
            <AlertTriangle className="w-5 h-5 text-rose-600 mr-2" />
            <h3 className="text-lg font-bold text-rose-900">{t('dashboard.alerts.attentionRequired')}</h3>
          </div>
          
          <div className="space-y-4">
            <div>
              <h4 className="text-sm font-semibold text-rose-800 uppercase tracking-wider mb-2">{t('dashboard.alerts.loansDueToday')}</h4>
              {alerts?.loans_due_today.length === 0 ? (
                <p className="text-sm text-rose-700/70">{t('dashboard.alerts.noLoansDue')}</p>
              ) : (
                <ul className="space-y-2">
                  {alerts?.loans_due_today.map(loan => (
                    <li key={loan.loan_id} className="flex justify-between items-center text-sm bg-white/50 p-2 rounded">
                      <span><span className="font-medium">{loan.loan_number}</span> - {getCustomerFullName(loan)}</span>
                      <span className="font-bold">{formatCurrency(loan.due_amount)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            
            <div className="pt-2 border-t border-rose-200/50">
              <h4 className="text-sm font-semibold text-rose-800 uppercase tracking-wider mb-2">{t('dashboard.alerts.overdueLoans')}</h4>
              {alerts?.overdue_loans.length === 0 ? (
                <p className="text-sm text-rose-700/70">{t('dashboard.alerts.noOverdueLoans')}</p>
              ) : (
                <ul className="space-y-2">
                  {alerts?.overdue_loans.map(loan => (
                    <li key={loan.loan_id} className="flex justify-between items-center text-sm bg-white/50 p-2 rounded">
                      <span><span className="font-medium">{loan.loan_number}</span> - {getCustomerFullName(loan)}</span>
                      <span className="text-rose-600 font-bold">{loan.days_overdue} {t('dashboard.alerts.days')}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        {/* Operational Alerts */}
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 shadow-sm">
          <div className="flex items-center mb-4">
            <AlertCircle className="w-5 h-5 text-amber-600 mr-2" />
            <h3 className="text-lg font-bold text-amber-900">{t('dashboard.alerts.operationalNotices')}</h3>
          </div>
          
          <div className="space-y-4">
            <div>
              <h4 className="text-sm font-semibold text-amber-800 uppercase tracking-wider mb-2">{t('dashboard.alerts.highOutstanding')}</h4>
              {alerts?.high_outstanding_customers.length === 0 ? (
                <p className="text-sm text-amber-700/70">{t('dashboard.alerts.noHighOutstanding')}</p>
              ) : (
                <ul className="space-y-2">
                  {alerts?.high_outstanding_customers.map(cust => (
                    <li key={cust.customer_id} className="flex justify-between items-center text-sm bg-white/50 p-2 rounded">
                      <span className="font-medium">{getCustomerFullName(cust)}</span>
                      <span className="font-bold text-amber-700">{formatCurrency(cust.total_outstanding)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            
            <div className="pt-2 border-t border-amber-200/50">
              <h4 className="text-sm font-semibold text-amber-800 uppercase tracking-wider mb-2">{t('dashboard.alerts.recentComments')}</h4>
              {alerts?.recent_comments.length === 0 ? (
                <p className="text-sm text-amber-700/70">{t('dashboard.alerts.noRecentComments')}</p>
              ) : (
                <ul className="space-y-2">
                  {alerts?.recent_comments.map((comment, i) => (
                    <li key={i} className="text-sm bg-white/50 p-2 rounded">
                      <div className="flex justify-between items-center mb-1">
                        <span className="font-medium">{getCustomerFullName(comment)}</span>
                        <span className="text-xs text-amber-700">{new Date(comment.date).toLocaleDateString()}</span>
                      </div>
                      <p className="text-amber-900 line-clamp-1">{comment.comment}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Activity Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Loans */}
        <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden flex flex-col">
          <div className="p-4 border-b border-border bg-muted/20 flex items-center justify-between">
            <h3 className="font-bold text-foreground flex items-center">
              <FilePlus className="w-4 h-4 mr-2 text-indigo-500" />
              {t('dashboard.tables.recentLoans')}
            </h3>
            <Link to="/loans" className="text-xs text-primary hover:underline">{t('dashboard.tables.viewAll')}</Link>
          </div>
          <div className="p-0 flex-1 overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-muted/50 text-muted-foreground uppercase text-xs">
                <tr>
                  <th className="px-4 py-2">{t("dashboard.tables.loan")}</th>
                  <th className="px-4 py-2">{t("dashboard.tables.customer")}</th>
                  <th className="px-4 py-2 text-right">{t("dashboard.tables.amount")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {recent?.recent_loans && recent.recent_loans.length > 0 ? (
                  recent.recent_loans.slice(0, 5).map(loan => (
                    <tr key={loan.loan_id} className="hover:bg-muted/50">
                      <td className="px-4 py-2 font-medium">{loan.loan_number}</td>
                      <td className="px-4 py-2 truncate max-w-[100px]">{getCustomerFullName(loan)}</td>
                      <td className="px-4 py-2 text-right font-semibold text-indigo-600">{formatCurrency(loan.principal_amount)}</td>
                    </tr>
                  ))
                ) : (
                  <tr><td colSpan={3} className="px-4 py-6 text-center text-muted-foreground text-xs">{t('dashboard.tables.noRecentLoans')}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Payments */}
        <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden flex flex-col">
          <div className="p-4 border-b border-border bg-muted/20 flex items-center justify-between">
            <h3 className="font-bold text-foreground flex items-center">
              <Banknote className="w-4 h-4 mr-2 text-emerald-500" />
              {t('dashboard.tables.recentPayments')}
            </h3>
            <Link to="/payments" className="text-xs text-primary hover:underline">{t('dashboard.tables.viewAll')}</Link>
          </div>
          <div className="p-0 flex-1 overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-muted/50 text-muted-foreground uppercase text-xs">
                <tr>
                  <th className="px-4 py-2">{t("dashboard.tables.loan")}</th>
                  <th className="px-4 py-2">{t("dashboard.tables.customer")}</th>
                  <th className="px-4 py-2 text-right">{t("dashboard.tables.paid")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {recent?.recent_payments && recent.recent_payments.length > 0 ? (
                  recent.recent_payments.slice(0, 5).map(payment => (
                    <tr key={payment.payment_id} className="hover:bg-muted/50">
                      <td className="px-4 py-2 font-medium">{payment.loan_number}</td>
                      <td className="px-4 py-2 truncate max-w-[100px]">{getCustomerFullName(payment)}</td>
                      <td className="px-4 py-2 text-right font-semibold text-emerald-600">{formatCurrency(payment.amount_paid)}</td>
                    </tr>
                  ))
                ) : (
                  <tr><td colSpan={3} className="px-4 py-6 text-center text-muted-foreground text-xs">{t('dashboard.tables.noRecentPayments')}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Customers */}
        <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden flex flex-col">
          <div className="p-4 border-b border-border bg-muted/20 flex items-center justify-between">
            <h3 className="font-bold text-foreground flex items-center">
              <UserPlus className="w-4 h-4 mr-2 text-cyan-500" />
              {t('dashboard.tables.recentCustomers')}
            </h3>
            <Link to="/customers" className="text-xs text-primary hover:underline">{t('dashboard.tables.viewAll')}</Link>
          </div>
          <div className="p-0 flex-1 overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-muted/50 text-muted-foreground uppercase text-xs">
                <tr>
                  <th className="px-4 py-2">{t("dashboard.tables.code")}</th>
                  <th className="px-4 py-2">{t("dashboard.tables.name")}</th>
                  <th className="px-4 py-2">{t("dashboard.tables.address", "Address")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {liveRecentCustomers && liveRecentCustomers.length > 0 ? (
                  liveRecentCustomers.map(cust => (
                    <tr key={cust.customer_id} className="hover:bg-muted/50">
                      <td className="px-4 py-2 font-medium">{cust.customer_code}</td>
                      <td className="px-4 py-2 truncate max-w-[120px]">{getCustomerFullName(cust)}</td>
                      <td className="px-4 py-2 text-muted-foreground truncate max-w-[120px]">{cust.address || '—'}</td>
                    </tr>
                  ))
                ) : (
                  <tr><td colSpan={3} className="px-4 py-6 text-center text-muted-foreground text-xs">{t('dashboard.tables.noRecentCustomers')}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
