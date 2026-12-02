import { NextResponse } from "next/server";
import { getFormString, jsonError, readFormPayload, requireApiUser } from "@/lib/api-route";
import { isInvoiceStatus, mapInvoiceSchemaError } from "@/lib/invoices";

async function listInvoices(supabase: NonNullable<Awaited<ReturnType<typeof requireApiUser>>["supabase"]>) {
  const { data, error } = await supabase
    .from("invoices")
    .select("id, number, job_name, customer, address, amount, balance, due_on, status, created_at, updated_at")
    .order("updated_at", { ascending: false });
  if (error) throw new Error(mapInvoiceSchemaError(error.message));
  return data ?? [];
}

export async function GET(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.error || !auth.supabase) return auth.error;
  try {
    const invoices = await listInvoices(auth.supabase);
    return NextResponse.json({ ok: true, invoices });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Failed to load invoices.");
  }
}

export async function POST(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.error || !auth.supabase) return auth.error;

  const { payload } = await readFormPayload(request);
  const number = getFormString(payload, "number");
  const jobName = getFormString(payload, "jobName");
  const customer = getFormString(payload, "customer");
  const address = getFormString(payload, "address");
  const dueOn = getFormString(payload, "dueOn");
  const status = getFormString(payload, "status");
  const amount = Number(getFormString(payload, "amount"));
  const balance = Number(getFormString(payload, "balance"));

  if (!number) return jsonError("Invoice number is required.");
  if (!customer) return jsonError("Customer is required.");
  if (!dueOn) return jsonError("Due date is required.");
  if (!isInvoiceStatus(status)) return jsonError("Select a valid status.");
  if (!Number.isFinite(amount) || amount < 0) return jsonError("Enter a valid amount.");
  if (!Number.isFinite(balance) || balance < 0) return jsonError("Enter a valid balance.");

  const { data, error } = await auth.supabase
    .from("invoices")
    .insert({
      number,
      job_name: jobName,
      customer,
      address,
      amount,
      balance,
      due_on: dueOn,
      status,
    })
    .select("id, number, job_name, customer, address, amount, balance, due_on, status, created_at, updated_at")
    .maybeSingle();

  if (error) return jsonError(mapInvoiceSchemaError(error.message));
  return NextResponse.json({ ok: true, invoice: data });
}

export async function DELETE(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.error || !auth.supabase) return auth.error;

  const { payload } = await readFormPayload(request);
  const invoiceId = getFormString(payload, "invoiceId");
  if (!invoiceId) return jsonError("Missing invoice ID.");

  const { error } = await auth.supabase.from("invoices").delete().eq("id", invoiceId);
  if (error) return jsonError(mapInvoiceSchemaError(error.message));
  return NextResponse.json({ ok: true });
}
