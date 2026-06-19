import { format } from 'date-fns';

/**
 * Format number as Indian Rupee (₹)
 * Example: 150000 -> "₹1,50,000"
 */
export function formatCurrency(amount: number | undefined | null): string {
  if (amount === undefined || amount === null) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Format date to standard Indian format (DD/MM/YYYY)
 * Example: "2026-06-17" -> "17/06/2026"
 */
export function formatDate(dateString: string | undefined | null): string {
  if (!dateString) return '-';
  try {
    return format(new Date(dateString), 'dd/MM/yyyy');
  } catch (e) {
    return dateString;
  }
}

/**
 * Format date and time
 * Example: "2026-06-17T15:30:00Z" -> "17/06/2026, 03:30 PM"
 */
export function formatDateTime(dateString: string | undefined | null): string {
  if (!dateString) return '-';
  try {
    return format(new Date(dateString), 'dd/MM/yyyy, hh:mm a');
  } catch (e) {
    return dateString;
  }
}

/**
 * Generate Financial Years for dropdown
 * Returns current FY, previous FY, and next FY
 */
export function getFinancialYears() {
  const today = new Date();
  const currentMonth = today.getMonth(); // 0-indexed, 3 = April
  let currentYear = today.getFullYear();
  
  // If before April, we are in the previous year's FY
  if (currentMonth < 3) {
    currentYear -= 1;
  }

  const generateFY = (startYear: number) => {
    const endYear = startYear + 1;
    const endYearShort = endYear.toString().substring(2);
    return {
      value: `${startYear}-${endYearShort}`,
      label: `FY ${startYear}-${endYearShort}`,
      startDate: `${startYear}-04-01`,
      endDate: `${endYear}-03-31`
    };
  };

  return [
    { value: 'ALL', label: 'All Years', startDate: '', endDate: '' },
    { value: 'current', label: 'Current FY', startDate: `${currentYear}-04-01`, endDate: `${currentYear + 1}-03-31` },
    generateFY(currentYear),
    generateFY(currentYear - 1),
    generateFY(currentYear - 2)
  ];
}

/**
 * Helper to get the start and end dates of the active FY from local storage.
 */
export function getSelectedFYDates() {
  const financialYears = getFinancialYears();
  const selectedValue = localStorage.getItem('hf-financial-year') || 'ALL';
  const matchedFY = financialYears.find(f => f.value === selectedValue);
  
  if (matchedFY) {
    return {
      startDate: matchedFY.startDate,
      endDate: matchedFY.endDate
    };
  }
  
  return {
    startDate: '',
    endDate: ''
  };
}
