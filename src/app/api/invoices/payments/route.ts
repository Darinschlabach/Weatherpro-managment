import { NextResponse } from "next/server";
import { getFormString, jsonError, readFormPayload, requireApiUser } from "@/lib/api-route";
import { mapInvoiceSchemaError } from "@/lib/invoices";
import type { InvoicePayment } from "@/lib/invoicePayments";

async function listPayments(
  supabase: NonNullable<Awaited<ReturnType<typeof requireApiUser>>["supabase"]>,
  invoiceId: string,
) {
  const { data, error } = await supabase
    .from("invoice_payments")
    .select("id, invoice_id, payment_date, method, reference, amount, qb_synced")
    .eq("invoice_id", invoiceId)
    .order("payment_date", { ascending: true });
  if (error) throw new Error(mapInvoiceSchemaError(error.message));
  return data ?? [];
}

export async function GET(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.error || !auth.supabase) return auth.error;

  const invoiceId = new URL(request.url).searchParams.get("invoiceId")?.trim() ?? "";
  if (!invoiceId) return jsonError("Missing invoice ID.");

  try {
    const payments = await listPayments(auth.supabase, invoiceId);
    return NextResponse.json({ ok: true, payments });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Failed to load payments.");
  }
}

export async function POST(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.error || !auth.supabase) return auth.error;

  const { payload } = await readFormPayload(request);
  const invoiceId = getFormString(payload, "invoiceId");
  const rawPayments = getFormString(payload, "payments");
  if (!invoiceId) return jsonError("Missing invoice ID.");
  if (!rawPayments) return jsonError("Missing payments.");

  let payments: InvoicePayment[];
  try {
    const parsed = JSON.parse(rawPayments) as InvoicePayment[];
    if (!Array.isArray(parsed)) throw new Error("Invalid payments");
    payments = parsed;
  } catch {
    return jsonError("Invalid payments payload.");
  }

  const { error: deleteError } = await auth.supabase.from("invoice_payments").delete().eq("invoice_id", invoiceId);
  if (deleteError) return jsonError(mapInvoiceSchemaError(deleteError.message));

  if (payments.length > 0) {
    const rows = payments.map((payment) => ({
      id: payment.id,
      invoice_id: invoiceId,
      payment_date: payment.date,
      method: payment.method,
      reference: payment.reference,
      amount: payment.amount,
      qb_synced: payment.qbSynced === true,
    }));
    const { error } = await auth.supabase.from("invoice_payments").insert(rows);
    if (error) return jsonError(mapInvoiceSchemaError(error.message));
  }

  try {
    const saved = await listPayments(auth.supabase, invoiceId);
    return NextResponse.json({ ok: true, payments: saved });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Failed to save payments.");
  }
}
