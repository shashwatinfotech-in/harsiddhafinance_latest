import React from 'react';
import { useTranslation } from 'react-i18next';
import { 
  Wallet, 
  ArrowUpRight, 
  ArrowDownLeft, 
  PiggyBank, 
  Landmark 
} from 'lucide-react';
import type { RokadMelResponse } from '@/contracts/rokadmel.contract';
import { formatCurrency } from '@/utils/format';

interface RokadMelCardsProps {
  summary: RokadMelResponse;
}

export function RokadMelCards({ summary }: RokadMelCardsProps) {
  const { t } = useTranslation();

  const cards = [
    {
      title: t('rokadMel.openingBalance', 'Opening Balance'),
      value: summary.opening_balance,
      icon: Wallet,
      color: 'text-blue-600',
      bgColor: 'bg-blue-100 dark:bg-blue-900/30'
    },
    {
      title: t('rokadMel.capitalAdded', 'Capital Added'),
      value: summary.capital_added,
      icon: ArrowUpRight,
      color: 'text-emerald-600',
      bgColor: 'bg-emerald-100 dark:bg-emerald-900/30'
    },
    {
      title: t('rokadMel.collectionsReceived', 'Collections Received'),
      value: summary.loan_collection,
      icon: ArrowUpRight,
      color: 'text-emerald-600',
      bgColor: 'bg-emerald-100 dark:bg-emerald-900/30'
    },
    {
      title: t('rokadMel.loanDisbursed', 'Loan Disbursed'),
      value: summary.loan_disbursed,
      icon: ArrowDownLeft,
      color: 'text-rose-600',
      bgColor: 'bg-rose-100 dark:bg-rose-900/30'
    },
    {
      title: t('rokadMel.capitalRemoved', 'Capital Removed'),
      value: summary.capital_removed,
      icon: ArrowDownLeft,
      color: 'text-rose-600',
      bgColor: 'bg-rose-100 dark:bg-rose-900/30'
    },
    {
      title: t('rokadMel.closingBalance', 'Closing Balance'),
      value: summary.closing_balance,
      icon: Landmark,
      color: 'text-primary',
      bgColor: 'bg-primary/10'
    }
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {cards.map((card, index) => {
        const Icon = card.icon;
        return (
          <div 
            key={index} 
            className="bg-card border border-border p-5 rounded-xl shadow-sm flex items-center transition-all hover:shadow-md"
          >
            <div className={`p-3 rounded-lg ${card.bgColor} mr-4`}>
              <Icon className={`w-6 h-6 ${card.color}`} />
            </div>
            <div>
              <p className="text-sm text-muted-foreground font-medium mb-1">
                {card.title}
              </p>
              <h3 className="text-2xl font-bold text-foreground">
                {formatCurrency(card.value)}
              </h3>
            </div>
          </div>
        );
      })}
    </div>
  );
}
