import React from 'react';
import { useTranslation } from 'react-i18next';

interface ReportHeaderProps {
  title: string;
}

export const ReportHeader: React.FC<ReportHeaderProps> = ({ title }) => {
  const { t } = useTranslation();
  return (
    <header className="text-center mb-6 pb-4 border-b border-gray-300 print:border-gray-800 print:mb-4">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 uppercase tracking-wide print:text-black"> 
          {t('auto.harsiddhaFinance', 'HARSIDDHA FINANCE')} 
        </h1>
        <p className="text-sm text-gray-600 tracking-wider uppercase mt-1 print:text-gray-800"> 
          {t('auto.financialManagementSystem', 'Financial Management System')} 
        </p>
      </div>
      <div className="mt-6 print:mt-4">
        <h2 className="text-xl font-semibold text-gray-800 uppercase print:text-black">{title}</h2>
      </div>
    </header>
  );
};
