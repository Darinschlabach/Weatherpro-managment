import { asNumber, hoursAgoFromTimestamp, mapSchemaMissingError, postForm } from "@/lib/client-api";
import type { InvoiceStatusDb } from "@/types/database";

export const invoiceStatuses = ["unpaid", "overdue", "paid"] as const;

export type InvoiceStatus = (typeof invoiceStatuses)[number];

export type Invoice = {
  id: string;
  number: string;
  jobName: string;
  customer: string;
  address: string;
  amount: number;
  balance: number;
  dueOn: string;
  status: InvoiceStatus;
  updatedHoursAgo: number | null;
  updatedOn: string | null;
  updatedAt?: string;
};

export const invoiceStatusFilters = ["all", "unpaid", "overdue", "paid"] as const;

export type InvoiceStatusFilter = (typeof invoiceStatusFilters)[number];

export type InvoiceListFilter = InvoiceStatusFilter | "outstanding";

export const invoiceDateRanges = [
  { id: "all", label: "All time", maxHours: null },
  { id: "24h", label: "Last 24 hours", maxHours: 24 },
  { id: "7d", label: "Last 7 days", maxHours: 24 * 7 },
  { id: "30d", label: "Last 30 days", maxHours: 24 * 30 },
  { id: "90d", label: "Last 90 days", maxHours: 24 * 90 },
] as const;

export type InvoiceDateRangeId = (typeof invoiceDateRanges)[number]["id"];

const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

export type InvoiceRow = {
  id: string;
  number: string;
  job_name: string;
  customer: string;
  address: string;
  amount: number | string;
  balance: number | string;
  due_on: string;
  status: InvoiceStatusDb | string;
  created_at?: string;
  updated_at?: string;
};

export function mapInvoiceSchemaError(message: string) {
  return mapSchemaMissingError(
    message,
    "The invoices tables are missing. Run supabase/migrations/0008_shared_ops.sql in the Supabase SQL Editor, then refresh.",
  );
}

export function isInvoiceStatus(value: string): value is InvoiceStatus {
  return (invoiceStatuses as readonly string[]).includes(value);
}

export function invoiceFromRow(row: InvoiceRow): Invoice {
  const updatedAt = row.updated_at ?? null;
  return {
    id: row.id,
    number: row.number,
    jobName: row.job_name ?? "",
    customer: row.customer ?? "",
    address: row.address ?? "",
    amount: asNumber(row.amount),
    balance: asNumber(row.balance),
    dueOn: row.due_on,
    status: isInvoiceStatus(row.status) ? row.status : "unpaid",
    updatedHoursAgo: hoursAgoFromTimestamp(updatedAt),
    updatedOn: null,
    updatedAt: updatedAt ?? undefined,
  };
}

export function invoicesFromRows(rows: InvoiceRow[]) {
  return rows.map(invoiceFromRow);
}

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export function formatInvoiceAmount(amount: number) {
  return currency.format(amount);
}

export function formatInvoiceDueDate(isoDate: string) {
  const [year, month, day] = isoDate.split("-").map(Number);
  const monthName = monthNames[(month ?? 1) - 1] ?? "";
  return `${monthName} ${day}, ${year}`;
}

export function formatInvoiceUpdated(invoice: Pick<Invoice, "updatedHoursAgo" | "updatedOn" | "updatedAt">) {
  if (invoice.updatedOn) {
    const [, month, day] = invoice.updatedOn.split("-").map(Number);
    const monthName = monthNames[(month ?? 1) - 1] ?? "";
    return `${monthName} ${day}`;
  }

  const hoursAgo = invoice.updatedHoursAgo ?? hoursAgoFromTimestamp(invoice.updatedAt);
  if (hoursAgo < 1) return "just now";
  if (hoursAgo < 24) return `${Math.round(hoursAgo)}h ago`;
  const days = Math.round(hoursAgo / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.round(days / 7);
  return `${weeks}w ago`;
}

export function invoiceUpdatedHours(
  invoice: Pick<Invoice, "updatedHoursAgo" | "updatedOn" | "updatedAt">,
  now = Date.now(),
) {
  if (invoice.updatedHoursAgo != null) return invoice.updatedHoursAgo;
  if (invoice.updatedAt) return hoursAgoFromTimestamp(invoice.updatedAt, now);
  if (!invoice.updatedOn) return 0;
  const [year, month, day] = invoice.updatedOn.split("-").map(Number);
  const updatedAt = Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1);
  return Math.max(0, (now - updatedAt) / (60 * 60 * 1000));
}

export function invoiceStatusLabel(status: InvoiceStatus) {
  switch (status) {
    case "unpaid":
      return "Unpaid";
    case "overdue":
      return "Overdue";
    case "paid":
      return "Paid";
  }
}

export function displayJobName(jobName: string) {
  const trimmed = jobName.trim();
  return trimmed ? trimmed : "—";
}

export function nextInvoiceNumber(invoices: Invoice[]) {
  const max = invoices.reduce((highest, invoice) => {
    const value = Number(invoice.number.replace(/^INV-/, ""));
    return Number.isFinite(value) ? Math.max(highest, value) : highest;
  }, 26000);
  return `INV-${max + 1}`;
}

export async function createInvoiceRecord(input: {
  number: string;
  jobName: string;
  customer: string;
  address: string;
  amount: number;
  balance: number;
  dueOn: string;
  status: InvoiceStatus;
}) {
  const formData = new FormData();
  formData.set("number", input.number);
  formData.set("jobName", input.jobName);
  formData.set("customer", input.customer);
  formData.set("address", input.address);
  formData.set("amount", String(input.amount));
  formData.set("balance", String(input.balance));
  formData.set("dueOn", input.dueOn);
  formData.set("status", input.status);
  const payload = await postForm("/api/invoices", formData);
  return invoiceFromRow(payload.invoice as InvoiceRow);
}

export async function deleteInvoiceRecord(invoiceId: string) {
  const formData = new FormData();
  formData.set("invoiceId", invoiceId);
  await postForm("/api/invoices", formData, "DELETE");
}
