import { notFound } from "next/navigation";
import { QuoteDetail } from "@/components/quotes/QuoteDetail";
import { requireUser } from "@/lib/auth";
import { mapQuoteSchemaError, quoteFromRow, type QuoteRow } from "@/lib/quotes";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type QuoteDetailPageProps = {
  params: Promise<{ quoteId: string }>;
};

export default async function QuoteDetailPage({ params }: QuoteDetailPageProps) {
  await requireUser();
  const { quoteId } = await params;
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("quotes")
    .select("id, number, job_name, customer, address, amount, status, created_at, updated_at")
    .eq("id", quoteId)
    .maybeSingle();

  if (error) {
    return (
      <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
        {mapQuoteSchemaError(error.message)}
      </p>
    );
  }

  if (!data) notFound();

  return <QuoteDetail quote={quoteFromRow(data as QuoteRow)} />;
}
