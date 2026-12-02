import { postForm } from "@/lib/client-api";

export type InvoicePaymentMethod = "Check" | "Cash" | "Card" | "ACH" | "Other";

export type InvoicePayment = {
  id: string;
  date: string;
  method: InvoicePaymentMethod;
  reference: string;
  amount: number;
  qbSynced: boolean;
};

const storagePrefix = "weatherpro-invoice-payments:";

export const paymentMethods: InvoicePaymentMethod[] = ["Check", "Cash", "Card", "ACH", "Other"];

export type InvoicePaymentRow = {
  id: string;
  invoice_id: string;
  payment_date: string;
  method: string;
  reference: string;
  amount: number | string;
  qb_synced: boolean;
};

export function paymentsFromRows(rows: InvoicePaymentRow[]): InvoicePayment[] {
  return rows.map((row) => {
    const amount = typeof row.amount === "number" ? row.amount : Number(row.amount);
    const method = paymentMethods.includes(row.method as InvoicePaymentMethod)
      ? (row.method as InvoicePaymentMethod)
      : "Other";
    return {
      id: row.id,
      date: row.payment_date,
      method,
      reference: row.reference ?? "",
      amount: Number.isFinite(amount) ? amount : 0,
      qbSynced: row.qb_synced === true,
    };
  });
}

function storageKey(invoiceId: string) {
  return `${storagePrefix}${invoiceId}`;
}

function parseLegacyPayment(value: unknown): InvoicePayment | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string, unknown>;
  if (
    typeof item.id !== "string" ||
    typeof item.date !== "string" ||
    typeof item.method !== "string" ||
    typeof item.reference !== "string" ||
    typeof item.amount !== "number" ||
    !Number.isFinite(item.amount)
  ) {
    return null;
  }
  const method = paymentMethods.includes(item.method as InvoicePaymentMethod)
    ? (item.method as InvoicePaymentMethod)
    : "Other";
  return {
    id: item.id,
    date: item.date,
    method,
    reference: item.reference,
    amount: item.amount,
    qbSynced: item.qbSynced === true,
  };
}

export function readLegacyInvoicePayments(invoiceId: string): InvoicePayment[] {
  if (typeof window === "undefined") return [];
  try {
    const value = JSON.parse(localStorage.getItem(storageKey(invoiceId)) ?? "");
    if (!Array.isArray(value)) return [];
    return value.map(parseLegacyPayment).filter((item): item is InvoicePayment => item !== null);
  } catch {
    return [];
  }
}

export function clearLegacyInvoicePayments(invoiceId: string) {
  if (typeof window === "undefined") return;
  localStorage.removeItem(storageKey(invoiceId));
}

export async function fetchInvoicePayments(invoiceId: string) {
  const response = await fetch(`/api/invoices/payments?invoiceId=${encodeURIComponent(invoiceId)}`, {
    method: "GET",
    cache: "no-store",
  });
  const payload = (await response.json().catch(() => null)) as
    | { ok?: boolean; error?: string; payments?: InvoicePaymentRow[] }
    | null;
  if (!response.ok || !payload?.ok) {
    throw new Error(payload?.error || "Failed to load payments.");
  }
  return paymentsFromRows(payload.payments ?? []);
}

export async function saveInvoicePayments(invoiceId: string, payments: InvoicePayment[]) {
  const formData = new FormData();
  formData.set("invoiceId", invoiceId);
  formData.set("payments", JSON.stringify(payments));
  const payload = await postForm("/api/invoices/payments", formData);
  clearLegacyInvoicePayments(invoiceId);
  return paymentsFromRows((payload.payments as InvoicePaymentRow[] | undefined) ?? []);
}

export function paymentsTotal(payments: InvoicePayment[]) {
  return Math.round(payments.reduce((sum, payment) => sum + payment.amount, 0) * 100) / 100;
}
