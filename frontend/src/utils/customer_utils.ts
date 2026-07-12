/**
 * Central customer name formatting utility.
 * No component should ever manually concatenate first_name + last_name.
 * Always use this helper.
 */

export interface CustomerName {
  first_name?: string | null;
  last_name?: string | null;
}

/**
 * Returns "First Last" trimmed. Returns "" if customer is undefined/null.
 */
export function formatCustomerName(customer?: CustomerName | null): string {
  if (!customer) return '';
  return [customer.first_name, customer.last_name]
    .filter(Boolean)
    .join(' ')
    .trim();
}

/**
 * Returns "CUST0001 - Pearl Mehta" — the standard dropdown display format.
 */
export function formatCustomerOption(customer?: (CustomerName & { customer_code?: string | null }) | null): string {
  if (!customer) return '';
  const name = formatCustomerName(customer);
  return customer.customer_code ? `${customer.customer_code} - ${name}` : name;
}
