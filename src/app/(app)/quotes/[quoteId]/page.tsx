"use client";

import { useParams } from "next/navigation";
import { QuoteDetail } from "@/components/quotes/QuoteDetail";

export default function QuoteDetailPage() {
  const params = useParams<{ quoteId: string }>();
  const quoteId = Array.isArray(params.quoteId) ? params.quoteId[0] : params.quoteId;

  return <QuoteDetail quoteId={quoteId ?? ""} />;
}
