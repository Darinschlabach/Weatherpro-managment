import { mapSchemaMissingError, postForm } from "@/lib/client-api";
import type { PricingColumnDb } from "@/types/database";

export const pricingColumns = ["House", "Shop", "Chicken barn", "Prep", "Miscellaneous"] as const;

export type PricingColumn = (typeof pricingColumns)[number];

export type PricingLineItem = {
  id: string;
  description: string;
  price: number;
};

export type PricingCatalogue = Record<PricingColumn, PricingLineItem[]>;

const storageKey = "weatherpro-pricing-catalogue";
const importFlagKey = "weatherpro-pricing-catalogue-imported";

export function emptyPricingCatalogue(): PricingCatalogue {
  return {
    House: [],
    Shop: [],
    "Chicken barn": [],
    Prep: [],
    Miscellaneous: [],
  };
}

export function isPricingColumn(value: string): value is PricingColumn {
  return (pricingColumns as readonly string[]).includes(value);
}

export function mapCatalogueSchemaError(message: string) {
  return mapSchemaMissingError(
    message,
    "The pricing catalogue table is missing. Run supabase/migrations/0008_shared_ops.sql in the Supabase SQL Editor, then refresh.",
  );
}

export type PricingCatalogueRow = {
  id: string;
  pricing_column: PricingColumnDb | string;
  description: string;
  price: number | string;
  sort_order?: number | null;
};

export function catalogueFromRows(rows: PricingCatalogueRow[]): PricingCatalogue {
  const next = emptyPricingCatalogue();
  const sorted = [...rows].sort((a, b) => {
    const order = (a.sort_order ?? 0) - (b.sort_order ?? 0);
    if (order !== 0) return order;
    return a.description.localeCompare(b.description);
  });
  for (const row of sorted) {
    if (!isPricingColumn(row.pricing_column)) continue;
    const price = typeof row.price === "number" ? row.price : Number(row.price);
    if (!Number.isFinite(price)) continue;
    next[row.pricing_column].push({
      id: row.id,
      description: row.description,
      price,
    });
  }
  return next;
}

function parseLegacyLineItem(value: unknown): PricingLineItem | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string, unknown>;
  if (typeof item.id !== "string" || typeof item.description !== "string" || typeof item.price !== "number") {
    return null;
  }
  if (!Number.isFinite(item.price)) return null;
  return { id: item.id, description: item.description, price: item.price };
}

export function readLegacyPricingCatalogue(): PricingCatalogue | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const value = JSON.parse(raw);
    const next = emptyPricingCatalogue();
    if (!value || typeof value !== "object") return null;
    let count = 0;
    for (const column of pricingColumns) {
      const rows = Array.isArray((value as Record<string, unknown>)[column])
        ? ((value as Record<string, unknown>)[column] as unknown[])
        : [];
      next[column] = rows.map(parseLegacyLineItem).filter((item): item is PricingLineItem => item !== null);
      count += next[column].length;
    }
    return count > 0 ? next : null;
  } catch {
    return null;
  }
}

export function clearLegacyPricingCatalogue() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(storageKey);
  localStorage.setItem(importFlagKey, "1");
}

export function legacyCatalogueImportDone() {
  if (typeof window === "undefined") return true;
  return localStorage.getItem(importFlagKey) === "1";
}

export async function fetchPricingCatalogue(): Promise<PricingCatalogue> {
  const response = await fetch("/api/catalogue", { method: "GET", cache: "no-store" });
  const payload = (await response.json().catch(() => null)) as
    | { ok?: boolean; error?: string; items?: PricingCatalogueRow[] }
    | null;
  if (!response.ok || !payload?.ok) {
    throw new Error(payload?.error || "Failed to load catalogue.");
  }
  return catalogueFromRows(payload.items ?? []);
}

export async function addPricingLineItem(column: PricingColumn, description: string, price: number) {
  const formData = new FormData();
  formData.set("column", column);
  formData.set("description", description);
  formData.set("price", String(price));
  const payload = await postForm("/api/catalogue", formData);
  return catalogueFromRows((payload.items as PricingCatalogueRow[] | undefined) ?? []);
}

export async function updatePricingLineItem(column: PricingColumn, itemId: string, description: string, price: number) {
  const formData = new FormData();
  formData.set("itemId", itemId);
  formData.set("column", column);
  formData.set("description", description);
  formData.set("price", String(price));
  const payload = await postForm("/api/catalogue", formData);
  return catalogueFromRows((payload.items as PricingCatalogueRow[] | undefined) ?? []);
}

export async function deletePricingLineItems(column: PricingColumn, itemIds: string[]) {
  const formData = new FormData();
  formData.set("column", column);
  for (const id of itemIds) formData.append("itemIds", id);
  const payload = await postForm("/api/catalogue", formData, "DELETE");
  return catalogueFromRows((payload.items as PricingCatalogueRow[] | undefined) ?? []);
}

export async function importPricingCatalogue(catalogue: PricingCatalogue) {
  const formData = new FormData();
  formData.set("import", JSON.stringify(catalogue));
  const payload = await postForm("/api/catalogue", formData);
  clearLegacyPricingCatalogue();
  return catalogueFromRows((payload.items as PricingCatalogueRow[] | undefined) ?? []);
}

export const pricingMoney = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
