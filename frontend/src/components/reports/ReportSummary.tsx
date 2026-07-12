import React from 'react';
import { useTranslation } from 'react-i18next';

export interface SummaryItem {
  label: string;
  value: string | React.ReactNode;
  highlight?: boolean;
}

interface ReportSummaryProps {
  items: SummaryItem[];
}

export const ReportSummary: React.FC<ReportSummaryProps> = ({ items }) => {
  const { t } = useTranslation();
  if (!items || items.length === 0) return null;

  return (
    <section className="mb-6 break-inside-avoid">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 print:gap-2">
        {items.map((item, index) => (
          <div key={index} className={`p-4 border rounded-sm text-center print:border-gray-800 ${item.highlight ? 'bg-gray-100 print:bg-transparent border-gray-400 print:border-black' : 'bg-white border-gray-300'}`}>
            <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 print:text-black">
              {item.label}
            </div>
            <div className={`text-lg font-bold ${item.highlight ? 'text-gray-900' : 'text-gray-700'} print:text-black`}>
              {item.value}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
