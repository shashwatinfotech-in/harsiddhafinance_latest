
-- Customers (Debtors)
CREATE TABLE public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name_en TEXT NOT NULL,
  full_name_gu TEXT,
  physical_address TEXT,
  phone_number TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Loans (Form 11)
CREATE TABLE public.loans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bill_no TEXT UNIQUE NOT NULL,
  ledger_folio_no TEXT,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  loan_date DATE NOT NULL,
  tenure_value INTEGER NOT NULL DEFAULT 0,
  principal_muddal NUMERIC(14,2) NOT NULL,
  custom_interest_rate NUMERIC(6,2) NOT NULL,
  calculation_basis TEXT NOT NULL CHECK (calculation_basis IN ('DAYS','MONTHS','YEARS')),
  loan_category TEXT NOT NULL DEFAULT 'PERSONAL' CHECK (loan_category IN ('AGRICULTURAL','INDUSTRIAL','PERSONAL','MISCELLANEOUS')),
  collateral_dagina_details TEXT,
  loan_status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (loan_status IN ('ACTIVE','SETTLED','OVERDUE')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_loans_customer ON public.loans(customer_id);
CREATE INDEX idx_loans_date ON public.loans(loan_date);
CREATE INDEX idx_loans_status ON public.loans(loan_status);

-- Ledger Entries (Form 12 - Rokad Mel)
CREATE TABLE public.ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  loan_id UUID NOT NULL REFERENCES public.loans(id) ON DELETE CASCADE,
  transaction_date DATE NOT NULL,
  receipt_form12_no TEXT,
  muddal_paid_credit NUMERIC(14,2) NOT NULL DEFAULT 0,
  vyaj_paid_credit NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_received NUMERIC(14,2) GENERATED ALWAYS AS (muddal_paid_credit + vyaj_paid_credit) STORED,
  entry_flow_type TEXT NOT NULL CHECK (entry_flow_type IN ('DEBIT_DISBURSEMENT','CREDIT_COLLECTION')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_ledger_loan ON public.ledger_entries(loan_id);
CREATE INDEX idx_ledger_date ON public.ledger_entries(transaction_date);

-- updated_at triggers
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

CREATE TRIGGER trg_customers_updated BEFORE UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_loans_updated BEFORE UPDATE ON public.loans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- RLS - internal back-office tool: any authenticated user can manage all rows
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "auth all customers" ON public.customers FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth all loans" ON public.loans FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth all ledger" ON public.ledger_entries FOR ALL TO authenticated USING (true) WITH CHECK (true);
