// Finance calculation engine for Harsiddha Finance
// All money values handled as numbers but rounded to paise (2 decimals).

export type CalcBasis = "DAYS" | "MONTHS" | "YEARS";

export interface LoanLike {
  principal_muddal: number | string;
  custom_interest_rate: number | string;
  calculation_basis: CalcBasis;
  loan_date: string; // ISO date
}

export interface PaymentLike {
  transaction_date: string;
  muddal_paid_credit: number | string;
  vyaj_paid_credit: number | string;
  entry_flow_type: "DEBIT_DISBURSEMENT" | "CREDIT_COLLECTION";
}

const n = (v: number | string) => (typeof v === "string" ? parseFloat(v) : v) || 0;

export function daysBetween(fromIso: string, toIso: string): number {
  const a = new Date(fromIso + "T00:00:00");
  const b = new Date(toIso + "T00:00:00");
  return Math.max(0, Math.round((b.getTime() - a.getTime()) / 86_400_000));
}

export function monthsBetween(fromIso: string, toIso: string): number {
  return daysBetween(fromIso, toIso) / 30;
}

export function yearsBetween(fromIso: string, toIso: string): number {
  return daysBetween(fromIso, toIso) / 365;
}

/** Accrued interest on a principal at a rate, between two dates per the basis. */
export function accruedInterest(
  principal: number,
  ratePct: number,
  basis: CalcBasis,
  fromIso: string,
  toIso: string,
): number {
  if (principal <= 0 || ratePct <= 0) return 0;
  switch (basis) {
    case "DAYS":
      return (principal * ratePct * daysBetween(fromIso, toIso)) / (365 * 100);
    case "MONTHS":
      return (principal * ratePct * monthsBetween(fromIso, toIso)) / 100;
    case "YEARS":
      return (principal * ratePct * yearsBetween(fromIso, toIso)) / 100;
  }
}

/**
 * Walk the ledger chronologically. Interest accrues on the running principal
 * between events. Each collection clears interest first, then principal.
 */
export function computeLoanState(
  loan: LoanLike,
  payments: PaymentLike[],
  asOfIso: string = new Date().toISOString().slice(0, 10),
) {
  const rate = n(loan.custom_interest_rate);
  let principal = n(loan.principal_muddal);
  let interestAccrued = 0;
  let totalInterestPaid = 0;
  let totalPrincipalPaid = 0;
  let cursor = loan.loan_date;

  const sorted = [...payments]
    .filter((p) => p.entry_flow_type === "CREDIT_COLLECTION")
    .sort((a, b) => a.transaction_date.localeCompare(b.transaction_date));

  for (const p of sorted) {
    interestAccrued += accruedInterest(principal, rate, loan.calculation_basis, cursor, p.transaction_date);
    cursor = p.transaction_date;
    const vyaj = n(p.vyaj_paid_credit);
    const muddal = n(p.muddal_paid_credit);
    interestAccrued = Math.max(0, interestAccrued - vyaj);
    totalInterestPaid += vyaj;
    principal = Math.max(0, principal - muddal);
    totalPrincipalPaid += muddal;
  }
  // accrue from last event to as-of
  interestAccrued += accruedInterest(principal, rate, loan.calculation_basis, cursor, asOfIso);

  return {
    principalOutstanding: round2(principal),
    interestOutstanding: round2(interestAccrued),
    totalOutstanding: round2(principal + interestAccrued),
    totalInterestPaid: round2(totalInterestPaid),
    totalPrincipalPaid: round2(totalPrincipalPaid),
  };
}

export const round2 = (x: number) => Math.round(x * 100) / 100;

export const fmtINR = (x: number | string) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n(x));

export const fmtNum = (x: number | string) =>
  new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(n(x));

export const fmtDate = (iso: string) => {
  if (!iso) return "—";
  const d = new Date(iso + (iso.length <= 10 ? "T00:00:00" : ""));
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

/** Vikram Samvat year ≈ Gregorian + 56 (Apr–Dec) / +57 (Jan–Mar). Quick approximation. */
export const samvatYear = (iso: string) => {
  const d = new Date(iso);
  return d.getMonth() >= 3 ? d.getFullYear() + 57 : d.getFullYear() + 56;
};

export const fiscalYearOf = (iso: string) => {
  const d = new Date(iso);
  return d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
};
export const fiscalYearLabel = (fy: number) => `${fy}–${(fy + 1).toString().slice(2)}`;
export const isoToday = () => new Date().toISOString().slice(0, 10);
