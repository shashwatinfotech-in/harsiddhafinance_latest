/**
 * Utility to print a specific DOM element.
 * It adds classes to temporarily hide the rest of the application layout
 * while relying on global @media print CSS to format the document correctly.
 */
export const printElement = (elementId: string, title?: string) => {
  const element = document.getElementById(elementId);
  if (!element) {
    console.error(`Element with id ${elementId} not found for printing`);
    return;
  }

  const originalTitle = document.title;
  if (title) {
    document.title = title;
  }

  // Add specific classes to trigger @media print rules that hide non-target elements
  document.body.classList.add('is-printing-specific-element');
  element.classList.add('is-print-target');

  try {
    window.print();
  } finally {
    // Restore state
    document.body.classList.remove('is-printing-specific-element');
    element.classList.remove('is-print-target');
    document.title = originalTitle;
  }
};
