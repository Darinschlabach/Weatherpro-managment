import { NextResponse } from "next/server";
import { getFormString, jsonError, readFormPayload, requireApiUser } from "@/lib/api-route";
import { mapInvoiceSchemaError } from "@/lib/invoices";
import type { InvoiceCredit } from "@/lib/invoiceCredits";

async function listCredits(
  supabase: NonNullable<Awaited<ReturnType<typeof requireApiUser>>["supabase"]>,
  invoiceId: string,
) {
  const { data, error } = await supabase
    .from("invoice_credits")
    .select("id, invoice_id, credit_date, method, reference, amount, qb_synced")
    .eq("invoice_id", invoiceId)
    .order("credit_date", { ascending: true });
  if (error) throw new Error(mapInvoiceSchemaError(error.message));
  return data ?? [];
}

export async function GET(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.error || !auth.supabase) return auth.error;

  const invoiceId = new URL(request.url).searchParams.get("invoiceId")?.trim() ?? "";
  if (!invoiceId) return jsonError("Missing invoice ID.");

  try {
    const credits = await listCredits(auth.supabase, invoiceId);
    return NextResponse.json({ ok: true, credits });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Failed to load credits.");
  }
}

export async function POST(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.error || !auth.supabase) return auth.error;

  const { payload } = await readFormPayload(request);
  const invoiceId = getFormString(payload, "invoiceId");
  const rawCredits = getFormString(payload, "credits");
  if (!invoiceId) return jsonError("Missing invoice ID.");
  if (!rawCredits) return jsonError("Missing credits.");

  let credits: InvoiceCredit[];
  try {
    const parsed = JSON.parse(rawCredits) as InvoiceCredit[];
    if (!Array.isArray(parsed)) throw new Error("Invalid credits");
    credits = parsed;
  } catch {
    return jsonError("Invalid credits payload.");
  }

  const { error: deleteError } = await auth.supabase.from("invoice_credits").delete().eq("invoice_id", invoiceId);
  if (deleteError) return jsonError(mapInvoiceSchemaError(deleteError.message));

  if (credits.length > 0) {
    const rows = credits.map((credit) => ({
      id: credit.id,
      invoice_id: invoiceId,
      credit_date: credit.date,
      method: credit.method,
      reference: credit.reference,
      amount: credit.amount,
      qb_synced: credit.qbSynced === true,
    }));
    const { error } = await auth.supabase.from("invoice_credits").insert(rows);
    if (error) return jsonError(mapInvoiceSchemaError(error.message));
  }

  try {
    const saved = await listCredits(auth.supabase, invoiceId);
    return NextResponse.json({ ok: true, credits: saved });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Failed to save credits.");
  }
}
