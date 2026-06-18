import { useTranslation } from 'react-i18next';

interface StatusBadgeProps {
  status: string;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const { t } = useTranslation();

  const getBadgeStyle = (status: string) => {
    switch (status) {
      case 'ACTIVE':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'OVERDUE':
        return 'bg-rose-100 text-rose-800 border-rose-200';
      case 'CLOSED':
        return 'bg-gray-100 text-gray-800 border-gray-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getLabel = (status: string) => {
    switch (status) {
      case 'ACTIVE': return t('loans.statuses.ACTIVE');
      case 'OVERDUE': return t('loans.statuses.OVERDUE');
      case 'CLOSED': return t('loans.statuses.CLOSED');
      default: return status;
    }
  };

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getBadgeStyle(status)}`}>
      {getLabel(status)}
    </span>
  );
}
