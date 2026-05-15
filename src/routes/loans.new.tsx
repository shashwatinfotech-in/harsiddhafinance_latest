import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useCustomers } from "@/lib/data";
import { useState, useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { isoToday, samvatYear, fmtDate } from "@/lib/finance";
import { ChevronLeft } from "lucide-react";
import { z } from "zod";

type Search = { customerId?: string };

export const Route = createFileRoute("/loans/new")({
  component: NewLoanPage,
  validateSearch: (s: Record<string, unknown>): Search => ({
    customerId: typeof s.customerId === "string" ? s.customerId : undefined,
  }),
});

function NewLoanPage() {
  return (
    <AppShell>
      <Inner />
    </AppShell>
  );
}

const schema = z.object({
  bill_no: z.string().trim().min(1).max(50),
  ledger_folio_no: z.string().trim().max(50).optional().or(z.literal("")),
  customer_id: z.string().uuid("Select a customer"),
  loan_date: z.string().min(1),
  tenure_value: z.coerce.number().int().min(0).max(36500),
  principal_muddal: z.coerce.number().positive().max(99999999),
  custom_interest_rate: z.coerce.number().positive().max(100),
  calculation_basis: z.enum(["DAYS", "MONTHS", "YEARS"]),
  loan_category: z.enum(["AGRICULTURAL", "INDUSTRIAL", "PERSONAL", "MISCELLANEOUS"]),
  collateral_dagina_details: z.string().max(2000).optional().or(z.literal("")),
});

function Inner() {
  const { data: customers = [] } = useCustomers();
  const { customerId } = Route.useSearch();
  const nav = useNavigate();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);

  const defaultBill = useMemo(() => {
    const d = new Date();
    return `HF-${d.getFullYear().toString().slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}-${Date.now().toString().slice(-4)}`;
  }, []);

  const [form, setForm] = useState({
    bill_no: defaultBill,
    ledger_folio_no: "",
    customer_id: customerId ?? "",
    loan_date: isoToday(),
    tenure_value: "30",
    principal_muddal: "",
    custom_interest_rate: "2",
    calculation_basis: "MONTHS" as "DAYS" | "MONTHS" | "YEARS",
    loan_category: "PERSONAL" as "AGRICULTURAL" | "INDUSTRIAL" | "PERSONAL" | "MISCELLANEOUS",
    collateral_dagina_details: "",
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const parsed = schema.parse(form);
      const { data, error } = await supabase
        .from("loans")
        .insert({
          ...parsed,
          ledger_folio_no: parsed.ledger_folio_no || null,
          collateral_dagina_details: parsed.collateral_dagina_details || null,
        })
        .select()
        .single();
      if (error) throw error;
      // Record disbursement entry in ledger automatically
      await supabase.from("ledger_entries").insert({
        loan_id: data.id,
        transaction_date: parsed.loan_date,
        receipt_form12_no: null,
        muddal_paid_credit: 0,
        vyaj_paid_credit: 0,
        entry_flow_type: "DEBIT_DISBURSEMENT",
        notes: "Loan disbursement (Form 11)",
      });
      toast.success(`Loan ${parsed.bill_no} created`);
      qc.invalidateQueries({ queryKey: ["loans"] });
      nav({ to: "/loans/$loanId", params: { loanId: data.id } });
    } catch (err) {
      if (err instanceof z.ZodError) {
        toast.error(err.errors[0]?.message ?? "Validation error");
      } else {
        toast.error(err instanceof Error ? err.message : "Failed");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <Button variant="ghost" size="sm" asChild className="mb-2">
          <Link to="/loans">
            <ChevronLeft className="h-4 w-4" /> Back to loans
          </Link>
        </Button>
        <h1 className="font-display text-3xl font-bold">New Loan · Form No. 11</h1>
        <p className="text-sm text-muted-foreground">
          ધિરાણની શરતો · Issue date {fmtDate(form.loan_date)} · સંવત {samvatYear(form.loan_date)}
        </p>
      </div>

      <Card className="p-6">
        <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
          <Field label="Bill No · બીલ નં. *">
            <Input value={form.bill_no} onChange={(e) => setForm({ ...form, bill_no: e.target.value })} required />
          </Field>
          <Field label="Ledger Folio No · લેજર ફોલીયો">
            <Input value={form.ledger_folio_no} onChange={(e) => setForm({ ...form, ledger_folio_no: e.target.value })} />
          </Field>

          <Field label="Borrower · દેણદાર *" full>
            <Select value={form.customer_id} onValueChange={(v) => setForm({ ...form, customer_id: v })}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a customer…" />
              </SelectTrigger>
              <SelectContent>
                {customers.length === 0 ? (
                  <div className="p-3 text-sm text-muted-foreground">
                    No customers yet —{" "}
                    <Link to="/customers" className="text-primary underline">
                      add one first
                    </Link>
                  </div>
                ) : (
                  customers.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.full_name_en}
                      {c.full_name_gu ? ` · ${c.full_name_gu}` : ""}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </Field>

          <Field label="Loan Date · ધિર્યાંની તારીખ *">
            <Input type="date" value={form.loan_date} onChange={(e) => setForm({ ...form, loan_date: e.target.value })} required />
          </Field>
          <Field label="Tenure (in chosen basis) · મુદત">
            <Input type="number" min={0} value={form.tenure_value} onChange={(e) => setForm({ ...form, tenure_value: e.target.value })} />
          </Field>

          <Field label="Principal · મુદ્દલ (₹) *">
            <Input type="number" step="0.01" min={0} value={form.principal_muddal} onChange={(e) => setForm({ ...form, principal_muddal: e.target.value })} required />
          </Field>
          <Field label="Interest Rate · વ્યાજ દર (%) *">
            <Input type="number" step="0.01" min={0} value={form.custom_interest_rate} onChange={(e) => setForm({ ...form, custom_interest_rate: e.target.value })} required />
          </Field>

          <Field label="Calculation Basis *">
            <Select value={form.calculation_basis} onValueChange={(v) => setForm({ ...form, calculation_basis: v as typeof form.calculation_basis })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="DAYS">Per Day · રોજનું</SelectItem>
                <SelectItem value="MONTHS">Per Month · માસિક</SelectItem>
                <SelectItem value="YEARS">Per Year · વાર્ષિક</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Loan Category · પ્રકાર">
            <Select value={form.loan_category} onValueChange={(v) => setForm({ ...form, loan_category: v as typeof form.loan_category })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="PERSONAL">Personal · અંગત</SelectItem>
                <SelectItem value="AGRICULTURAL">Agricultural · ખેતી વિષયક</SelectItem>
                <SelectItem value="INDUSTRIAL">Industrial · ઔદ્યોગિક</SelectItem>
                <SelectItem value="MISCELLANEOUS">Miscellaneous · પરચૂરણ</SelectItem>
              </SelectContent>
            </Select>
          </Field>

          <Field label="Collateral details · દાગીનાની વિગત" full>
            <Textarea
              rows={3}
              placeholder="Item · weight · markings"
              value={form.collateral_dagina_details}
              onChange={(e) => setForm({ ...form, collateral_dagina_details: e.target.value })}
            />
          </Field>

          <div className="md:col-span-2 flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" asChild>
              <Link to="/loans">Cancel</Link>
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Issue Loan"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

function Field({ label, children, full }: { label: string; children: React.ReactNode; full?: boolean }) {
  return (
    <div className={"space-y-1.5 " + (full ? "md:col-span-2" : "")}>
      <Label className="text-xs uppercase tracking-wider text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}
