import React from 'react';
import { FileSearch, AlertTriangle, ShieldAlert, XCircle } from 'lucide-react';

export type EmptyStateType = 'idle' | 'empty' | 'error' | 'forbidden' | 'validation';

interface ReportEmptyStateProps {
  type?: EmptyStateType;
  message?: string;
  subMessage?: string;
  onRetry?: () => void;
}

export const ReportEmptyState: React.FC<ReportEmptyStateProps> = ({ 
  type = 'idle',
  message, 
  subMessage,
  onRetry
}) => {
  let Icon = FileSearch;
  let colorClass = "text-gray-400";
  let defaultMessage = "Select filters and click Generate";
  let defaultSubMessage = "to preview the report.";
  
  if (type === 'error') {
    Icon = AlertTriangle;
    colorClass = "text-rose-500";
    defaultMessage = "Failed to load report";
    defaultSubMessage = "An error occurred while communicating with the server.";
  } else if (type === 'forbidden') {
    Icon = ShieldAlert;
    colorClass = "text-amber-500";
    defaultMessage = "Permission Denied";
    defaultSubMessage = "You do not have permission to view or generate this report.";
  } else if (type === 'validation') {
    Icon = XCircle;
    colorClass = "text-orange-500";
    defaultMessage = "Invalid Report Data";
    defaultSubMessage = "The report data received from the server is incomplete or malformed.";
  } else if (type === 'empty') {
    Icon = FileSearch;
    colorClass = "text-gray-400";
    defaultMessage = "No records found";
    defaultSubMessage = "There is no data available for the selected filters.";
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-[400px] border-2 border-dashed border-gray-300 rounded-lg p-12 text-center bg-gray-50/50 print:hidden animate-in fade-in">
      <Icon className={`w-16 h-16 mb-4 ${colorClass}`} />
      <h3 className="text-lg font-bold text-gray-700">{message || defaultMessage}</h3>
      <p className="text-gray-500 mt-2">{subMessage || defaultSubMessage}</p>
      {onRetry && (
        <button 
          onClick={onRetry}
          className="mt-6 px-4 py-2 bg-secondary text-secondary-foreground font-semibold rounded-md hover:bg-secondary/80 transition-all border shadow-sm"
        >
          Try Again
        </button>
      )}
    </div>
  );
};
