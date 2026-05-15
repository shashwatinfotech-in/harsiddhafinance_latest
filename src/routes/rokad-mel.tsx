import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useAllLedger, useLoans } from "@/lib/data";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { fmtINR, fmtDate, isoToday } from "@/lib/finance";
import { useMemo, useState } from "react";

export const Route = createFileRoute("/rokad-mel")({ component: Page });

function Page() {
  return (
    <AppShell>
      <Inner />
    </AppShell>
  );
}

function Inner() {
  const [date, setDate] = useState(isoToday());
  const { data: ledger = [] } = useAllLedger();
  const { data: loans = [] } = useLoans();

  const todays = useMemo(
    () => ledger.filter((e) => e.transaction_date === date),
    [ledger, date],
  );
  const loansById = useMemo(() => new Map(loans.map((l) => [l.id, l])), [loans]);

  const totals = todays.reduce(
    (acc, e) => {
      if (e.entry_flow_type === "CREDIT_COLLECTION") {
        acc.cashIn += Number(e.total_received);
        acc.vyaj += Number(e.vyaj_paid_credit);
        acc.muddalIn += Number(e.muddal_paid_credit);
      } else {
        const loan = loansById.get(e.loan_id);
        if (loan && loan.loan_date === date) acc.cashOut += Number(loan.principal_muddal);
      }
      return acc;
    },
    { cashIn: 0, cashOut: 0, vyaj: 0, muddalIn: 0 },
  );

  const newLoansToday = loans.filter((l) => l.loan_date === date);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Rokad Mel · રોકડ મેળ</h1>
          <p className="text-sm text-muted-foreground">Daily cash book journal</p>
        </div>
        <Input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="max-w-[180px]"
        />
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Tile label="Cash Out (Disbursed)" value={fmtINR(totals.cashOut)} tone="warning" />
        <Tile label="Cash In (Receipts)" value={fmtINR(totals.cashIn)} tone="success" />
        <Tile label="Interest Collected" value={fmtINR(totals.vyaj)} />
        <Tile label="Net Position" value={fmtINR(totals.cashIn - totals.cashOut)} tone="primary" />
      </div>

      <Card className="overflow-hidden">
        <div className="border-b bg-secondary/40 px-5 py-3">
          <h2 className="font-display text-lg font-semibold">Day Sheet · {fmtDate(date)}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-2">Bill #</th>
                <th className="px-4 py-2">Borrower</th>
                <th className="px-4 py-2">Type</th>
                <th className="px-4 py-2 text-right">Vyaj</th>
                <th className="px-4 py-2 text-right">Muddal</th>
                <th className="px-4 py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {newLoansToday.map((l) => (
                <tr key={"d-" + l.id} className="bg-warning/5">
                  <td className="px-4 py-2 font-mono text-xs">
                    <Link to="/loans/$loanId" params={{ loanId: l.id }} className="text-primary hover:underline">
                      {l.bill_no}
                    </Link>
                  </td>
                  <td className="px-4 py-2">{l.customer?.full_name_en}</td>
                  <td className="px-4 py-2 text-warning">Disbursed</td>
                  <td className="px-4 py-2 text-right">—</td>
                  <td className="px-4 py-2 text-right tabular-nums">{fmtINR(l.principal_muddal)}</td>
                  <td className="px-4 py-2 text-right tabular-nums font-semibold">
                    −{fmtINR(l.principal_muddal)}
                  </td>
                </tr>
              ))}
              {todays
                .filter((e) => e.entry_flow_type === "CREDIT_COLLECTION")
                .map((e) => {
                  const loan = loansById.get(e.loan_id);
                  return (
                    <tr key={e.id}>
                      <td className="px-4 py-2 font-mono text-xs">
                        <Link to="/loans/$loanId" params={{ loanId: e.loan_id }} className="text-primary hover:underline">
                          {loan?.bill_no}
                        </Link>
                      </td>
                      <td className="px-4 py-2">{loan?.customer?.full_name_en}</td>
                      <td className="px-4 py-2 text-success">Receipt</td>
                      <td className="px-4 py-2 text-right tabular-nums">{fmtINR(e.vyaj_paid_credit)}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{fmtINR(e.muddal_paid_credit)}</td>
                      <td className="px-4 py-2 text-right tabular-nums font-semibold text-success">
                        +{fmtINR(e.total_received)}
                      </td>
                    </tr>
                  );
                })}
              {todays.length === 0 && newLoansToday.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-10 text-center text-muted-foreground">
                    No transactions on this date.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function Tile({ label, value, tone }: { label: string; value: string; tone?: "warning" | "success" | "primary" }) {
  const cls = {
    warning: "text-warning",
    success: "text-success",
    primary: "text-primary",
  }[tone ?? "primary"];
  return (
    <Card className="p-4">
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={"mt-1 font-display text-2xl font-bold tabular-nums " + cls}>{value}</div>
    </Card>
  );
}
