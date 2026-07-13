import React from 'react';
import { useTranslation } from 'react-i18next';
import { X, Clock, User, FileText, Activity } from 'lucide-react';
import type { DailyTransactionResponse } from '@/contracts/rokadmel.contract';
import { formatCurrency, formatDateTime } from '@/utils/format';
import { useTransactionMapping } from './transactionMapping';

interface RokadMelDrawerProps {
  transaction: DailyTransactionResponse | null;
  isOpen: boolean;
  onClose: () => void;
}

export function RokadMelDrawer({ transaction, isOpen, onClose }: RokadMelDrawerProps) {
  const { t } = useTranslation();
  const { getMapping, getTranslatedLabel } = useTransactionMapping();

  if (!isOpen || !transaction) return null;

  const mapping = getMapping(transaction.transaction_type);
  const Icon = mapping.icon;

  const fullName = transaction.full_name || [transaction.first_name, transaction.last_name].filter(Boolean).join(' ');

  return (
    <>
      <div 
        className="fixed inset-0 bg-black/40 z-40 transition-opacity"
        onClick={onClose}
      />
      
      <div className={`fixed inset-y-0 right-0 w-full sm:w-[450px] bg-background shadow-2xl border-l border-border z-50 transform transition-transform duration-300 ease-in-out ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        <div className="h-full flex flex-col">
          {/* Header */}
          <div className="px-6 py-4 border-b border-border flex justify-between items-center bg-muted/20">
            <h2 className="text-lg font-semibold text-foreground flex items-center">
              <span className={`p-2 rounded-lg ${mapping.badgeColor} ${mapping.textColor} mr-3`}>
                <Icon className="w-5 h-5" />
              </span>
              {t('rokadMel.transactionLedger', 'Transaction Details')}
            </h2>
            <button 
              onClick={onClose}
              className="p-2 hover:bg-muted rounded-full transition-colors"
            >
              <X className="w-5 h-5 text-muted-foreground" />
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-6 space-y-8">
            
            {/* Amount Section */}
            <div className="text-center bg-muted/20 p-6 rounded-xl border border-border">
              <p className="text-sm text-muted-foreground font-medium mb-1">{t('rokadMel.type', 'Transaction Type')}</p>
              <h3 className="text-xl font-bold text-foreground mb-4">{getTranslatedLabel(transaction.transaction_type)}</h3>
              
              <p className="text-sm text-muted-foreground font-medium mb-1">{t('common.amount', 'Amount')}</p>
              <p className={`text-4xl font-black ${mapping.direction === 'CREDIT' ? 'text-emerald-600' : mapping.direction === 'DEBIT' ? 'text-rose-600' : 'text-foreground'}`}>
                {mapping.direction === 'CREDIT' ? '+' : mapping.direction === 'DEBIT' ? '-' : ''}{formatCurrency(transaction.amount)}
              </p>
            </div>

            {/* Details Section */}
            <div>
              <h4 className="text-sm font-bold text-muted-foreground uppercase tracking-wider mb-4 flex items-center">
                <FileText className="w-4 h-4 mr-2" />
                {t('common.view', 'Details')}
              </h4>
              
              <div className="bg-card border border-border rounded-xl divide-y divide-border overflow-hidden text-sm">
                <div className="p-4 flex justify-between">
                  <span className="text-muted-foreground">{t('rokadMel.module', 'Module')}</span>
                  <span className="font-medium text-foreground">{transaction.module}</span>
                </div>
                
                {transaction.reference_number && (
                  <div className="p-4 flex justify-between">
                    <span className="text-muted-foreground">{t('payments.referenceNumber', 'Reference Number')}</span>
                    <span className="font-medium text-foreground">{transaction.reference_number}</span>
                  </div>
                )}
                
                {transaction.loan_number && (
                  <div className="p-4 flex justify-between">
                    <span className="text-muted-foreground">{t('loans.loanNumber', 'Loan Number')}</span>
                    <span className="font-medium text-foreground">{transaction.loan_number}</span>
                  </div>
                )}
                
                {fullName && (
                  <div className="p-4 flex justify-between items-center">
                    <span className="text-muted-foreground">{t('dashboard.tables.customer', 'Customer')}</span>
                    <div className="flex items-center text-right">
                      <User className="w-4 h-4 text-muted-foreground mr-2" />
                      <span className="font-medium text-foreground">{fullName}</span>
                    </div>
                  </div>
                )}
                
                <div className="p-4 flex justify-between items-center">
                  <span className="text-muted-foreground">{t('audit.dateTime', 'Date Time')}</span>
                  <div className="flex items-center text-right">
                    <Clock className="w-4 h-4 text-muted-foreground mr-2" />
                    <span className="font-medium text-foreground">{formatDateTime(transaction.time)}</span>
                  </div>
                </div>

                {transaction.performed_by && (
                  <div className="p-4 flex justify-between items-center bg-muted/20">
                    <span className="text-muted-foreground">{t('rokadMel.performedBy', 'Performed By')}</span>
                    <span className="font-medium text-foreground">{transaction.performed_by}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Description Section */}
            <div>
              <h4 className="text-sm font-bold text-muted-foreground uppercase tracking-wider mb-4 flex items-center">
                <Activity className="w-4 h-4 mr-2" />
                {t('rokadMel.description', 'Description')}
              </h4>
              <div className="bg-muted/30 border border-border p-4 rounded-xl text-sm leading-relaxed text-foreground">
                {transaction.description}
              </div>
            </div>

          </div>

          {/* Footer */}
          <div className="p-6 border-t border-border bg-muted/10">
            <button
              onClick={onClose}
              className="w-full py-2.5 px-4 bg-secondary text-secondary-foreground font-medium rounded-lg hover:bg-secondary/80 transition-colors"
            >
              {t('common.close', 'Close')}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
