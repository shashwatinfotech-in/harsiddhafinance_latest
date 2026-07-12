import React from 'react';
import { useTranslation } from 'react-i18next';

export interface ReportMetadataItem {
  label: string;
  value: React.ReactNode;
}

export interface ReportMetadataProps {
  items: ReportMetadataItem[];
}

export const ReportMetadata: React.FC<ReportMetadataProps> = ({ items }) => {
  const { t } = useTranslation();
  const metadata = items.filter(
    (item) => item.value !== undefined && item.value !== null && item.value !== ''
  );

  return (
    <section className="mb-6 p-4 border border-gray-300 print:border-gray-800 bg-gray-50 print:bg-transparent rounded-sm text-sm break-inside-avoid">
      <div className="grid grid-cols-2 gap-x-8 gap-y-2">
        {metadata.map((item, index) => (
          <div key={index} className="flex border-b border-dashed border-gray-200 print:border-gray-300 pb-1">
            <span className="font-semibold text-gray-700 print:text-black w-[40%]">{item.label}</span>
            <span className="text-gray-900 print:text-black font-medium">{item.value}</span>
          </div>
        ))}
      </div>
    </section>
  );
};
