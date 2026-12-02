import { notFound } from "next/navigation";
import { InvoiceDetail } from "@/components/invoices/InvoiceDetail";
import { requireUser } from "@/lib/auth";
import { invoiceFromRow, mapInvoiceSchemaError, type InvoiceRow } from "@/lib/invoices";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type InvoiceDetailPageProps = {
  params: Promise<{ invoiceId: string }>;
};

export default async function InvoiceDetailPage({ params }: InvoiceDetailPageProps) {
  await requireUser();
  const { invoiceId } = await params;
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("invoices")
    .select("id, number, job_name, customer, address, amount, balance, due_on, status, created_at, updated_at")
    .eq("id", invoiceId)
    .maybeSingle();

  if (error) {
    return (
      <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
        {mapInvoiceSchemaError(error.message)}
      </p>
    );
  }

  if (!data) notFound();

  return <InvoiceDetail invoice={invoiceFromRow(data as InvoiceRow)} />;
}
