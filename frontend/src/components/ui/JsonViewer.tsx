import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface JsonViewerProps {
  data: any;
  defaultExpanded?: boolean;
}

export function JsonViewer({ data, defaultExpanded = true }: JsonViewerProps) {
  const { t } = useTranslation();
  if (data === null || data === undefined) {
    return <span className="text-gray-400 italic"> {t('auto.null', 'null')} </span>;
  }

  if (typeof data !== 'object') {
    const isNumber = typeof data === 'number';
    const isBoolean = typeof data === 'boolean';
    const colorClass = isNumber ? 'text-blue-600' : isBoolean ? 'text-purple-600' : 'text-green-600';
    const displayValue = typeof data === 'string' ? `"${data}"` : String(data);
    return <span className={`${colorClass} break-all`}>{displayValue}</span>;
  }

  const isArray = Array.isArray(data);
  const keys = Object.keys(data);
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  if (keys.length === 0) {
    return <span className="text-gray-500">{isArray ? '[]' : '{}'}</span>;
  }

  return (
    <div className="font-mono text-xs md:text-sm">
      <div 
        className="flex items-center cursor-pointer text-gray-500 hover:text-gray-800"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        {isExpanded ? <ChevronDown className="w-4 h-4 mr-1" /> : <ChevronRight className="w-4 h-4 mr-1" />}
        <span>{isArray ? '[' : '{'}</span>
        {!isExpanded && <span className="mx-1">...</span>}
        {!isExpanded && <span>{isArray ? ']' : '}'}</span>}
        <span className="ml-2 text-xs text-gray-400">({keys.length} items)</span>
      </div>
      
      {isExpanded && (
        <div className="pl-6 border-l border-gray-200 ml-2 mt-1">
          {keys.map((key, index) => (
            <div key={key} className="my-1 flex items-start">
              {!isArray && (
                <span className="text-gray-700 mr-2 shrink-0">
                  <span className="text-pink-600">"{key}"</span>:
                </span>
              )}
              <div className="flex-1 min-w-0">
                <JsonViewer data={data[key as keyof typeof data]} defaultExpanded={false} />
                {index < keys.length - 1 && <span className="text-gray-500">,</span>}
              </div>
            </div>
          ))}
        </div>
      )}
      
      {isExpanded && (
        <div className="text-gray-500 mt-1 ml-1">
          {isArray ? ']' : '}'}
        </div>
      )}
    </div>
  );
}
