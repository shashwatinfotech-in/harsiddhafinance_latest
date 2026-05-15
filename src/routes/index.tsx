import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useLoans, useAllLedger } from "@/lib/data";
import { useFiscalYear, fiscalYearRange } from "@/lib/fiscal-year";
import { computeLoanState, fmtINR, fmtDate, isoToday } from "@/lib/finance";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Banknote, Coins, AlertCircle, Plus, Users, ScrollText } from "lucide-react";
import { useMemo } from "react";

export const Route = createFileRoute("/")({ component: DashboardPage });

function DashboardPage() {
  return (
    <AppShell>
      <Dashboard />
    </AppShell>
  );
}

function Dashboard() {
  const { fy } = useFiscalYear();
  const range = fiscalYearRange(fy);
  const { data: loans = [], isLoading } = useLoans();
  const { data: ledger = [] } = useAllLedger();
  const today = isoToday();

  const stats = useMemo(() => {
    const fyLoans = loans.filter((l) => l.loan_date >= range.start && l.loan_date <= range.end);
    const activeLoans = loans.filter((l) => l.loan_status !== "SETTLED");
    let principalDeployed = 0;
    let outstanding = 0;
    let interestEarnedFY = 0;
    let principalCollectedFY = 0;
    let dueTodayInterest = 0;
    const dueToday: Array<{ loan: typeof loans[number]; interest: number }> = [];

    for (const loan of activeLoans) {
      const myLedger = ledger.filter((e) => e.loan_id === loan.id);
      const state = computeLoanState(loan, myLedger, today);
      principalDeployed += Number(loan.principal_muddal);
      outstanding += state.totalOutstanding;
      if (state.interestOutstanding > 0 && state.principalOutstanding > 0) {
        dueTodayInterest += state.interestOutstanding;
        dueToday.push({ loan, interest: state.interestOutstanding });
      }
    }
    for (const e of ledger) {
      if (e.transaction_date >= range.start && e.transaction_date <= range.end) {
        interestEarnedFY += Number(e.vyaj_paid_credit);
        principalCollectedFY += Number(e.muddal_paid_credit);
      }
    }
    return {
      principalDeployed,
      outstanding,
      interestEarnedFY,
      principalCollectedFY,
      activeCount: activeLoans.length,
      newFY: fyLoans.length,
      dueToday: dueToday.sort((a, b) => b.interest - a.interest).slice(0, 8),
      dueTodayInterest,
    };
  }, [loans, ledger, range.start, range.end, today]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-foreground">Daily Action Dashboard</h1>
          <p className="text-sm text-muted-foreground">આજનો ડેશબોર્ડ · {fmtDate(today)}</p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link to="/customers">
              <Users className="mr-1 h-4 w-4" /> New Customer
            </Link>
          </Button>
          <Button asChild>
            <Link to="/loans/new">
              <Plus className="mr-1 h-4 w-4" /> New Loan (Form 11)
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={<Banknote className="h-5 w-5" />}
          label="Capital Deployed"
          subtitle="કુલ મુદ્દલ બજારમાં"
          value={fmtINR(stats.principalDeployed)}
          tone="primary"
        />
        <StatCard
          icon={<ScrollText className="h-5 w-5" />}
          label="Total Outstanding"
          subtitle="બાકી રહેતી રકમ"
          value={fmtINR(stats.outstanding)}
          tone="warning"
        />
        <StatCard
          icon={<Coins className="h-5 w-5" />}
          label="Interest Earned (FY)"
          subtitle="વ્યાજ આવક"
          value={fmtINR(stats.interestEarnedFY)}
          tone="success"
        />
        <StatCard
          icon={<AlertCircle className="h-5 w-5" />}
          label="Active Loans"
          subtitle={`${stats.newFY} new this FY`}
          value={String(stats.activeCount)}
          tone="default"
        />
      </div>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b bg-secondary/40 px-5 py-3">
          <div>
            <h2 className="font-display text-lg font-semibold">Today's Interest Collection</h2>
            <p className="text-xs text-muted-foreground">
              આજનું વ્યાજ વસૂલવાનું · Active loans with accrued interest
            </p>
          </div>
          <Badge variant="secondary" className="tabular-nums">
            {fmtINR(stats.dueTodayInterest)} due
          </Badge>
        </div>
        <div className="divide-y">
          {isLoading ? (
            <div className="p-8 text-center text-sm text-muted-foreground">Loading…</div>
          ) : stats.dueToday.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">
              No outstanding interest. Add loans to begin tracking.
            </div>
          ) : (
            stats.dueToday.map((item) => (
              <Link
                key={item.loan.id}
                to="/loans/$loanId"
                params={{ loanId: item.loan.id }}
                className="flex items-center gap-4 px-5 py-3 hover:bg-muted/50"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  #{item.loan.bill_no}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{item.loan.customer?.full_name_en}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    {item.loan.customer?.full_name_gu} ·{" "}
                    {fmtINR(item.loan.principal_muddal)} @ {item.loan.custom_interest_rate}% /{" "}
                    {item.loan.calculation_basis.toLowerCase()}
                  </div>
                </div>
                <div className="text-right tabular-nums">
                  <div className="font-semibold text-warning">{fmtINR(item.interest)}</div>
                  <div className="text-[11px] text-muted-foreground">interest accrued</div>
                </div>
              </Link>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}

function StatCard({
  icon,
  label,
  subtitle,
  value,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  subtitle: string;
  value: string;
  tone: "primary" | "warning" | "success" | "default";
}) {
  const toneCls = {
    primary: "bg-primary/10 text-primary",
    warning: "bg-warning/15 text-warning",
    success: "bg-success/15 text-success",
    default: "bg-muted text-muted-foreground",
  }[tone];
  return (
    <Card className="p-5">
      <div className={"mb-3 inline-flex h-10 w-10 items-center justify-center rounded-md " + toneCls}>
        {icon}
      </div>
      <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="text-[10px] text-muted-foreground/80">{subtitle}</div>
      <div className="mt-1 font-display text-2xl font-bold tabular-nums text-foreground">{value}</div>
    </Card>
  );
}
