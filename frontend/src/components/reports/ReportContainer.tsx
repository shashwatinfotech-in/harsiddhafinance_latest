import React from 'react';

interface ReportContainerProps {
  children: React.ReactNode;
  isLandscape?: boolean;
}

export const ReportContainer: React.FC<ReportContainerProps> = ({ children, isLandscape = false }) => {
  const containerClass = isLandscape 
    ? 'w-max min-w-[297mm] min-h-[210mm] print:min-w-0 print:w-full'
    : 'w-[210mm] min-h-[297mm] print:w-full';

  return (
    <div className={`${containerClass} mx-auto bg-white rounded-md shadow-lg print:min-h-0 print:m-0 print:shadow-none print:rounded-none`}>
      <article className="text-black print:text-black">
        <div className="p-8 print:p-0">
        {children}
        </div>
      </article>
    </div>
  );
};
