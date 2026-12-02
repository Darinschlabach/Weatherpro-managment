import { NextResponse } from "next/server";
import { getFormString, jsonError, readFormPayload, requireApiUser } from "@/lib/api-route";
import { mapInvoiceSchemaError } from "@/lib/invoices";
import type { InvoiceBillingLineItem } from "@/lib/invoiceBilling";

async function listBilling(
  supabase: NonNullable<Awaited<ReturnType<typeof requireApiUser>>["supabase"]>,
  invoiceId: string,
) {
  const { data, error } = await supabase
    .from("invoice_billing_items")
    .select("id, invoice_id, description, unit_price, qty, source, catalogue_item_id, locked, sort_order")
    .eq("invoice_id", invoiceId)
    .order("sort_order", { ascending: true });
  if (error) throw new Error(mapInvoiceSchemaError(error.message));
  return data ?? [];
}

export async function GET(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.error || !auth.supabase) return auth.error;

  const invoiceId = new URL(request.url).searchParams.get("invoiceId")?.trim() ?? "";
  if (!invoiceId) return jsonError("Missing invoice ID.");

  try {
    const items = await listBilling(auth.supabase, invoiceId);
    return NextResponse.json({ ok: true, items });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Failed to load billing items.");
  }
}

export async function POST(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.error || !auth.supabase) return auth.error;

  const { payload } = await readFormPayload(request);
  const invoiceId = getFormString(payload, "invoiceId");
  const rawItems = getFormString(payload, "items");
  if (!invoiceId) return jsonError("Missing invoice ID.");
  if (!rawItems) return jsonError("Missing billing items.");

  let items: InvoiceBillingLineItem[];
  try {
    const parsed = JSON.parse(rawItems) as InvoiceBillingLineItem[];
    if (!Array.isArray(parsed)) throw new Error("Invalid items");
    items = parsed;
  } catch {
    return jsonError("Invalid billing items payload.");
  }

  const { error: deleteError } = await auth.supabase.from("invoice_billing_items").delete().eq("invoice_id", invoiceId);
  if (deleteError) return jsonError(mapInvoiceSchemaError(deleteError.message));

  if (items.length > 0) {
    const rows = items.map((item, index) => ({
      id: item.id,
      invoice_id: invoiceId,
      description: item.description,
      unit_price: item.unitPrice,
      qty: item.qty,
      source: (item.source === "misc" ? "misc" : "catalogue") as "catalogue" | "misc",
      catalogue_item_id: item.catalogueItemId ?? null,
      locked: item.locked === true,
      sort_order: index,
    }));
    const { error } = await auth.supabase.from("invoice_billing_items").insert(rows);
    if (error) return jsonError(mapInvoiceSchemaError(error.message));
  }

  try {
    const saved = await listBilling(auth.supabase, invoiceId);
    return NextResponse.json({ ok: true, items: saved });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Failed to save billing items.");
  }
}
