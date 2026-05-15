import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useCustomers, useLoans } from "@/lib/data";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Plus, Phone, MapPin, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { fmtINR } from "@/lib/finance";

export const Route = createFileRoute("/customers")({ component: CustomersPage });

function CustomersPage() {
  return (
    <AppShell>
      <Inner />
    </AppShell>
  );
}

function Inner() {
  const { data: customers = [], isLoading } = useCustomers();
  const { data: loans = [] } = useLoans();
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return customers;
    return customers.filter(
      (c) =>
        c.full_name_en.toLowerCase().includes(s) ||
        (c.full_name_gu ?? "").toLowerCase().includes(s) ||
        (c.phone_number ?? "").includes(s),
    );
  }, [customers, q]);

  const totalsByCustomer = useMemo(() => {
    const m = new Map<string, { count: number; principal: number }>();
    for (const l of loans) {
      const cur = m.get(l.customer_id) ?? { count: 0, principal: 0 };
      cur.count += 1;
      if (l.loan_status !== "SETTLED") cur.principal += Number(l.principal_muddal);
      m.set(l.customer_id, cur);
    }
    return m;
  }, [loans]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Customers</h1>
          <p className="text-sm text-muted-foreground">દેણદાર · Borrower master ledger</p>
        </div>
        <NewCustomerDialog />
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search by name or phone…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="pl-9"
        />
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : filtered.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">
          No customers yet. Add the first dendar to begin.
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((c) => {
            const t = totalsByCustomer.get(c.id);
            return (
              <Card key={c.id} className="p-4 transition-shadow hover:shadow-md">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-display text-lg font-semibold leading-tight">
                      {c.full_name_en}
                    </div>
                    {c.full_name_gu ? (
                      <div className="text-sm text-muted-foreground">{c.full_name_gu}</div>
                    ) : null}
                  </div>
                  <Button asChild size="sm" variant="outline">
                    <Link to="/loans/new" search={{ customerId: c.id }}>
                      + Loan
                    </Link>
                  </Button>
                </div>
                <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                  {c.phone_number && (
                    <div className="flex items-center gap-1.5">
                      <Phone className="h-3 w-3" /> {c.phone_number}
                    </div>
                  )}
                  {c.physical_address && (
                    <div className="flex items-start gap-1.5">
                      <MapPin className="mt-0.5 h-3 w-3 flex-shrink-0" /> {c.physical_address}
                    </div>
                  )}
                </div>
                <div className="mt-3 flex items-center justify-between border-t pt-2 text-xs">
                  <span className="text-muted-foreground">{t?.count ?? 0} loans</span>
                  <span className="font-semibold tabular-nums">
                    {fmtINR(t?.principal ?? 0)} active
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function NewCustomerDialog() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    full_name_en: "",
    full_name_gu: "",
    physical_address: "",
    phone_number: "",
  });
  const qc = useQueryClient();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { error } = await supabase.from("customers").insert({
        full_name_en: form.full_name_en.trim(),
        full_name_gu: form.full_name_gu.trim() || null,
        physical_address: form.physical_address.trim() || null,
        phone_number: form.phone_number.trim() || null,
      });
      if (error) throw error;
      toast.success("Customer added");
      setForm({ full_name_en: "", full_name_gu: "", physical_address: "", phone_number: "" });
      setOpen(false);
      qc.invalidateQueries({ queryKey: ["customers"] });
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
          <Plus className="mr-1 h-4 w-4" /> Add Customer
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Register Customer · નવો દેણદાર</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label>Full Name (English) *</Label>
            <Input
              required
              value={form.full_name_en}
              onChange={(e) => setForm({ ...form, full_name_en: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>નામ (ગુજરાતી)</Label>
            <Input
              value={form.full_name_gu}
              onChange={(e) => setForm({ ...form, full_name_gu: e.target.value })}
              placeholder="ગુજરાતી માં લખો…"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Phone</Label>
            <Input
              value={form.phone_number}
              onChange={(e) => setForm({ ...form, phone_number: e.target.value })}
              placeholder="+91 …"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Address · સરનામું</Label>
            <Textarea
              rows={3}
              value={form.physical_address}
              onChange={(e) => setForm({ ...form, physical_address: e.target.value })}
            />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save Customer"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
