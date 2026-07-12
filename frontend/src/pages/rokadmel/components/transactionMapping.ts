import { useTranslation } from 'react-i18next';
import { 
  PlusCircle, 
  MinusCircle, 
  ArrowUpRight, 
  ArrowDownLeft, 
  HelpCircle,
  LucideIcon
} from 'lucide-react';

export interface TransactionMapping {
  badgeColor: string;
  textColor: string;
  direction: 'CREDIT' | 'DEBIT' | 'NEUTRAL';
  translationKey: string;
  icon: LucideIcon;
}

export const useTransactionMapping = () => {
  const { t } = useTranslation();

  const getMapping = (type: string): TransactionMapping => {
    switch (type) {
      case 'CAPITAL_ADD':
      case 'CAPITAL_ADDED':
        return {
          badgeColor: 'bg-emerald-100',
          textColor: 'text-emerald-800',
          direction: 'CREDIT',
          translationKey: 'enums.transactionType.CAPITAL_ADD',
          icon: ArrowDownLeft
        };
      case 'CAPITAL_REMOVE':
      case 'CAPITAL_WITHDRAW':
      case 'CAPITAL_WITHDRAWAL':
        return {
          badgeColor: 'bg-rose-100',
          textColor: 'text-rose-800',
          direction: 'DEBIT',
          translationKey: 'enums.transactionType.CAPITAL_REMOVE',
          icon: ArrowUpRight
        };
      case 'DISBURSEMENT':
      case 'LOAN_DISBURSEMENT':
      case 'LOAN_DISBURSAL':
        return {
          badgeColor: 'bg-rose-100',
          textColor: 'text-rose-800',
          direction: 'DEBIT',
          translationKey: 'enums.transactionType.LOAN_DISBURSEMENT',
          icon: ArrowUpRight
        };
      case 'COLLECTION':
      case 'LOAN_REPAYMENT':
      case 'LOAN_COLLECTION':
      case 'PAYMENT_COLLECTION':
        return {
          badgeColor: 'bg-emerald-100',
          textColor: 'text-emerald-800',
          direction: 'CREDIT',
          translationKey: 'enums.transactionType.LOAN_REPAYMENT',
          icon: ArrowDownLeft
        };
      case 'ADDITION':
        return {
          badgeColor: 'bg-emerald-100',
          textColor: 'text-emerald-800',
          direction: 'CREDIT',
          translationKey: 'enums.transactionType.CAPITAL_ADD',
          icon: PlusCircle
        };
      case 'DEDUCTION':
        return {
          badgeColor: 'bg-rose-100',
          textColor: 'text-rose-800',
          direction: 'DEBIT',
          translationKey: 'enums.transactionType.CAPITAL_REMOVE',
          icon: MinusCircle
        };
      case 'LOAN_CLOSE':
        return {
          badgeColor: 'bg-emerald-100',
          textColor: 'text-emerald-800',
          direction: 'CREDIT',
          translationKey: 'enums.transactionType.LOAN_CLOSE',
          icon: ArrowDownLeft
        };
      default:
        console.warn(`Unknown transaction type encountered: ${type}`);
        return {
          badgeColor: 'bg-slate-100',
          textColor: 'text-slate-800',
          direction: 'NEUTRAL',
          translationKey: 'rokadMel.unknownTransaction',
          icon: HelpCircle
        };
    }
  };

  const getTranslatedLabel = (type: string): string => {
    const mapping = getMapping(type);
    const translated = t(mapping.translationKey);
    return translated !== mapping.translationKey ? translated : t('rokadMel.unknownTransaction');
  };

  return { getMapping, getTranslatedLabel };
};
