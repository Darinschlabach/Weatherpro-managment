"use client";

import { useParams } from "next/navigation";
import { InvoiceDetail } from "@/components/invoices/InvoiceDetail";

export default function InvoiceDetailPage() {
  const params = useParams<{ invoiceId: string }>();
  const invoiceId = Array.isArray(params.invoiceId) ? params.invoiceId[0] : params.invoiceId;

  return <InvoiceDetail invoiceId={invoiceId ?? ""} />;
}
