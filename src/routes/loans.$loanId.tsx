import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useLoan, useLedger } from "@/lib/data";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { computeLoanState, fmtINR, fmtDate, isoToday, accruedInterest, samvatYear } from "@/lib/finance";
import { useState, useMemo, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ChevronLeft, Plus, Printer, CheckCircle2 } from "lucide-react";

export const Route = createFileRoute("/loans/$loanId")({ component: LoanDetailPage });

function LoanDetailPage() {
  return (
    <AppShell>
      <Inner />
    </AppShell>
  );
}

function Inner() {
  const { loanId } = Route.useParams();
  const { data: loan, isLoading } = useLoan(loanId);
  const { data: ledger = [] } = useLedger(loanId);
  const today = isoToday();
  const qc = useQueryClient();

  const state = useMemo(
    () => (loan ? computeLoanState(loan, ledger, today) : null),
    [loan, ledger, today],
  );

  if (isLoading || !loan || !state) {
    return <p className="text-sm text-muted-foreground">Loading…</p>;
  }

  const settle = async () => {
    const { error } = await supabase
      .from("loans")
      .update({ loan_status: "SETTLED" })
      .eq("id", loan.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Loan marked as settled");
    qc.invalidateQueries({ queryKey: ["loan", loan.id] });
    qc.invalidateQueries({ queryKey: ["loans"] });
  };

  return (
    <div className="space-y-6">
      <div>
        <Button variant="ghost" size="sm" asChild className="mb-2">
          <Link to="/loans">
            <ChevronLeft className="h-4 w-4" /> All loans
          </Link>
        </Button>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-3xl font-bold">{loan.customer?.full_name_en}</h1>
              <Badge variant={loan.loan_status === "ACTIVE" ? "secondary" : "outline"}>
                {loan.loan_status}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {loan.customer?.full_name_gu} · Bill #{loan.bill_no}
              {loan.ledger_folio_no ? ` · Folio ${loan.ledger_folio_no}` : ""}
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="mr-1 h-4 w-4" /> Print
            </Button>
            {loan.loan_status === "ACTIVE" && state.totalOutstanding < 1 ? (
              <Button onClick={settle} variant="default">
                <CheckCircle2 className="mr-1 h-4 w-4" /> Mark Settled
              </Button>
            ) : null}
            <NewPaymentDialog
              loanId={loan.id}
              suggested={{
                vyaj: state.interestOutstanding,
                muddal: 0,
              }}
            />
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Stat label="Principal · મુદ્દલ" value={fmtINR(loan.principal_muddal)} />
        <Stat label="Interest Outstanding · બાકી વ્યાજ" value={fmtINR(state.interestOutstanding)} tone="warning" />
        <Stat label="Principal Outstanding · બાકી મુદ્દલ" value={fmtINR(state.principalOutstanding)} />
        <Stat label="Total Due · કુલ બાકી" value={fmtINR(state.totalOutstanding)} tone="primary" />
      </div>

      <Card className="p-5">
        <h3 className="font-display text-lg font-semibold">Loan Terms · Form 11</h3>
        <div className="mt-3 grid gap-3 text-sm md:grid-cols-3">
          <KV k="Issue date" v={`${fmtDate(loan.loan_date)} · સંવત ${samvatYear(loan.loan_date)}`} />
          <KV k="Tenure" v={`${loan.tenure_value} ${loan.calculation_basis.toLowerCase()}`} />
          <KV k="Rate" v={`${loan.custom_interest_rate}% per ${loan.calculation_basis.toLowerCase().slice(0, -1)}`} />
          <KV k="Category" v={loan.loan_category} />
          <KV k="Phone" v={loan.customer?.phone_number ?? "—"} />
          <KV k="Address" v={loan.customer?.physical_address ?? "—"} />
          {loan.collateral_dagina_details ? (
            <div className="md:col-span-3">
              <KV k="Collateral · દાગીના" v={loan.collateral_dagina_details} />
            </div>
          ) : null}
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b bg-secondary/40 px-5 py-3">
          <h3 className="font-display text-lg font-semibold">Khatavahi · ખાતા વહી</h3>
          <span className="text-xs text-muted-foreground">{ledger.length} entries</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-2">Date</th>
                <th className="px-4 py-2">Type</th>
                <th className="px-4 py-2">Receipt #</th>
                <th className="px-4 py-2 text-right">Vyaj</th>
                <th className="px-4 py-2 text-right">Muddal</th>
                <th className="px-4 py-2 text-right">Total</th>
                <th className="px-4 py-2">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {ledger.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-muted-foreground">
                    No entries yet.
                  </td>
                </tr>
              ) : (
                ledger.map((e) => (
                  <tr key={e.id}>
                    <td className="px-4 py-2 text-muted-foreground">{fmtDate(e.transaction_date)}</td>
                    <td className="px-4 py-2">
                      {e.entry_flow_type === "DEBIT_DISBURSEMENT" ? (
                        <Badge variant="outline">Disbursement</Badge>
                      ) : (
                        <Badge className="bg-success/15 text-success border-success/30" variant="outline">
                          Receipt · રસીદ
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-2 font-mono text-xs">{e.receipt_form12_no ?? "—"}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{fmtINR(e.vyaj_paid_credit)}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{fmtINR(e.muddal_paid_credit)}</td>
                    <td className="px-4 py-2 text-right tabular-nums font-semibold">
                      {fmtINR(e.total_received)}
                    </td>
                    <td className="px-4 py-2 text-xs text-muted-foreground">{e.notes ?? ""}</td>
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

function Stat({ label, value, tone }: { label: string; value: string; tone?: "primary" | "warning" }) {
  const cls = tone === "primary" ? "text-primary" : tone === "warning" ? "text-warning" : "text-foreground";
  return (
    <Card className="p-4">
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={"mt-1 font-display text-2xl font-bold tabular-nums " + cls}>{value}</div>
    </Card>
  );
}
function KV({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wider text-muted-foreground">{k}</div>
      <div className="font-medium">{v}</div>
    </div>
  );
}

function NewPaymentDialog({
  loanId,
  suggested,
}: {
  loanId: string;
  suggested: { vyaj: number; muddal: number };
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const [form, setForm] = useState({
    transaction_date: isoToday(),
    receipt_form12_no: "",
    vyaj_paid_credit: suggested.vyaj.toFixed(2),
    muddal_paid_credit: "0",
    notes: "",
  });

  // refresh suggested when opening
  useEffect(() => {
    if (open) {
      setForm((f) => ({ ...f, vyaj_paid_credit: suggested.vyaj.toFixed(2) }));
    }
  }, [open, suggested.vyaj]);

  const total =
    (parseFloat(form.vyaj_paid_credit) || 0) + (parseFloat(form.muddal_paid_credit) || 0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const muddal = parseFloat(form.muddal_paid_credit) || 0;
      const vyaj = parseFloat(form.vyaj_paid_credit) || 0;
      if (muddal < 0 || vyaj < 0) throw new Error("Amounts cannot be negative");
      if (muddal + vyaj <= 0) throw new Error("Enter at least one amount");
      const { error } = await supabase.from("ledger_entries").insert({
        loan_id: loanId,
        transaction_date: form.transaction_date,
        receipt_form12_no: form.receipt_form12_no.trim() || null,
        muddal_paid_credit: muddal,
        vyaj_paid_credit: vyaj,
        entry_flow_type: "CREDIT_COLLECTION",
        notes: form.notes.trim() || null,
      });
      if (error) throw error;
      toast.success(`Receipt recorded · ${fmtINR(muddal + vyaj)}`);
      qc.invalidateQueries({ queryKey: ["ledger", loanId] });
      qc.invalidateQueries({ queryKey: ["ledger-all"] });
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-1 h-4 w-4" /> Record Payment
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Receipt · Form No. 12 · રસીદ</DialogTitle>
          <DialogDescription>
            Allocate the collected amount between Vyaj (વ્યાજ) and Muddal (મુડી).
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Date</Label>
              <Input type="date" value={form.transaction_date} onChange={(e) => setForm({ ...form, transaction_date: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Receipt #</Label>
              <Input value={form.receipt_form12_no} onChange={(e) => setForm({ ...form, receipt_form12_no: e.target.value })} placeholder="optional" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Vyaj Petay (વ્યાજ પેટે)</Label>
              <Input type="number" step="0.01" min="0" value={form.vyaj_paid_credit} onChange={(e) => setForm({ ...form, vyaj_paid_credit: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Muddal Petay (મુડી પેટે)</Label>
              <Input type="number" step="0.01" min="0" value={form.muddal_paid_credit} onChange={(e) => setForm({ ...form, muddal_paid_credit: e.target.value })} />
            </div>
          </div>
          <div className="rounded-md border bg-muted/40 p-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total received</span>
              <span className="font-semibold tabular-nums">{fmtINR(total)}</span>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Notes</Label>
            <Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save Receipt"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// suppress unused
void accruedInterest;
