import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useLoans, useAllLedger } from "@/lib/data";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { computeLoanState, fmtINR, fmtDate, isoToday } from "@/lib/finance";
import { useFiscalYear, fiscalYearRange } from "@/lib/fiscal-year";
import { Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";

export const Route = createFileRoute("/loans")({ component: LoansPage });

function LoansPage() {
  return (
    <AppShell>
      <Inner />
    </AppShell>
  );
}

function Inner() {
  const { data: loans = [], isLoading } = useLoans();
  const { data: ledger = [] } = useAllLedger();
  const { fy } = useFiscalYear();
  const range = fiscalYearRange(fy);
  const today = isoToday();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"ALL" | "ACTIVE" | "SETTLED" | "OVERDUE">("ALL");

  const rows = useMemo(() => {
    return loans
      .filter((l) => l.loan_date >= range.start && l.loan_date <= range.end)
      .filter((l) => filter === "ALL" || l.loan_status === filter)
      .filter((l) => {
        const s = q.trim().toLowerCase();
        if (!s) return true;
        return (
          l.bill_no.toLowerCase().includes(s) ||
          (l.customer?.full_name_en ?? "").toLowerCase().includes(s) ||
          (l.customer?.full_name_gu ?? "").toLowerCase().includes(s)
        );
      })
      .map((l) => {
        const myLedger = ledger.filter((e) => e.loan_id === l.id);
        const state = computeLoanState(l, myLedger, today);
        return { l, state };
      });
  }, [loans, ledger, range.start, range.end, today, q, filter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Loans · ધિરાણ</h1>
          <p className="text-sm text-muted-foreground">All loans issued in this fiscal year</p>
        </div>
        <Button asChild>
          <Link to="/loans/new">
            <Plus className="mr-1 h-4 w-4" /> New Loan (Form 11)
          </Link>
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative max-w-xs flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search bill no or borrower…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="pl-9"
          />
        </div>
        {(["ALL", "ACTIVE", "OVERDUE", "SETTLED"] as const).map((f) => (
          <Button
            key={f}
            size="sm"
            variant={filter === f ? "default" : "outline"}
            onClick={() => setFilter(f)}
          >
            {f}
          </Button>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-secondary/60 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Bill #</th>
                <th className="px-4 py-3">Borrower</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Principal</th>
                <th className="px-4 py-3 text-right">Rate</th>
                <th className="px-4 py-3 text-right">Outstanding</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-muted-foreground">
                    Loading…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-muted-foreground">
                    No loans match the filter.
                  </td>
                </tr>
              ) : (
                rows.map(({ l, state }) => (
                  <tr key={l.id} className="hover:bg-muted/40">
                    <td className="px-4 py-3 font-mono text-xs">
                      <Link to="/loans/$loanId" params={{ loanId: l.id }} className="text-primary hover:underline">
                        {l.bill_no}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium">{l.customer?.full_name_en}</div>
                      <div className="text-xs text-muted-foreground">{l.customer?.full_name_gu}</div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{fmtDate(l.loan_date)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{fmtINR(l.principal_muddal)}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">
                      {l.custom_interest_rate}% / {l.calculation_basis.charAt(0).toLowerCase()}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold">
                      {fmtINR(state.totalOutstanding)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={l.loan_status} />
                    </td>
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

function StatusBadge({ status }: { status: "ACTIVE" | "SETTLED" | "OVERDUE" }) {
  const map = {
    ACTIVE: "bg-success/15 text-success border-success/30",
    SETTLED: "bg-muted text-muted-foreground",
    OVERDUE: "bg-destructive/15 text-destructive border-destructive/30",
  } as const;
  return <Badge variant="outline" className={map[status]}>{status}</Badge>;
}
