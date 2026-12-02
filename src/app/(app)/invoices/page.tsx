import { InvoicesBoard } from "@/components/invoices/InvoicesBoard";
import { requireUser } from "@/lib/auth";
import { invoicesFromRows, mapInvoiceSchemaError, type InvoiceRow } from "@/lib/invoices";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function InvoicesPage() {
  await requireUser();
  const supabase = await createSupabaseServerClient();
  let loadError: string | undefined;

  const { data, error } = await supabase
    .from("invoices")
    .select("id, number, job_name, customer, address, amount, balance, due_on, status, created_at, updated_at")
    .order("updated_at", { ascending: false });

  if (error) {
    loadError = mapInvoiceSchemaError(error.message);
  }

  return <InvoicesBoard initialInvoices={invoicesFromRows((data ?? []) as InvoiceRow[])} loadError={loadError} />;
}
