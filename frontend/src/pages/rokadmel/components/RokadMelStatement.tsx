import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { 
  X, 
  Printer, 
  Download, 
  Building, 
  CheckCircle2, 
  FileText, 
  Clock, 
  PieChart 
} from 'lucide-react';
import { toast } from 'sonner';
import type { RokadMelResponse, DailyTransactionResponse } from '@/contracts/rokadmel.contract';
import { formatCurrency, formatDate, formatDateTime } from '@/utils/format';
import { printElement } from '@/utils/print';
import { exportElementToPDF } from '@/utils/exportPdf';
import { PrintableDocument } from '@/components/ui/PrintableDocument';
import { TruncatedText } from '@/components/ui/TruncatedText';
import { useTransactionMapping } from './transactionMapping';

interface RokadMelStatementProps {
  summary: RokadMelResponse | null;
  transactions: DailyTransactionResponse[];
  isOpen: boolean;
  onClose: () => void;
}

export function RokadMelStatement({ summary, transactions, isOpen, onClose }: RokadMelStatementProps) {
  const { t } = useTranslation();
  const { getTranslatedLabel } = useTransactionMapping();
  const [isExporting, setIsExporting] = useState(false);

  if (!isOpen || !summary) return null;

  const handlePrint = () => {
    printElement('rokad-mel-print', `Rokad_Mel_${summary.business_date}`);
  };

  const handleExportPDF = async () => {
    setIsExporting(true);
    try {
      await exportElementToPDF({
        elementId: 'rokad-mel-print',
        filename: `Rokad_Mel_${summary.business_date}.pdf`
      });
      toast.success(t('reports.downloadSuccess', 'Report downloaded successfully'));
    } catch (error: any) {
      console.error("PDF Export Error:", error);
      toast.error(`Failed to generate PDF: ${error.message || 'Unknown error'}`);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-background rounded-xl shadow-2xl w-full max-w-5xl max-h-[95vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header Actions */}
        <div className="p-4 border-b border-border flex justify-between items-center bg-muted/30">
          <div>
            <h2 className="text-xl font-bold text-foreground">{t('rokadMel.officialStatement', 'Official Statement')}</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Rokad Mel #{summary.rokad_id} • {formatDate(summary.business_date)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={handlePrint}
              disabled={isExporting}
              className="inline-flex items-center px-4 py-2 bg-secondary text-secondary-foreground font-medium rounded-md hover:bg-secondary/80 transition-colors disabled:opacity-50"
            >
              <Printer className="w-4 h-4 mr-2" />
              {t('reports.print', 'Print')}
            </button>
            <button 
              onClick={handleExportPDF}
              disabled={isExporting}
              className="inline-flex items-center px-4 py-2 bg-primary text-primary-foreground font-medium rounded-md hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {isExporting ? (
                <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin mr-2" />
              ) : (
                <Download className="w-4 h-4 mr-2" />
              )}
              {t('reports.pdf', 'Export PDF')}
            </button>
            <button 
              onClick={onClose}
              className="p-2 ml-2 hover:bg-muted rounded-full transition-colors"
            >
              <X className="w-5 h-5 text-muted-foreground" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto bg-muted/10 p-6">
          <PrintableDocument id="rokad-mel-print">
            <div className="bg-card rounded-xl shadow-sm border border-border overflow-hidden">
            
            {/* Company Header */}
            <div className="bg-muted/30 p-8 border-b border-border flex justify-between items-start">
              <div className="flex items-center">
                <div className="w-14 h-14 bg-primary rounded-lg flex items-center justify-center mr-4 shadow-sm">
                  <Building className="w-7 h-7 text-primary-foreground" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-foreground tracking-tight">{t('app.name', 'Harsiddha Finance')}</h2>
                  <p className="text-sm text-muted-foreground mt-1">{t('rokadMel.subtitle', 'Daily Cash Reconciliation')}</p>
                </div>
              </div>
              <div className="text-right space-y-1 bg-background p-4 rounded-lg border border-border shadow-sm">
                <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">{t('rokadMel.businessDate', 'Business Date')}</p>
                <p className="text-xl font-bold text-primary">{formatDate(summary.business_date)}</p>
              </div>
            </div>

            <div className="p-8 space-y-8">
              
              {/* Daily Financial Summary */}
              <div>
                <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wider flex items-center mb-4">
                  <PieChart className="w-4 h-4 mr-2" /> 
                  {t('rokadMel.title', 'Rokad Mel')} Summary
                </h3>
                
                <div className="border border-border rounded-lg overflow-hidden">
                  <table className="w-full text-sm text-left">
                    <tbody className="divide-y divide-border">
                      <tr className="bg-muted/30">
                        <td className="px-6 py-4 font-semibold text-foreground w-1/2">{t('rokadMel.openingBalance', 'Opening Balance')}</td>
                        <td className="px-6 py-4 text-right font-bold text-lg">{formatCurrency(summary.opening_balance)}</td>
                      </tr>
                      <tr>
                        <td className="px-6 py-4 font-medium text-muted-foreground">{t('rokadMel.capitalAdded', 'Capital Added')}</td>
                        <td className="px-6 py-4 text-right font-semibold text-emerald-600">+{formatCurrency(summary.capital_added)}</td>
                      </tr>
                      <tr>
                        <td className="px-6 py-4 font-medium text-muted-foreground">{t('rokadMel.collectionsReceived', 'Collections Received')}</td>
                        <td className="px-6 py-4 text-right font-semibold text-emerald-600">+{formatCurrency(summary.loan_collection)}</td>
                      </tr>
                      <tr>
                        <td className="px-6 py-4 font-medium text-muted-foreground">{t('rokadMel.capitalRemoved', 'Capital Removed')}</td>
                        <td className="px-6 py-4 text-right font-semibold text-rose-600">-{formatCurrency(summary.capital_removed)}</td>
                      </tr>
                      <tr>
                        <td className="px-6 py-4 font-medium text-muted-foreground">{t('rokadMel.loanDisbursed', 'Loan Disbursed')}</td>
                        <td className="px-6 py-4 text-right font-semibold text-rose-600">-{formatCurrency(summary.loan_disbursed)}</td>
                      </tr>
                      <tr className="bg-primary/5 border-t-2 border-primary/20">
                        <td className="px-6 py-5 font-bold text-primary uppercase tracking-wider">{t('rokadMel.closingBalance', 'Closing Balance')}</td>
                        <td className="px-6 py-5 text-right font-black text-2xl text-primary">{formatCurrency(summary.closing_balance)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Transaction Breakdown */}
              <div>
                <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wider flex items-center mb-4">
                  <FileText className="w-4 h-4 mr-2" />
                  {t('rokadMel.transactionLedger', 'Transaction Ledger')}
                </h3>
                
                <div className="border border-border rounded-lg overflow-x-auto">
                  <table className="w-full text-sm text-left table-fixed" style={{ minWidth: '800px' }}>
                    <thead>
                      <tr className="bg-muted/50 border-b border-border text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        <th className="px-4 py-3 w-32">{t('audit.dateTime', 'Date Time')}</th>
                        <th className="px-4 py-3 w-32">{t('rokadMel.module', 'Module')}</th>
                        <th className="px-4 py-3 w-40">{t('rokadMel.type', 'Type')}</th>
                        <th className="px-4 py-3 w-48">{t('payments.referenceNumber', 'Reference')} / {t('dashboard.tables.customer', 'Customer')}</th>
                        <th className="px-4 py-3 w-64">{t('rokadMel.description', 'Description')}</th>
                        <th className="px-4 py-3 w-32 text-right">{t('common.amount', 'Amount')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {transactions.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                            {t('rokadMel.noRecords', 'No records for this date')}
                          </td>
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
                              {getTranslatedLabel(tx.transaction_type)}
                            </td>
                            <td className="px-4 py-3 text-xs max-w-0 overflow-hidden">
                              <div className="font-medium">{tx.reference_number || '-'}</div>
                              {tx.full_name && <div className="text-muted-foreground"><TruncatedText text={tx.full_name} /></div>}
                            </td>
                            <td className="px-4 py-3 text-xs text-muted-foreground max-w-0 overflow-hidden">
                              <TruncatedText text={tx.description} />
                            </td>
                            <td className={`px-4 py-3 whitespace-nowrap text-xs font-bold text-right ${
                              (tx.transaction_type === 'ADDITION' || tx.transaction_type === 'COLLECTION' || tx.transaction_type.includes('ADD') || tx.transaction_type.includes('COLLECT')) ? 'text-emerald-600' : 'text-rose-600'
                            }`}>
                              {(tx.transaction_type === 'ADDITION' || tx.transaction_type === 'COLLECTION' || tx.transaction_type.includes('ADD') || tx.transaction_type.includes('COLLECT')) ? '+' : '-'}{formatCurrency(tx.amount)}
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
                  <CheckCircle2 className="w-4 h-4 mr-2" />
                  Verification Details
                </h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-muted/30 p-4 rounded-lg border border-border space-y-3 text-sm">
                    <div className="flex justify-between border-b border-border/50 pb-2">
                      <span className="text-muted-foreground">Generated By:</span>
                      <span className="font-medium text-foreground">{summary.generated_by_name || '-'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{t('rokadMel.generatedAt', 'Generated At')}:</span>
                      <span className="font-medium text-foreground">{formatDateTime(summary.generated_at)}</span>
                    </div>
                  </div>
                  
                  <div className="bg-muted/30 p-4 rounded-lg border border-border space-y-3 text-sm">
                    <div className="flex justify-between border-b border-border/50 pb-2">
                      <span className="text-muted-foreground">{t('rokadMel.verifiedBy', 'Verified By')}:</span>
                      <span className="font-medium text-foreground">{summary.verified_by_name || '-'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{t('rokadMel.verifiedAt', 'Verified At')}:</span>
                      <span className="font-medium text-foreground">{summary.verified_at ? formatDateTime(summary.verified_at) : '-'}</span>
                    </div>
                  </div>
                </div>
              </div>
              
            </div>
            </div>
          </PrintableDocument>
        </div>
      </div>
    </div>
  );
}
