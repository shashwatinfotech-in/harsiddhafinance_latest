import React, { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { 
  getRokadMelSummary, 
  getRokadMelTransactions, 
  generateDailySummary, 
  verifyRokadMel 
} from '@/services/rokadmel.service';
import type { RokadMelResponse, DailyTransactionResponse } from '@/contracts/rokadmel.contract';
import { toast } from 'sonner';
import { FileText, CheckCircle, Search, FileDown, Printer, AlertTriangle, IndianRupee, RefreshCw, Calendar } from 'lucide-react';
import { assertAllowedDate, getMaxAllowedDate } from '@/utils/dateValidation';
import { getSelectedFYDates } from '@/utils/format';
import { RokadMelCards } from './components/RokadMelCards';
import { RokadMelLedger } from './components/RokadMelLedger';
import { RokadMelDrawer } from './components/RokadMelDrawer';
import { RokadMelStatement } from './components/RokadMelStatement';

export function RokadMelPage() {
  const { t } = useTranslation();
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);
  
  const [summary, setSummary] = useState<RokadMelResponse | null>(null);
  const [transactions, setTransactions] = useState<DailyTransactionResponse[]>([]);
  
  const [isSummaryLoading, setIsSummaryLoading] = useState(false);
  const [isTransactionsLoading, setIsTransactionsLoading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  
  const [summaryError, setSummaryError] = useState<string | undefined>();
  const [transactionsError, setTransactionsError] = useState<string | undefined>();

  const [selectedTransaction, setSelectedTransaction] = useState<DailyTransactionResponse | null>(null);
  const [isStatementOpen, setIsStatementOpen] = useState(false);

  // Business Date Consistency Verification
  const validateDateConsistency = useCallback((fetchedDate: string, requestDate: string) => {
    if (fetchedDate !== requestDate) {
      console.warn(`Date mismatch: Expected ${requestDate}, got ${fetchedDate}`);
      return false;
    }
    return true;
  }, []);

  const fetchData = useCallback(async () => {
    if (!selectedDate) return;
    const { endDate } = getSelectedFYDates();
    if (!assertAllowedDate(selectedDate, t, false, endDate)) return;

    setIsSummaryLoading(true);
    setSummaryError(undefined);
    setSummary(null);

    try {
      const summaryData = await getRokadMelSummary(selectedDate);
      if (validateDateConsistency(summaryData.business_date, selectedDate)) {
        setSummary(summaryData);
      } else {
        setSummaryError('Received data for a different date.');
      }
    } catch (error: any) {
      if (error.response?.status === 404) {
        setSummary(null); // No records yet
      } else {
        setSummaryError(error.message || 'Failed to load summary');
      }
    } finally {
      setIsSummaryLoading(false);
    }

    setIsTransactionsLoading(true);
    setTransactionsError(undefined);
    setTransactions([]);

    try {
      const txsData = await getRokadMelTransactions(selectedDate);
      setTransactions(txsData);
    } catch (error: any) {
      setTransactionsError(error.message || 'Failed to load transactions');
    } finally {
      setIsTransactionsLoading(false);
    }
  }, [selectedDate, validateDateConsistency]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleGenerate = async () => {
    const { endDate } = getSelectedFYDates();
    if (!assertAllowedDate(selectedDate, t, false, endDate)) return;
    setIsGenerating(true);
    try {
      const result = await generateDailySummary({ business_date: selectedDate });
      toast.success(t('messages.generationSuccess', 'Report generated successfully'));
      if (validateDateConsistency(result.business_date, selectedDate)) {
        setSummary(result);
        fetchData(); // Refresh transactions as well
      }
    } catch (error: any) {
      toast.error(error.response?.data?.detail || t('common.error'));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleVerify = async () => {
    if (!summary) return;
    setIsVerifying(true);
    try {
      const result = await verifyRokadMel(selectedDate);
      toast.success(t('common.success', 'Success'));
      setSummary(result);
    } catch (error: any) {
      toast.error(error.response?.data?.detail || t('common.error'));
    } finally {
      setIsVerifying(false);
    }
  };

  const isVerified = summary?.status === 'VERIFIED';

  return (
    <div className="space-y-6 animate-fade-in max-w-7xl mx-auto pb-10">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-3">
            {t('rokadMel.title', 'Rokad Mel')}
            {isVerified && (
              <span className="px-2.5 py-1 text-xs font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 rounded-full flex items-center">
                <CheckCircle className="w-3 h-3 mr-1" />
                {t('rokadMel.alreadyVerified', 'Verified')}
              </span>
            )}
          </h1>
          <p className="text-muted-foreground text-sm mt-1">{t('rokadMel.subtitle', 'Daily Cash Reconciliation')}</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          {/* Date Picker */}
          <div className="flex items-center bg-card border border-input rounded-md px-3 py-2 flex-grow md:flex-grow-0">
            <Calendar className="w-4 h-4 text-muted-foreground mr-2" />
            <input 
              type="date"
              max={getMaxAllowedDate(getSelectedFYDates().endDate)}
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent text-sm focus:outline-none w-full"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex gap-2 w-full md:w-auto">
            {summary && (
              <button 
                onClick={() => setIsStatementOpen(true)}
                className="flex-1 md:flex-none flex items-center justify-center px-4 py-2 bg-secondary text-secondary-foreground rounded-md shadow-sm hover:bg-secondary/80 transition-colors"
              >
                <FileText className="w-4 h-4 mr-2" />
                {t('rokadMel.officialStatement', 'Statement')}
              </button>
            )}

            {!isVerified && (
              <button 
                onClick={handleGenerate}
                disabled={isGenerating || isSummaryLoading}
                className="flex-1 md:flex-none flex items-center justify-center px-4 py-2 bg-primary text-primary-foreground rounded-md shadow-sm hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${isGenerating ? 'animate-spin' : ''}`} />
                {t('rokadMel.generateSummary', 'Generate')}
              </button>
            )}

            {summary && !isVerified && (
              <button 
                onClick={handleVerify}
                disabled={isVerifying}
                className="flex-1 md:flex-none flex items-center justify-center px-4 py-2 bg-emerald-600 text-white rounded-md shadow-sm hover:bg-emerald-700 transition-colors disabled:opacity-50"
              >
                <CheckCircle className={`w-4 h-4 mr-2 ${isVerifying ? 'animate-pulse' : ''}`} />
                {t('rokadMel.verificationLock', 'Verify & Lock')}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="space-y-6">
        
        {/* KPI Cards */}
        {isSummaryLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="bg-card border border-border p-5 rounded-xl h-24 animate-pulse"></div>
            ))}
          </div>
        ) : summaryError ? (
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 text-center text-rose-800">
            {summaryError}
          </div>
        ) : summary ? (
          <RokadMelCards summary={summary} />
        ) : (
          <div className="bg-muted/30 border border-border border-dashed rounded-xl p-12 text-center">
            <h3 className="text-lg font-medium text-foreground mb-2">
              {t('rokadMel.noRecords', 'No records for this date')}
            </h3>
            <p className="text-muted-foreground">
              Click Generate to calculate the daily summary.
            </p>
          </div>
        )}

        {/* Transaction Ledger */}
        <RokadMelLedger 
          transactions={transactions} 
          isLoading={isTransactionsLoading} 
          error={transactionsError}
          onSelectTransaction={setSelectedTransaction}
        />
      </div>

      {/* Modals & Drawers */}
      <RokadMelDrawer 
        transaction={selectedTransaction} 
        isOpen={!!selectedTransaction} 
        onClose={() => setSelectedTransaction(null)} 
      />

      <RokadMelStatement 
        summary={summary}
        transactions={transactions}
        isOpen={isStatementOpen}
        onClose={() => setIsStatementOpen(false)}
      />

    </div>
  );
}

