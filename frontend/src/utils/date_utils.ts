/**
 * Returns today's date formatted as YYYY-MM-DD.
 * Useful for setting the max attribute on HTML date inputs to prevent future dates.
 */
export function getTodayString(): string {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}
