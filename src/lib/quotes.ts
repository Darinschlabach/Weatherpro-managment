import { asNumber, hoursAgoFromTimestamp, mapSchemaMissingError, postForm } from "@/lib/client-api";
import type { QuoteStatusDb } from "@/types/database";

export const quoteStatuses = ["draft", "sent", "approved", "lost"] as const;

export type QuoteStatus = (typeof quoteStatuses)[number];

export type Quote = {
  id: string;
  number: string;
  jobName: string;
  customer: string;
  address: string;
  amount: number;
  status: QuoteStatus;
  updatedHoursAgo: number;
  updatedAt?: string;
};

export const quoteStatusFilters = ["all", "draft", "sent", "approved"] as const;

export type QuoteStatusFilter = (typeof quoteStatusFilters)[number];

export const quoteDateRanges = [
  { id: "all", label: "All time", maxHours: null },
  { id: "24h", label: "Last 24 hours", maxHours: 24 },
  { id: "7d", label: "Last 7 days", maxHours: 24 * 7 },
  { id: "30d", label: "Last 30 days", maxHours: 24 * 30 },
  { id: "90d", label: "Last 90 days", maxHours: 24 * 90 },
] as const;

export type QuoteDateRangeId = (typeof quoteDateRanges)[number]["id"];

export type QuoteRow = {
  id: string;
  number: string;
  job_name: string;
  customer: string;
  address: string;
  amount: number | string;
  status: QuoteStatusDb | string;
  created_at?: string;
  updated_at?: string;
};

export function mapQuoteSchemaError(message: string) {
  return mapSchemaMissingError(
    message,
    "The quotes table is missing. Run supabase/migrations/0008_shared_ops.sql in the Supabase SQL Editor, then refresh.",
  );
}

export function isQuoteStatus(value: string): value is QuoteStatus {
  return (quoteStatuses as readonly string[]).includes(value);
}

export function quoteFromRow(row: QuoteRow): Quote {
  const updatedAt = row.updated_at ?? null;
  return {
    id: row.id,
    number: row.number,
    jobName: row.job_name ?? "",
    customer: row.customer ?? "",
    address: row.address ?? "",
    amount: asNumber(row.amount),
    status: isQuoteStatus(row.status) ? row.status : "draft",
    updatedHoursAgo: hoursAgoFromTimestamp(updatedAt),
    updatedAt: updatedAt ?? undefined,
  };
}

export function quotesFromRows(rows: QuoteRow[]) {
  return rows.map(quoteFromRow);
}

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export function formatQuoteAmount(amount: number) {
  return currency.format(amount);
}

export function formatQuoteUpdated(hoursAgo: number) {
  if (hoursAgo < 1) return "just now";
  if (hoursAgo < 24) return `${Math.round(hoursAgo)}h ago`;
  const days = Math.round(hoursAgo / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.round(days / 7);
  return `${weeks}w ago`;
}

export function quoteStatusLabel(status: QuoteStatus) {
  switch (status) {
    case "draft":
      return "Draft";
    case "sent":
      return "Sent";
    case "approved":
      return "Approved";
    case "lost":
      return "Lost";
  }
}

export function nextQuoteNumber(quotes: Quote[]) {
  const max = quotes.reduce((highest, quote) => {
    const value = Number(quote.number.replace(/^Q-/, ""));
    return Number.isFinite(value) ? Math.max(highest, value) : highest;
  }, 26000);
  return `Q-${max + 1}`;
}

export async function createQuoteRecord(input: {
  number: string;
  jobName: string;
  customer: string;
  address: string;
  amount: number;
  status: QuoteStatus;
}) {
  const formData = new FormData();
  formData.set("number", input.number);
  formData.set("jobName", input.jobName);
  formData.set("customer", input.customer);
  formData.set("address", input.address);
  formData.set("amount", String(input.amount));
  formData.set("status", input.status);
  const payload = await postForm("/api/quotes", formData);
  return quoteFromRow(payload.quote as QuoteRow);
}

export async function deleteQuoteRecord(quoteId: string) {
  const formData = new FormData();
  formData.set("quoteId", quoteId);
  await postForm("/api/quotes", formData, "DELETE");
}
