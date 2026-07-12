import React from 'react';
import { useTranslation } from 'react-i18next';

export interface ReportFilter {
  label: string;
  value: string;
}

interface ReportFiltersProps {
  filters: ReportFilter[];
}

export const ReportFilters: React.FC<ReportFiltersProps> = ({ filters }) => {
  const { t } = useTranslation();
  if (!filters || filters.length === 0) return null;

  return (
    <section className="report-filters break-inside-avoid">
      <h3 className="report-section-label"> {t('auto.appliedFilters', 'Applied Filters')} </h3>
      <div className="report-filter-grid">
        {filters.map((filter, index) => (
          <div key={index} className="report-filter-item">
            <span className="report-filter-label">{filter.label}</span>
            <span className="report-filter-value">{filter.value}</span>
          </div>
        ))}
      </div>
    </section>
  );
};
