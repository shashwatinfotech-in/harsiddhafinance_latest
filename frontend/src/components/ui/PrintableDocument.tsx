import React, { ReactNode } from 'react';

interface PrintableDocumentProps {
  id: string;
  children: ReactNode;
  className?: string;
}

/**
 * Reusable wrapper for printable/exportable documents.
 * Ensures the target has the correct ID and the global `.print-document` class.
 */
export function PrintableDocument({ id, children, className = '' }: PrintableDocumentProps) {
  return (
    <div id={id} className={`print-document ${className}`}>
      {children}
    </div>
  );
}
