import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useAllLedger, useLoans } from "@/lib/data";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { fmtINR, computeLoanState, isoToday, fiscalYearLabel } from "@/lib/finance";
import { useFiscalYear, fiscalYearRange } from "@/lib/fiscal-year";
import { useMemo } from "react";
import { Download } from "lucide-react";

export const Route = createFileRoute("/reports")({ component: ReportsPage });

function ReportsPage() {
  return (
    <AppShell>
      <Inner />
    </AppShell>
  );
}

function Inner() {
  const { fy } = useFiscalYear();
  const range = fiscalYearRange(fy);
  const { data: loans = [] } = useLoans();
  const { data: ledger = [] } = useAllLedger();
  const today = isoToday();

  const summary = useMemo(() => {
    const fyLoans = loans.filter(
      (l) => l.loan_date >= range.start && l.loan_date <= range.end,
    );
    const fyLedger = ledger.filter(
      (e) => e.transaction_date >= range.start && e.transaction_date <= range.end,
    );
    const totalDisbursed = fyLoans.reduce((s, l) => s + Number(l.principal_muddal), 0);
    const totalInterest = fyLedger.reduce((s, e) => s + Number(e.vyaj_paid_credit), 0);
    const totalPrincipalCollected = fyLedger.reduce(
      (s, e) => s + Number(e.muddal_paid_credit),
      0,
    );
    let outstanding = 0;
    for (const l of loans) {
      if (l.loan_status === "SETTLED") continue;
      const myL = ledger.filter((e) => e.loan_id === l.id);
      outstanding += computeLoanState(l, myL, today).totalOutstanding;
    }
    const monthly: Record<string, { disbursed: number; interest: number; receipts: number }> = {};
    for (const l of fyLoans) {
      const key = l.loan_date.slice(0, 7);
      monthly[key] = monthly[key] ?? { disbursed: 0, interest: 0, receipts: 0 };
      monthly[key].disbursed += Number(l.principal_muddal);
    }
    for (const e of fyLedger) {
      const key = e.transaction_date.slice(0, 7);
      monthly[key] = monthly[key] ?? { disbursed: 0, interest: 0, receipts: 0 };
      if (e.entry_flow_type === "CREDIT_COLLECTION") {
        monthly[key].interest += Number(e.vyaj_paid_credit);
        monthly[key].receipts += Number(e.total_received);
      }
    }
    return {
      totalDisbursed,
      totalInterest,
      totalPrincipalCollected,
      outstanding,
      newLoanCount: fyLoans.length,
      monthly: Object.entries(monthly).sort(([a], [b]) => a.localeCompare(b)),
    };
  }, [loans, ledger, range.start, range.end, today]);

  const exportCsv = () => {
    const rows = [
      ["Month", "Disbursed", "Interest Collected", "Total Receipts"],
      ...summary.monthly.map(([m, v]) => [m, v.disbursed, v.interest, v.receipts]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `harsiddha-fy${fy}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Reports · અહેવાલ</h1>
          <p className="text-sm text-muted-foreground">FY {fiscalYearLabel(fy)} compliance overview</p>
        </div>
        <Button variant="outline" onClick={exportCsv}>
          <Download className="mr-1 h-4 w-4" /> Export CSV
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Stat k="New Loans Issued" v={String(summary.newLoanCount)} />
        <Stat k="Capital Disbursed" v={fmtINR(summary.totalDisbursed)} />
        <Stat k="Interest Collected" v={fmtINR(summary.totalInterest)} tone="success" />
        <Stat k="Outstanding (today)" v={fmtINR(summary.outstanding)} tone="warning" />
      </div>

      <Card className="overflow-hidden">
        <div className="border-b bg-secondary/40 px-5 py-3">
          <h2 className="font-display text-lg font-semibold">Monthly Compliance Book</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-2">Month</th>
                <th className="px-4 py-2 text-right">Disbursed</th>
                <th className="px-4 py-2 text-right">Interest Collected</th>
                <th className="px-4 py-2 text-right">Total Receipts</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {summary.monthly.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-10 text-center text-muted-foreground">
                    No activity in this fiscal year yet.
                  </td>
                </tr>
              ) : (
                summary.monthly.map(([m, v]) => (
                  <tr key={m}>
                    <td className="px-4 py-2 font-medium">{formatMonth(m)}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{fmtINR(v.disbursed)}</td>
                    <td className="px-4 py-2 text-right tabular-nums text-success">{fmtINR(v.interest)}</td>
                    <td className="px-4 py-2 text-right tabular-nums font-semibold">{fmtINR(v.receipts)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function Stat({ k, v, tone }: { k: string; v: string; tone?: "success" | "warning" }) {
  const cls = tone === "success" ? "text-success" : tone === "warning" ? "text-warning" : "text-foreground";
  return (
    <Card className="p-4">
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{k}</div>
      <div className={"mt-1 font-display text-2xl font-bold tabular-nums " + cls}>{v}</div>
    </Card>
  );
}

function formatMonth(m: string) {
  const [y, mo] = m.split("-");
  const d = new Date(parseInt(y), parseInt(mo) - 1, 1);
  return d.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}
