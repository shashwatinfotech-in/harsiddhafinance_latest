import React from 'react';

export const ReportLoading: React.FC = () => {
  return (
    <div className="animate-pulse space-y-6 print:hidden">
      <div className="h-24 bg-gray-200 rounded-md"></div>
      <div className="grid grid-cols-4 gap-4">
        {[1, 2, 3, 4].map(i => <div key={i} className="h-12 bg-gray-200 rounded-md"></div>)}
      </div>
      <div className="h-16 bg-gray-200 rounded-md"></div>
      <div className="space-y-3">
        {[1, 2, 3, 4, 5, 6].map(i => <div key={i} className="h-10 bg-gray-100 rounded-md"></div>)}
      </div>
      <div className="h-32 bg-gray-200 rounded-md"></div>
    </div>
  );
};
