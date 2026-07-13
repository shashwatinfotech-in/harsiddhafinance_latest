import { toast } from 'sonner';

/**
 * Returns today's date in local timezone formatted as YYYY-MM-DD.
 */
export function getTodayLocalString(): string {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns the maximum allowed date string (YYYY-MM-DD).
 * It will be min(today, fyEndDate) if fyEndDate is provided.
 */
export function getMaxAllowedDate(fyEndDate?: string): string {
  const todayStr = getTodayLocalString();
  if (!fyEndDate) return todayStr;
  
  // String comparison works for YYYY-MM-DD format
  return fyEndDate < todayStr ? fyEndDate : todayStr;
}

/**
 * Checks if the selected date exceeds the maximum allowed date.
 */
export function isAllowedDate(dateStr: string, fyEndDate?: string): boolean {
  if (!dateStr) return true; // empty dates are handled by required fields if needed
  const maxDate = getMaxAllowedDate(fyEndDate);
  return dateStr <= maxDate;
}

/**
 * Validates the date and throws a standard UI toast error if it exceeds the max allowed date.
 * Use allowFuture=true only for specific exceptions like Tentative Return Date.
 */
export function assertAllowedDate(dateStr: string, t: any, allowFuture = false, fyEndDate?: string): boolean {
  if (allowFuture) return true;
  
  if (!isAllowedDate(dateStr, fyEndDate)) {
    toast.error(t('messages.futureDateNotAllowed', 'Future dates are not allowed.'));
    return false;
  }
  
  return true;
}
