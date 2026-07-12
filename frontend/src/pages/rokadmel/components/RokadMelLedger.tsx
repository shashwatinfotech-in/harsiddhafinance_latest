import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Search, AlertCircle, FileText, ChevronRight } from 'lucide-react';
import type { DailyTransactionResponse } from '@/contracts/rokadmel.contract';
import { formatCurrency, formatDateTime } from '@/utils/format';
import { useTransactionMapping } from './transactionMapping';

interface RokadMelLedgerProps {
  transactions: DailyTransactionResponse[];
  isLoading: boolean;
  onSelectTransaction: (tx: DailyTransactionResponse) => void;
  error?: string;
}

export function RokadMelLedger({ 
  transactions, 
  isLoading, 
  onSelectTransaction,
  error 
}: RokadMelLedgerProps) {
  const { t } = useTranslation();
  const { getMapping, getTranslatedLabel } = useTransactionMapping();
  const [searchTerm, setSearchTerm] = useState('');

  const filteredTransactions = transactions.filter(tx => {
    const searchLower = searchTerm.toLowerCase();
    return (
      tx.reference_number?.toLowerCase().includes(searchLower) ||
      tx.full_name?.toLowerCase().includes(searchLower) ||
      tx.first_name?.toLowerCase().includes(searchLower) ||
      tx.last_name?.toLowerCase().includes(searchLower) ||
      tx.description.toLowerCase().includes(searchLower)
    );
  });

  if (error) {
    return (
      <div className="bg-rose-50 border border-rose-200 rounded-xl p-8 flex flex-col items-center justify-center text-center">
        <AlertCircle className="w-10 h-10 text-rose-500 mb-4" />
        <h3 className="text-lg font-semibold text-rose-800">{t('rokadMel.errors.loadFailed', 'Transactions failed to load.')}</h3>
        <p className="text-sm text-rose-600 mt-2">{error}</p>
      </div>
    );
  }

  return (
    <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden flex flex-col">
      <div className="p-4 border-b border-border flex flex-col sm:flex-row justify-between items-center gap-4">
        <h2 className="text-lg font-semibold flex items-center">
          <FileText className="w-5 h-5 mr-2 text-muted-foreground" />
          {t('rokadMel.transactionLedger', 'Transaction Ledger')}
        </h2>
        
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder={t('rokadMel.searchPlaceholder', 'Search by Name, Code, Reference...')}
            className="w-full pl-9 pr-4 py-2 bg-background border border-border rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="overflow-x-auto min-h-[300px]">
        <table className="w-full text-sm text-left whitespace-nowrap">
          <thead className="bg-muted/50 border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-6 py-4 font-semibold">{t('rokadMel.generatedAt', 'Time')}</th>
              <th className="px-6 py-4 font-semibold">{t('rokadMel.type', 'Type')}</th>
              <th className="px-6 py-4 font-semibold">{t('rokadMel.description', 'Description')}</th>
              <th className="px-6 py-4 font-semibold text-right">{t('common.amount', 'Amount')}</th>
              <th className="px-6 py-4"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading ? (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center">
                  <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                  <p className="text-muted-foreground">{t('common.loading', 'Loading...')}</p>
                </td>
              </tr>
            ) : filteredTransactions.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center">
                  <p className="text-muted-foreground">
                    {searchTerm 
                      ? t('common.noData', 'No data available') 
                      : t('rokadMel.noRecords', 'No records for this date')}
                  </p>
                </td>
              </tr>
            ) : (
              filteredTransactions.map((tx, idx) => {
                const mapping = getMapping(tx.transaction_type);
                const Icon = mapping.icon;
                
                return (
                  <tr 
                    key={idx} 
                    className="hover:bg-muted/30 transition-colors cursor-pointer group"
                    onClick={() => onSelectTransaction(tx)}
                  >
                    <td className="px-6 py-4 text-muted-foreground">
                      {formatDateTime(tx.time).split(', ')[1]}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center">
                        <span className={`p-1.5 rounded-md ${mapping.badgeColor} ${mapping.textColor} mr-2`}>
                          <Icon className="w-4 h-4" />
                        </span>
                        <div>
                          <p className="font-medium">{getTranslatedLabel(tx.transaction_type)}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">{tx.module}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <p className="font-medium text-foreground max-w-xs truncate">
                        {tx.full_name || [tx.first_name, tx.last_name].filter(Boolean).join(' ') || tx.reference_number || '-'}
                      </p>
                      <p className="text-xs text-muted-foreground max-w-xs truncate mt-0.5">
                        {tx.description}
                      </p>
                    </td>
                    <td className={`px-6 py-4 font-bold text-right ${mapping.direction === 'CREDIT' ? 'text-emerald-600' : mapping.direction === 'DEBIT' ? 'text-rose-600' : 'text-foreground'}`}>
                      {mapping.direction === 'CREDIT' ? '+' : mapping.direction === 'DEBIT' ? '-' : ''}{formatCurrency(tx.amount)}
                    </td>
                    <td className="px-4 py-4 text-right">
                      <ChevronRight className="w-5 h-5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity inline-block" />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
