import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getCustomer, getCustomerComments, addCustomerComment } from '@/services/customer.service';
import { getCustomerLoans } from '@/services/loan.service';
import type { CustomerResponse, CustomerCommentResponse } from '@/contracts/customer.contract';
import type { LoanResponse } from '@/contracts/loan.contract';
import { formatCurrency, formatDate } from '@/utils/format';
import { toast } from 'sonner';
import { 
  User, 
  Phone, 
  Mail, 
  CreditCard, 
  MapPin, 
  ArrowLeft,
  Banknote,
  Activity,
  TrendingUp,
  Percent,
  Wallet,
  Calendar,
  MessageSquare,
  ShieldAlert,
  Eye
} from 'lucide-react';
import { StatusBadge } from '@/components/ui/StatusBadge';

export function CustomerProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const [customer, setCustomer] = useState<CustomerResponse | null>(null);
  const [comments, setComments] = useState<CustomerCommentResponse[]>([]);
  const [loans, setLoans] = useState<LoanResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'details' | 'loans' | 'payments' | 'comments' | 'timeline'>('details');

  const [newComment, setNewComment] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);

  useEffect(() => {
    if (!id) return;
    
    const fetchCustomerData = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const customerId = parseInt(id, 10);
        const [customerData, commentsData, loansData] = await Promise.all([
          getCustomer(customerId),
          getCustomerComments(customerId),
          getCustomerLoans(customerId).catch(() => []) // Graceful fail for loans
        ]);
        const sortedComments = commentsData.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        setCustomer(customerData);
        setComments(sortedComments);
        setLoans(loansData);
      } catch (err: any) {
        console.error("Failed to fetch customer data", err);
        setError(err.message || 'Failed to load customer profile');
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchCustomerData();
  }, [id]);

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !newComment.trim()) return;
    
    setIsSubmittingComment(true);
    try {
      const customerId = parseInt(id, 10);
      await addCustomerComment(customerId, { comment_text: newComment.trim() });
      toast.success('Comment added successfully');
      setNewComment('');
      // Refresh comments
      const updatedCommentsData = await getCustomerComments(customerId);
      const sortedComments = updatedCommentsData.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      setComments(sortedComments);
    } catch (err: any) {
      toast.error(err.message || 'Failed to add comment');
    } finally {
      setIsSubmittingComment(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center p-12">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
          <span className="text-muted-foreground">{t('common.loading')}</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center p-12 flex flex-col items-center">
        <ShieldAlert className="w-12 h-12 text-rose-500 mb-4 opacity-80" />
        <h3 className="text-xl font-bold mb-2">{t('customers.profile.error')}</h3>
        <p className="text-muted-foreground mb-4">{error}</p>
        <Link to="/customers" className="px-4 py-2 bg-primary text-primary-foreground rounded-md transition-colors hover:bg-primary/90">
          {t('customers.profile.backToCustomers')}
        </Link>
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="text-center p-12">
        <p className="text-muted-foreground">{t('common.noData')}</p>
        <Link to="/customers" className="text-primary hover:underline mt-4 inline-block">
          {t('customers.profile.backToCustomers')}
        </Link>
      </div>
    );
  }

  const summaryStats = {
    total_loans: customer.loan_count || 0,
    active_loans: customer.active_loan_count || 0,
    total_borrowed: loans.reduce((sum, l) => sum + Number(l.principal_amount || 0), 0),
    total_collected: loans.reduce((sum, l) => sum + Number(l.total_amount_collected || 0), 0),
    outstanding: loans.reduce((sum, l) => sum + Number(l.outstanding || 0), 0),
    interest_till_today: loans.reduce((sum, l) => sum + Number(l.interest_till_today || 0), 0),
    last_payment_date: loans.reduce<string | null>((latest, l) => (!latest || (l.last_payment_date && new Date(l.last_payment_date) > new Date(latest))) ? (l.last_payment_date || null) : latest, null)
  };

  const summaryCards = [
    { title: t('customers.profile.totalLoans'), value: summaryStats.total_loans, icon: Banknote, color: 'text-blue-600', bg: 'bg-blue-100' },
    { title: t('customers.profile.activeLoans'), value: summaryStats.active_loans, icon: Activity, color: 'text-indigo-600', bg: 'bg-indigo-100' },
    { title: t('customers.profile.totalBorrowed'), value: formatCurrency(summaryStats.total_borrowed), icon: Wallet, color: 'text-teal-600', bg: 'bg-teal-100' }, 
    { title: t('customers.profile.outstanding'), value: formatCurrency(summaryStats.outstanding), icon: TrendingUp, color: 'text-amber-600', bg: 'bg-amber-100' },
    { title: t('customers.profile.interestTillToday'), value: formatCurrency(summaryStats.interest_till_today), icon: Percent, color: 'text-purple-600', bg: 'bg-purple-100' },
    { title: t('customers.profile.totalCollected'), value: formatCurrency(summaryStats.total_collected), icon: Banknote, color: 'text-emerald-600', bg: 'bg-emerald-100' },
    { title: t('customers.profile.lastPaymentDate'), value: summaryStats.last_payment_date ? formatDate(summaryStats.last_payment_date) : '-', icon: Calendar, color: 'text-cyan-600', bg: 'bg-cyan-100' },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center gap-4">
        <Link to="/customers" className="p-2 bg-card border border-border rounded-md hover:bg-muted transition-colors">
          <ArrowLeft className="w-5 h-5 text-muted-foreground" />
        </Link>
        <h1 className="text-2xl font-bold text-foreground">{t('customers.profile.title')}</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Customer Information Card */}
        <div className="bg-card rounded-xl border border-border shadow-sm p-6 flex flex-col h-full">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center">
              <div className="w-16 h-16 bg-primary/10 text-primary rounded-full flex items-center justify-center text-xl font-bold mr-4">
                {customer.customer_name.charAt(0)}
              </div>
              <div>
                <h2 className="text-xl font-bold text-foreground">{customer.customer_name}</h2>
                <p className="text-sm text-muted-foreground">{t('customers.customerCode')}: <span className="font-medium text-foreground">{customer.customer_code}</span></p>
              </div>
            </div>
            {/* @ts-ignore */}
            <span className={`px-2 py-1 text-xs rounded-full font-medium ${(customer as any).is_active === false ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>
              {/* @ts-ignore */}
              {(customer as any).is_active === false ? t('customers.inactive') : t('customers.active')}
            </span>
          </div>

          <div className="space-y-4 flex-1">
            <div className="flex items-start">
              <Phone className="w-5 h-5 text-muted-foreground mr-3 mt-0.5" />
              <div>
                <p className="text-sm text-muted-foreground">{t('customers.mobile')}</p>
                <p className="font-medium text-foreground">{customer.mobile}</p>
              </div>
            </div>
            <div className="flex items-start">
              <Mail className="w-5 h-5 text-muted-foreground mr-3 mt-0.5" />
              <div>
                <p className="text-sm text-muted-foreground">{t('customers.email')}</p>
                <p className="font-medium text-foreground">{customer.email || '-'}</p>
              </div>
            </div>
            <div className="flex items-start">
              <CreditCard className="w-5 h-5 text-muted-foreground mr-3 mt-0.5" />
              <div>
                <p className="text-sm text-muted-foreground">{t('customers.aadhaar')}</p>
                <p className="font-medium text-foreground">{customer.aadhaar_number}</p>
              </div>
            </div>
            <div className="flex items-start">
              <CreditCard className="w-5 h-5 text-muted-foreground mr-3 mt-0.5" />
              <div>
                <p className="text-sm text-muted-foreground">{t('customers.pan')}</p>
                <p className="font-medium text-foreground">{customer.pan_number || '-'}</p>
              </div>
            </div>
            <div className="flex items-start">
              <MapPin className="w-5 h-5 text-muted-foreground mr-3 mt-0.5" />
              <div>
                <p className="text-sm text-muted-foreground">{t('customers.address')}</p>
                <p className="font-medium text-foreground">{customer.address || '-'}</p>
              </div>
            </div>
          </div>
          
          <div className="mt-6 pt-6 border-t border-border">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted-foreground">{t('customers.createdBy')}</p>
                <p className="text-sm font-medium text-foreground">{customer.created_by_name || customer.created_by || 'System'}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t('customers.createdDate')}</p>
                <p className="text-sm font-medium text-foreground">{formatDate(customer.created_at)}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Summary & Tabs */}
        <div className="lg:col-span-2 space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {summaryCards.map((stat, i) => (
              <div key={i} className="bg-card rounded-xl border border-border shadow-sm p-4 flex flex-col justify-center">
                <div className="flex items-center mb-2">
                  <div className={`p-2 rounded-lg ${stat.bg} ${stat.color} mr-3`}>
                    <stat.icon className="w-4 h-4" />
                  </div>
                  <p className="text-xs font-medium text-muted-foreground leading-tight">{stat.title}</p>
                </div>
                <h3 className="text-xl font-bold text-foreground pl-1">{stat.value}</h3>
              </div>
            ))}
          </div>

          {/* Tabs */}
          <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden flex flex-col h-[calc(100%-14rem)] min-h-[400px]">
            <div className="flex border-b border-border overflow-x-auto whitespace-nowrap scrollbar-hide">
              {['details', 'loans', 'payments', 'comments', 'timeline'].map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab as any)}
                  className={`px-6 py-3 text-sm font-medium text-center transition-colors border-b-2 ${
                    activeTab === tab 
                      ? 'border-primary text-primary bg-primary/5' 
                      : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/50'
                  }`}
                >
                  {tab.charAt(0).toUpperCase() + tab.slice(1)}
                </button>
              ))}
            </div>
            
            <div className="flex-1 p-6 overflow-y-auto">
              {activeTab === 'details' && (
                <div className="space-y-6">
                  <h3 className="font-semibold text-lg border-b pb-2">{t('customers.profile.fullDetails')}</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                     <div>
                        <p className="text-sm text-muted-foreground">{t('customers.profile.fullAddress')}</p>
                        <p className="font-medium text-foreground">{customer.address}</p>
                     </div>
                     <div>
                        <p className="text-sm text-muted-foreground">{t('customers.profile.lastUpdated')}</p>
                        <p className="font-medium text-foreground">{formatDate(customer.updated_at)}</p>
                     </div>
                  </div>
                </div>
              )}
              
              {activeTab === 'loans' && (
                <div className="space-y-4">
                  {loans.length === 0 ? (
                    <div className="text-center py-12 flex flex-col items-center">
                      <Banknote className="w-12 h-12 text-muted-foreground/30 mb-3" />
                      <p className="text-muted-foreground font-medium">{t('customers.profile.noLoansFound')}</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm whitespace-nowrap">
                        <thead className="bg-muted text-muted-foreground uppercase text-xs font-semibold">
                          <tr>
                            <th className="px-4 py-3">{t('loans.loanNumber')}</th>
                            <th className="px-4 py-3 text-right">{t('loans.principalAmount')}</th>
                            <th className="px-4 py-3 text-right">{t('loans.outstanding')}</th>
                            <th className="px-4 py-3">{t('loans.loanDate')}</th>
                            <th className="px-4 py-3">{t('loans.status')}</th>
                            <th className="px-4 py-3 text-right">{t('common.actions')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {loans.map((loan) => (
                            <tr key={loan.loan_id} className="hover:bg-muted/50 transition-colors">
                              <td className="px-4 py-3 font-medium text-primary">{loan.loan_number}</td>
                              <td className="px-4 py-3 text-right">{formatCurrency(loan.principal_amount)}</td>
                              <td className="px-4 py-3 text-right font-medium text-amber-600">{formatCurrency(loan.outstanding)}</td>
                              <td className="px-4 py-3">{formatDate(loan.loan_date)}</td>
                              <td className="px-4 py-3"><StatusBadge status={loan.status} /></td>
                              <td className="px-4 py-3 text-right">
                                <Link to={`/loans/${loan.loan_id}`} className="inline-flex p-1.5 text-primary hover:bg-primary/10 rounded-md transition-colors">
                                  <Eye className="w-4 h-4" />
                                </Link>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
              
              {activeTab === 'payments' && (
                <div className="text-center py-12 flex flex-col items-center">
                  <Wallet className="w-12 h-12 text-muted-foreground/30 mb-3" />
                  <p className="text-muted-foreground font-medium">{t('customers.profile.noPaymentsFound')}</p>
                </div>
              )}
              
              {activeTab === 'comments' && (
                <div className="space-y-6 flex flex-col h-full">
                  <form onSubmit={handleAddComment} className="flex gap-2">
                    <input 
                      type="text" 
                      className="flex-1 px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-1 focus:ring-primary"
                      placeholder="{t('customers.profile.addCommentPlaceholder')}"
                      value={newComment}
                      onChange={e => setNewComment(e.target.value)}
                    />
                    <button 
                      type="submit" 
                      disabled={isSubmittingComment || !newComment.trim()}
                      className="px-4 py-2 bg-primary text-primary-foreground rounded-md disabled:opacity-50 hover:bg-primary/90 transition-colors whitespace-nowrap"
                    >
                      {isSubmittingComment ? t('customers.profile.adding') : t('customers.profile.addComment')}
                    </button>
                  </form>
                  
                  <div className="flex-1 space-y-4">
                    {comments.length === 0 ? (
                      <div className="text-center py-8">
                        <MessageSquare className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                        <p className="text-muted-foreground">{t('customers.comments.noComments')}</p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {comments.map((comment) => (
                          <div key={comment.comment_id} className="p-4 bg-muted/40 rounded-lg border border-border">
                            <p className="text-foreground">{comment.comment_text}</p>
                            <div className="flex justify-between items-center mt-3 pt-3 border-t border-border/50">
                              <span className="text-xs text-muted-foreground font-medium flex items-center">
                                <User className="w-3 h-3 mr-1" />
                                {comment.user_name || t('customers.profile.systemUser')}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {formatDate(comment.created_at)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
              
              {activeTab === 'timeline' && (() => {
                // Compute timeline events dynamically
                const timelineEvents: Array<{type: string; title: string; description?: string; date: string; iconColor: string}> = [
                  {
                    type: 'CUSTOMER_CREATED',
                    title: t('customers.profile.customerCreated'),
                    date: customer.created_at,
                    iconColor: 'bg-emerald-500'
                  },
                  ...loans.map(l => ({
                    type: 'LOAN_CREATED',
                    title: t('loans.detail.loanCreated') + ` #${l.loan_number}`,
                    description: `Amount: ${formatCurrency(l.principal_amount)}`,
                    date: l.loan_date,
                    iconColor: 'bg-indigo-500'
                  })),
                  ...comments.map(c => ({
                    type: 'COMMENT_ADDED',
                    title: t('customers.profile.commentsAdded') + (c.user_name ? ` by ${c.user_name}` : ''),
                    description: c.comment_text,
                    date: c.created_at,
                    iconColor: 'bg-blue-500'
                  }))
                ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

                return (
                  <div className="space-y-6">
                    <h3 className="font-semibold text-lg border-b pb-2">{t('customers.profile.activityTimeline')}</h3>
                    <div className="relative border-l-2 border-primary/20 ml-3 space-y-8 py-2">
                      {timelineEvents.map((event, idx) => (
                        <div key={idx} className="pl-6 relative">
                          <span className={`absolute -left-[9px] top-1 w-4 h-4 rounded-full ${event.iconColor} ring-4 ring-background`}></span>
                          <p className="text-sm font-medium text-foreground">{event.title}</p>
                          {event.description && <p className="text-sm text-muted-foreground mt-1">{event.description}</p>}
                          <p className="text-xs text-muted-foreground mt-0.5">{formatDate(event.date)}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
