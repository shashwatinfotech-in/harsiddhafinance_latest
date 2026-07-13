import React from 'react';
import { useTranslation } from 'react-i18next';

interface ReportFooterProps {
  generatedOn: string;
  generatedTime?: string;
}

export const ReportFooter: React.FC<ReportFooterProps> = ({ generatedOn, generatedTime }) => {
  const { t } = useTranslation();
  return (
    <footer className="mt-8 pt-4 border-t border-gray-300 print:border-gray-800 text-xs text-gray-500 print:text-black flex flex-col gap-2">
      <div className="flex justify-between items-center">
        <span>{t('reports.footer.generatedFrom', 'Generated from Harsiddha Finance')}</span>
        <span className="font-semibold">{t('reports.footer.confidential', 'Confidential')}</span>
        <span>{t('reports.footer.systemGenerated', 'System Generated Report')}</span>
      </div>
      <div className="flex justify-between items-center">
        <span>{t('reports.footer.timestamp', 'Timestamp')}: {generatedOn} {generatedTime}</span>
        <span className="font-semibold">{t('reports.footer.authorized', 'Authorized Financial Statement')}</span>
        <span className="print:block hidden">{t('reports.footer.pageOf', 'Page ')} <span className="pageNumber"></span> {t('reports.footer.of', 'of')} <span className="totalPages"></span></span>
      </div>
    </footer>
  );
};
