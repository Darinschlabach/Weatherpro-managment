import { QuotesBoard } from "@/components/quotes/QuotesBoard";
import { requireUser } from "@/lib/auth";
import { mapQuoteSchemaError, quotesFromRows, type QuoteRow } from "@/lib/quotes";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function QuotesPage() {
  await requireUser();
  const supabase = await createSupabaseServerClient();
  let loadError: string | undefined;

  const { data, error } = await supabase
    .from("quotes")
    .select("id, number, job_name, customer, address, amount, status, created_at, updated_at")
    .order("updated_at", { ascending: false });

  if (error) loadError = mapQuoteSchemaError(error.message);

  return <QuotesBoard initialQuotes={quotesFromRows((data ?? []) as QuoteRow[])} loadError={loadError} />;
}
