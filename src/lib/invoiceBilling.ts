import { postForm } from "@/lib/client-api";

export type InvoiceBillingLineItem = {
  id: string;
  description: string;
  unitPrice: number;
  qty: number | null;
  source: "catalogue" | "misc";
  catalogueItemId?: string;
  locked?: boolean;
};

const storagePrefix = "weatherpro-invoice-billing:";

export type InvoiceBillingRow = {
  id: string;
  invoice_id: string;
  description: string;
  unit_price: number | string;
  qty: number | string | null;
  source: "catalogue" | "misc" | string;
  catalogue_item_id: string | null;
  locked: boolean;
  sort_order?: number | null;
};

export function billingItemsFromRows(rows: InvoiceBillingRow[]): InvoiceBillingLineItem[] {
  return [...rows]
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .map((row) => {
      const unitPrice = typeof row.unit_price === "number" ? row.unit_price : Number(row.unit_price);
      const qty =
        row.qty === null || row.qty === undefined
          ? null
          : typeof row.qty === "number"
            ? row.qty
            : Number(row.qty);
      return {
        id: row.id,
        description: row.description,
        unitPrice: Number.isFinite(unitPrice) ? unitPrice : 0,
        qty: qty !== null && Number.isFinite(qty) ? qty : null,
        source: row.source === "misc" ? "misc" : "catalogue",
        catalogueItemId: row.catalogue_item_id ?? undefined,
        locked: row.locked === true,
      };
    });
}

function storageKey(invoiceId: string) {
  return `${storagePrefix}${invoiceId}`;
}

function parseLegacyLineItem(value: unknown): InvoiceBillingLineItem | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string, unknown>;
  if (typeof item.id !== "string" || typeof item.description !== "string") return null;
  const unitPrice =
    typeof item.unitPrice === "number"
      ? item.unitPrice
      : typeof item.unit_price === "number"
        ? item.unit_price
        : null;
  if (unitPrice === null || !Number.isFinite(unitPrice)) return null;
  const qty =
    item.qty === null || item.qty === undefined
      ? null
      : typeof item.qty === "number" && Number.isFinite(item.qty)
        ? item.qty
        : null;
  const source = item.source === "misc" ? "misc" : "catalogue";
  return {
    id: item.id,
    description: item.description,
    unitPrice,
    qty,
    source,
    catalogueItemId: typeof item.catalogueItemId === "string" ? item.catalogueItemId : undefined,
    locked: item.locked === true,
  };
}

export function readLegacyInvoiceBillingItems(invoiceId: string): InvoiceBillingLineItem[] {
  if (typeof window === "undefined") return [];
  try {
    const value = JSON.parse(localStorage.getItem(storageKey(invoiceId)) ?? "");
    if (!Array.isArray(value)) return [];
    return value.map(parseLegacyLineItem).filter((item): item is InvoiceBillingLineItem => item !== null);
  } catch {
    return [];
  }
}

export function clearLegacyInvoiceBillingItems(invoiceId: string) {
  if (typeof window === "undefined") return;
  localStorage.removeItem(storageKey(invoiceId));
}

export async function fetchInvoiceBillingItems(invoiceId: string) {
  const response = await fetch(`/api/invoices/billing?invoiceId=${encodeURIComponent(invoiceId)}`, {
    method: "GET",
    cache: "no-store",
  });
  const payload = (await response.json().catch(() => null)) as
    | { ok?: boolean; error?: string; items?: InvoiceBillingRow[] }
    | null;
  if (!response.ok || !payload?.ok) {
    throw new Error(payload?.error || "Failed to load billing items.");
  }
  return billingItemsFromRows(payload.items ?? []);
}

export async function saveInvoiceBillingItems(invoiceId: string, items: InvoiceBillingLineItem[]) {
  const formData = new FormData();
  formData.set("invoiceId", invoiceId);
  formData.set("items", JSON.stringify(items));
  const payload = await postForm("/api/invoices/billing", formData);
  clearLegacyInvoiceBillingItems(invoiceId);
  return billingItemsFromRows((payload.items as InvoiceBillingRow[] | undefined) ?? []);
}

export function lineAmount(item: InvoiceBillingLineItem) {
  if (item.qty === null || item.qty <= 0) return 0;
  return Math.round(item.qty * item.unitPrice * 100) / 100;
}

export function billingSubtotal(items: InvoiceBillingLineItem[]) {
  return Math.round(items.reduce((sum, item) => sum + lineAmount(item), 0) * 100) / 100;
}
