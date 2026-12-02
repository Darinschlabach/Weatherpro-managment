import { postForm } from "@/lib/client-api";

export type InvoiceCreditMethod = "Credit memo" | "Adjustment" | "Refund" | "Other";

export type InvoiceCredit = {
  id: string;
  date: string;
  method: InvoiceCreditMethod;
  reference: string;
  amount: number;
  qbSynced: boolean;
};

const storagePrefix = "weatherpro-invoice-credits:";

export const creditMethods: InvoiceCreditMethod[] = ["Credit memo", "Adjustment", "Refund", "Other"];

export type InvoiceCreditRow = {
  id: string;
  invoice_id: string;
  credit_date: string;
  method: string;
  reference: string;
  amount: number | string;
  qb_synced: boolean;
};

export function creditsFromRows(rows: InvoiceCreditRow[]): InvoiceCredit[] {
  return rows.map((row) => {
    const amount = typeof row.amount === "number" ? row.amount : Number(row.amount);
    const method = creditMethods.includes(row.method as InvoiceCreditMethod)
      ? (row.method as InvoiceCreditMethod)
      : "Other";
    return {
      id: row.id,
      date: row.credit_date,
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

function parseLegacyCredit(value: unknown): InvoiceCredit | null {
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
  const method = creditMethods.includes(item.method as InvoiceCreditMethod)
    ? (item.method as InvoiceCreditMethod)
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

export function readLegacyInvoiceCredits(invoiceId: string): InvoiceCredit[] {
  if (typeof window === "undefined") return [];
  try {
    const value = JSON.parse(localStorage.getItem(storageKey(invoiceId)) ?? "");
    if (!Array.isArray(value)) return [];
    return value.map(parseLegacyCredit).filter((item): item is InvoiceCredit => item !== null);
  } catch {
    return [];
  }
}

export function clearLegacyInvoiceCredits(invoiceId: string) {
  if (typeof window === "undefined") return;
  localStorage.removeItem(storageKey(invoiceId));
}

export async function fetchInvoiceCredits(invoiceId: string) {
  const response = await fetch(`/api/invoices/credits?invoiceId=${encodeURIComponent(invoiceId)}`, {
    method: "GET",
    cache: "no-store",
  });
  const payload = (await response.json().catch(() => null)) as
    | { ok?: boolean; error?: string; credits?: InvoiceCreditRow[] }
    | null;
  if (!response.ok || !payload?.ok) {
    throw new Error(payload?.error || "Failed to load credits.");
  }
  return creditsFromRows(payload.credits ?? []);
}

export async function saveInvoiceCredits(invoiceId: string, credits: InvoiceCredit[]) {
  const formData = new FormData();
  formData.set("invoiceId", invoiceId);
  formData.set("credits", JSON.stringify(credits));
  const payload = await postForm("/api/invoices/credits", formData);
  clearLegacyInvoiceCredits(invoiceId);
  return creditsFromRows((payload.credits as InvoiceCreditRow[] | undefined) ?? []);
}

export function creditsTotal(credits: InvoiceCredit[]) {
  return Math.round(credits.reduce((sum, credit) => sum + credit.amount, 0) * 100) / 100;
}
