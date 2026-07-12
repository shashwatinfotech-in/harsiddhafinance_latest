import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getRokadMel, getDailyTransactions } from '@/services/rokad_mel.service';
import type { RokadMelResponse, DailyTransactionResponse } from '@/contracts/rokad_mel.contract';
import { formatCurrency, formatDate, formatDateTime } from '@/utils/format';
import { formatCustomerName } from '@/utils/customer_utils';
import { toast } from 'sonner';
import { 
  ArrowLeft,
  Printer,
  Download,
  Building,
  CheckCircle2,
  FileText,
  Clock,
  PieChart
} from 'lucide-react';
import { printElement } from '@/utils/print';
import { exportElementToPDF } from '@/utils/exportPdf';
import { PrintableDocument } from '@/components/ui/PrintableDocument';
import { TruncatedText } from '@/components/ui/TruncatedText';

export function RokadMelDetailsPage() {
  const { date } = useParams<{ date: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();
  
  const [record, setRecord] = useState<RokadMelResponse | null>(null);
  const [transactions, setTransactions] = useState<DailyTransactionResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    if (!date) return;
    
    // Validate date format (YYYY-MM-DD) to prevent CodeQL injection warnings
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      toast.error(t('messages.invalidDate', 'Invalid date format'));
      navigate('/rokad-mel');
      return;
    }
    
    const fetchData = async () => {
      try {
        const data = await getRokadMel(date);
        setRecord(data);
        
        const txs = await getDailyTransactions(date);
        setTransactions(txs);
      } catch (error) {
        console.error("Failed to fetch Rokad Mel details", error);
        toast.error(t('messages.rokadMelStatementNotFound'));
        navigate('/rokad-mel');
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchData();
  }, [date, navigate]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full min-h-[400px]">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!record) return null;

  return (
    <div className="space-y-6 animate-fade-in max-w-5xl mx-auto pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center">
          <Link to="/rokad-mel" className="mr-4 p-2 rounded-full hover:bg-muted transition-colors">
            <ArrowLeft className="w-5 h-5 text-muted-foreground" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-foreground"> {t('auto.officialCashStatement', 'Official Cash Statement')} </h1>
            <p className="text-muted-foreground text-sm flex items-center mt-1">
              Rokad Mel #{record.rokad_id} 
              <span className="mx-2">•</span> 
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                record.status === 'VERIFIED' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
              }`}>
                {record.status}
              </span>
            </p>
          </div>
        </div>
        <div className="flex gap-2 no-print">
          <button 
            onClick={() => printElement('rokad-mel-print', `Rokad_Mel_${record.business_date}`)}
            disabled={isExporting}
            className="inline-flex items-center px-4 py-2 bg-secondary text-secondary-foreground font-medium rounded-md shadow-sm hover:bg-secondary/80 transition-colors disabled:opacity-50"
          >
            <Printer className="w-4 h-4 mr-2" /> {t('auto.print', 'Print')} </button>
          <button 
            onClick={async () => {
              setIsExporting(true);
              try {
                await exportElementToPDF({
                  elementId: 'rokad-mel-print',
                  filename: `Rokad_Mel_${record.business_date}.pdf`
                });
                toast.success(t('messages.pdfExportedSuccessfully'));
              } catch (error: any) {
                console.error("PDF Export Error:", error);
                toast.error(`Failed to generate PDF: ${error.message || 'Unknown error'}`);
              } finally {
                setIsExporting(false);
              }
            }}
            disabled={isExporting}
            className="inline-flex items-center px-4 py-2 bg-primary text-primary-foreground font-medium rounded-md shadow-sm hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            {isExporting ? (
              <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin mr-2" />
            ) : (
              <Download className="w-4 h-4 mr-2" />
            )}
            {isExporting ? 'Exporting...' : 'Export PDF'}
          </button>
        </div>
      </div>

      {/* Statement Document */}
      <PrintableDocument id="rokad-mel-print">
        <div className="bg-card rounded-xl shadow-sm border border-border overflow-hidden">
        
        {/* Company Header */}
        <div className="bg-muted/30 p-8 border-b border-border flex justify-between items-start">
          <div className="flex items-center">
            <div className="w-14 h-14 bg-primary rounded-lg flex items-center justify-center mr-4 shadow-sm">
              <Building className="w-7 h-7 text-primary-foreground" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-foreground tracking-tight"> {t('auto.harsiddhaFinance', 'Harsiddha Finance')} </h2>
              <p className="text-sm text-muted-foreground mt-1"> {t('auto.dailyCashStatementRokadMel', 'Daily Cash Statement (Rokad Mel)')} </p>
            </div>
          </div>
          <div className="text-right space-y-1 bg-white dark:bg-slate-900 p-4 rounded-lg border border-border shadow-sm">
            <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold"> {t('auto.businessDate', 'Business Date')} </p>
            <p className="text-xl font-bold text-primary">{formatDate(record.business_date)}</p>
          </div>
        </div>

        <div className="p-8 space-y-8">
          
          {/* Daily Financial Summary */}
          <div>
            <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wider flex items-center mb-4">
              <PieChart className="w-4 h-4 mr-2" /> {t('auto.dailyFinancialSummary', 'Daily Financial Summary')} </h3>
            
            <div className="border border-border rounded-lg overflow-hidden">
              <table className="w-full text-sm text-left">
                <tbody className="divide-y divide-border">
                  <tr className="bg-slate-50 dark:bg-slate-900/50">
                    <td className="px-6 py-4 font-semibold text-foreground w-1/2"> {t('auto.openingBalance', 'Opening Balance')} </td>
                    <td className="px-6 py-4 text-right font-bold text-lg">{formatCurrency(record.opening_balance)}</td>
                  </tr>
                  <tr>
                    <td className="px-6 py-4 font-medium text-muted-foreground"> {t('auto.capitalAdded', 'Capital Added')} </td>
                    <td className="px-6 py-4 text-right font-semibold text-emerald-600">+{formatCurrency(record.capital_added)}</td>
                  </tr>
                  <tr>
                    <td className="px-6 py-4 font-medium text-muted-foreground"> {t('auto.loanCollections', 'Loan Collections')} </td>
                    <td className="px-6 py-4 text-right font-semibold text-emerald-600">+{formatCurrency(record.loan_collection)}</td>
                  </tr>
                  <tr>
                    <td className="px-6 py-4 font-medium text-muted-foreground"> {t('auto.capitalRemoved', 'Capital Removed')} </td>
                    <td className="px-6 py-4 text-right font-semibold text-rose-600">-{formatCurrency(record.capital_removed)}</td>
                  </tr>
                  <tr>
                    <td className="px-6 py-4 font-medium text-muted-foreground"> {t('auto.loanDisbursements', 'Loan Disbursements')} </td>
                    <td className="px-6 py-4 text-right font-semibold text-rose-600">-{formatCurrency(record.loan_disbursed)}</td>
                  </tr>
                  <tr className="bg-primary/5 border-t-2 border-primary/20">
                    <td className="px-6 py-5 font-bold text-primary uppercase tracking-wider"> {t('auto.closingBalance', 'Closing Balance')} </td>
                    <td className="px-6 py-5 text-right font-black text-2xl text-primary">{formatCurrency(record.closing_balance)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Audit Timeline */}
          <div>
            <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wider flex items-center mb-6">
              <Clock className="w-4 h-4 mr-2" /> {t('auto.auditTimeline', 'Audit Timeline')} </h3>
            
            <div className="flex items-center justify-between relative px-4">
              <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-border -z-10"></div>
              
              <div className="flex flex-col items-center bg-card px-2">
                <div className="w-8 h-8 rounded-full bg-slate-100 border-2 border-border flex items-center justify-center mb-2">
                  <span className="w-2 h-2 rounded-full bg-slate-400"></span>
                </div>
                <p className="text-xs font-medium text-foreground text-center"> {t('auto.businessDay', 'Business Day')} <br/> {t('auto.started', 'Started')} </p>
              </div>

              <div className="flex flex-col items-center bg-card px-2">
                <div className="w-8 h-8 rounded-full bg-blue-50 border-2 border-blue-200 flex items-center justify-center mb-2">
                  <span className="text-[10px] font-bold text-blue-600">{transactions.filter(t => t.module === 'CAPITAL' && t.transaction_type === 'CAPITAL_ADD').length}</span>
                </div>
                <p className="text-xs font-medium text-foreground text-center"> {t('auto.capital', 'Capital')} <br/> {t('auto.added', 'Added')} </p>
              </div>

              <div className="flex flex-col items-center bg-card px-2">
                <div className="w-8 h-8 rounded-full bg-amber-50 border-2 border-amber-200 flex items-center justify-center mb-2">
                  <span className="text-[10px] font-bold text-amber-600">{transactions.filter(t => t.module === 'LOAN').length}</span>
                </div>
                <p className="text-xs font-medium text-foreground text-center"> {t('auto.loans', 'Loans')} <br/> {t('auto.disbursed', 'Disbursed')} </p>
              </div>

              <div className="flex flex-col items-center bg-card px-2">
                <div className="w-8 h-8 rounded-full bg-emerald-50 border-2 border-emerald-200 flex items-center justify-center mb-2">
                  <span className="text-[10px] font-bold text-emerald-600">{transactions.filter(t => t.module === 'PAYMENT').length}</span>
                </div>
                <p className="text-xs font-medium text-foreground text-center"> {t('auto.loan', 'Loan')} <br/> {t('auto.collections', 'Collections')} </p>
              </div>

              <div className="flex flex-col items-center bg-card px-2">
                <div className="w-8 h-8 rounded-full bg-rose-50 border-2 border-rose-200 flex items-center justify-center mb-2">
                  <span className="text-[10px] font-bold text-rose-600">{transactions.filter(t => t.module === 'CAPITAL' && t.transaction_type === 'CAPITAL_WITHDRAW').length}</span>
                </div>
                <p className="text-xs font-medium text-foreground text-center"> {t('auto.capital', 'Capital')} <br/> {t('auto.removed', 'Removed')} </p>
              </div>

              <div className="flex flex-col items-center bg-card px-2">
                <div className="w-8 h-8 rounded-full bg-primary/10 border-2 border-primary/30 flex items-center justify-center mb-2">
                  <FileText className="w-4 h-4 text-primary" />
                </div>
                <p className="text-xs font-medium text-foreground text-center"> {t('auto.rokadMel', 'Rokad Mel')} <br/> {t('auto.generated', 'Generated')} </p>
              </div>

              <div className="flex flex-col items-center bg-card px-2">
                <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center mb-2 ${
                  record.status === 'VERIFIED'
                    ? 'bg-emerald-100 border-emerald-500 text-emerald-600' 
                    : 'bg-muted border-border text-muted-foreground'
                }`}>
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <p className={`text-xs font-medium text-center ${record.status === 'VERIFIED' ? 'text-emerald-700' : 'text-foreground'}`}>
                  {record.status === 'VERIFIED' ? 'Rokad Mel\nVerified' : 'Pending\nVerification'}
                </p>
              </div>
            </div>
          </div>

          {/* Transaction Breakdown */}
          <div>
            <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wider flex items-center mb-4">
              <FileText className="w-4 h-4 mr-2" /> {t('auto.transactionBreakdown', 'Transaction Breakdown')} </h3>
            
            <div className="border border-border rounded-lg overflow-x-auto">
              <table className="w-full text-sm text-left table-fixed" style={{ minWidth: '800px' }}>
                <thead>
                  <tr className="bg-muted/50 border-b border-border text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    <th className="px-4 py-3 w-32"> {t('auto.time', 'Time')} </th>
                    <th className="px-4 py-3 w-32"> {t('auto.module', 'Module')} </th>
                    <th className="px-4 py-3 w-36"> {t('auto.type', 'Type')} </th>
                    <th className="px-4 py-3 w-48"> {t('auto.refCustomer', 'Ref / Customer')} </th>
                    <th className="px-4 py-3 w-64"> {t('auto.description', 'Description')} </th>
                    <th className="px-4 py-3 w-32 text-right"> {t('auto.amount', 'Amount')} </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {transactions.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground"> {t('auto.noTransactionsRecordedForThisD', 'No transactions recorded for this day.')} </td>
                    </tr>
                  ) : (
                    transactions.map((tx, idx) => (
                      <tr key={idx} className="hover:bg-muted/30">
                        <td className="px-4 py-3 whitespace-nowrap text-xs">
                          {formatDateTime(tx.time).split(', ')[1]}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            tx.module === 'CAPITAL' ? 'bg-blue-100 text-blue-800' :
                            tx.module === 'LOAN' ? 'bg-amber-100 text-amber-800' :
                            'bg-emerald-100 text-emerald-800'
                          }`}>
                            {tx.module}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-xs font-medium">
                          {tx.transaction_type}
                        </td>
                        <td className="px-4 py-3 text-xs max-w-0 overflow-hidden">
                          <div className="font-medium">{tx.reference_number || '-'}</div>
                          {(tx.full_name || (tx as any).customer_name) && <div className="text-muted-foreground"><TruncatedText text={tx.full_name || formatCustomerName(tx as any)} /></div>}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground max-w-0 overflow-hidden">
                          <TruncatedText text={tx.description} />
                        </td>
                        <td className={`px-4 py-3 whitespace-nowrap text-xs font-bold text-right ${
                          (tx.transaction_type === 'ADDITION' || tx.transaction_type === 'COLLECTION') ? 'text-emerald-600' : 'text-rose-600'
                        }`}>
                          {(tx.transaction_type === 'ADDITION' || tx.transaction_type === 'COLLECTION') ? '+' : '-'}{formatCurrency(tx.amount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Verification Details */}
          <div>
            <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wider flex items-center mb-4">
              <CheckCircle2 className="w-4 h-4 mr-2" /> {t('auto.verificationDetails', 'Verification Details')} </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-lg border border-border space-y-3 text-sm">
                <div className="flex justify-between border-b border-border/50 pb-2">
                  <span className="text-muted-foreground"> {t('auto.generatedBy', 'Generated By:')} </span>
                  <span className="font-medium text-foreground">{record.generated_by_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground"> {t('auto.generatedOn', 'Generated On:')} </span>
                  <span className="font-medium text-foreground">{formatDateTime(record.generated_at)}</span>
                </div>
              </div>
              
              <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-lg border border-border space-y-3 text-sm">
                <div className="flex justify-between border-b border-border/50 pb-2">
                  <span className="text-muted-foreground"> {t('auto.verifiedBy', 'Verified By:')} </span>
                  <span className="font-medium text-foreground">{record.verified_by_name || '-'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground"> {t('auto.verifiedOn', 'Verified On:')} </span>
                  <span className="font-medium text-foreground">{record.verified_at ? formatDateTime(record.verified_at) : '-'}</span>
                </div>
              </div>
            </div>
          </div>
          
        </div>
        </div>
      </PrintableDocument>
    </div>
  );
}
