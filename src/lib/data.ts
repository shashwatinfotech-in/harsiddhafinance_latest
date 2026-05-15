import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type Customer = {
  id: string;
  full_name_en: string;
  full_name_gu: string | null;
  physical_address: string | null;
  phone_number: string | null;
};

export type Loan = {
  id: string;
  bill_no: string;
  ledger_folio_no: string | null;
  customer_id: string;
  loan_date: string;
  tenure_value: number;
  principal_muddal: number;
  custom_interest_rate: number;
  calculation_basis: "DAYS" | "MONTHS" | "YEARS";
  loan_category: "AGRICULTURAL" | "INDUSTRIAL" | "PERSONAL" | "MISCELLANEOUS";
  collateral_dagina_details: string | null;
  loan_status: "ACTIVE" | "SETTLED" | "OVERDUE";
  customer?: Customer;
};

export type Ledger = {
  id: string;
  loan_id: string;
  transaction_date: string;
  receipt_form12_no: string | null;
  muddal_paid_credit: number;
  vyaj_paid_credit: number;
  total_received: number;
  entry_flow_type: "DEBIT_DISBURSEMENT" | "CREDIT_COLLECTION";
  notes: string | null;
};

export const useCustomers = () =>
  useQuery({
    queryKey: ["customers"],
    queryFn: async (): Promise<Customer[]> => {
      const { data, error } = await supabase.from("customers").select("*").order("full_name_en");
      if (error) throw error;
      return data as Customer[];
    },
  });

export const useLoans = () =>
  useQuery({
    queryKey: ["loans"],
    queryFn: async (): Promise<Loan[]> => {
      const { data, error } = await supabase
        .from("loans")
        .select("*, customer:customers(*)")
        .order("loan_date", { ascending: false });
      if (error) throw error;
      return data as Loan[];
    },
  });

export const useLoan = (id: string | undefined) =>
  useQuery({
    queryKey: ["loan", id],
    enabled: !!id,
    queryFn: async (): Promise<Loan> => {
      const { data, error } = await supabase
        .from("loans")
        .select("*, customer:customers(*)")
        .eq("id", id!)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Loan not found");
      return data as Loan;
    },
  });

export const useLedger = (loanId: string | undefined) =>
  useQuery({
    queryKey: ["ledger", loanId],
    enabled: !!loanId,
    queryFn: async (): Promise<Ledger[]> => {
      const { data, error } = await supabase
        .from("ledger_entries")
        .select("*")
        .eq("loan_id", loanId!)
        .order("transaction_date", { ascending: true });
      if (error) throw error;
      return data as Ledger[];
    },
  });

export const useAllLedger = () =>
  useQuery({
    queryKey: ["ledger-all"],
    queryFn: async (): Promise<Ledger[]> => {
      const { data, error } = await supabase
        .from("ledger_entries")
        .select("*")
        .order("transaction_date", { ascending: false });
      if (error) throw error;
      return data as Ledger[];
    },
  });
