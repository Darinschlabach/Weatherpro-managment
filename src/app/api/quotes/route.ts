import { NextResponse } from "next/server";
import { getFormString, jsonError, readFormPayload, requireApiUser } from "@/lib/api-route";
import { isQuoteStatus, mapQuoteSchemaError } from "@/lib/quotes";

export async function GET(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.error || !auth.supabase) return auth.error;

  const { data, error } = await auth.supabase
    .from("quotes")
    .select("id, number, job_name, customer, address, amount, status, created_at, updated_at")
    .order("updated_at", { ascending: false });
  if (error) return jsonError(mapQuoteSchemaError(error.message));
  return NextResponse.json({ ok: true, quotes: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.error || !auth.supabase) return auth.error;

  const { payload } = await readFormPayload(request);
  const number = getFormString(payload, "number");
  const jobName = getFormString(payload, "jobName");
  const customer = getFormString(payload, "customer");
  const address = getFormString(payload, "address");
  const status = getFormString(payload, "status");
  const amount = Number(getFormString(payload, "amount"));

  if (!number) return jsonError("Quote number is required.");
  if (!customer) return jsonError("Customer is required.");
  if (!isQuoteStatus(status)) return jsonError("Select a valid status.");
  if (!Number.isFinite(amount) || amount < 0) return jsonError("Enter a valid amount.");

  const { data, error } = await auth.supabase
    .from("quotes")
    .insert({
      number,
      job_name: jobName,
      customer,
      address,
      amount,
      status,
    })
    .select("id, number, job_name, customer, address, amount, status, created_at, updated_at")
    .maybeSingle();

  if (error) return jsonError(mapQuoteSchemaError(error.message));
  return NextResponse.json({ ok: true, quote: data });
}

export async function DELETE(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.error || !auth.supabase) return auth.error;

  const { payload } = await readFormPayload(request);
  const quoteId = getFormString(payload, "quoteId");
  if (!quoteId) return jsonError("Missing quote ID.");

  const { error } = await auth.supabase.from("quotes").delete().eq("id", quoteId);
  if (error) return jsonError(mapQuoteSchemaError(error.message));
  return NextResponse.json({ ok: true });
}
