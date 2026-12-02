import { NextResponse } from "next/server";
import { getFormString, jsonError, readFormPayload, requireApiUser } from "@/lib/api-route";
import {
  emptyPricingCatalogue,
  isPricingColumn,
  mapCatalogueSchemaError,
  pricingColumns,
  type PricingCatalogue,
  type PricingColumn,
} from "@/lib/catalogue";

async function listItems(supabase: NonNullable<Awaited<ReturnType<typeof requireApiUser>>["supabase"]>) {
  const { data, error } = await supabase
    .from("pricing_catalogue_items")
    .select("id, pricing_column, description, price, sort_order, created_at, updated_at")
    .order("sort_order", { ascending: true })
    .order("description", { ascending: true });
  if (error) throw new Error(mapCatalogueSchemaError(error.message));
  return data ?? [];
}

export async function GET(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.error || !auth.supabase) return auth.error;

  try {
    const items = await listItems(auth.supabase);
    return NextResponse.json({ ok: true, items });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Failed to load catalogue.");
  }
}

export async function POST(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.error || !auth.supabase) return auth.error;

  const { payload } = await readFormPayload(request);
  const importRaw = getFormString(payload, "import");

  try {
    if (importRaw) {
      const parsed = JSON.parse(importRaw) as PricingCatalogue;
      const { count, error: countError } = await auth.supabase
        .from("pricing_catalogue_items")
        .select("id", { count: "exact", head: true });
      if (countError) return jsonError(mapCatalogueSchemaError(countError.message));
      if ((count ?? 0) > 0) {
        const items = await listItems(auth.supabase);
        return NextResponse.json({ ok: true, items });
      }

      const rows: Array<{
        id?: string;
        pricing_column: PricingColumn;
        description: string;
        price: number;
        sort_order: number;
      }> = [];
      for (const column of pricingColumns) {
        const list = Array.isArray(parsed?.[column]) ? parsed[column] : [];
        list.forEach((item, index) => {
          if (!item || typeof item.description !== "string" || typeof item.price !== "number") return;
          rows.push({
            id: typeof item.id === "string" ? item.id : undefined,
            pricing_column: column,
            description: item.description.trim(),
            price: item.price,
            sort_order: index,
          });
        });
      }
      if (rows.length > 0) {
        const { error } = await auth.supabase.from("pricing_catalogue_items").insert(rows);
        if (error) return jsonError(mapCatalogueSchemaError(error.message));
      }
      const items = await listItems(auth.supabase);
      return NextResponse.json({ ok: true, items });
    }

    const itemId = getFormString(payload, "itemId");
    const column = getFormString(payload, "column");
    const description = getFormString(payload, "description");
    const price = Number(getFormString(payload, "price"));

    if (!isPricingColumn(column)) return jsonError("Select a valid catalogue column.");
    if (!description) return jsonError("Enter a description.");
    if (!Number.isFinite(price) || price < 0) return jsonError("Enter a valid price.");

    if (itemId) {
      const { error } = await auth.supabase
        .from("pricing_catalogue_items")
        .update({ pricing_column: column, description, price })
        .eq("id", itemId);
      if (error) return jsonError(mapCatalogueSchemaError(error.message));
    } else {
      const { count } = await auth.supabase
        .from("pricing_catalogue_items")
        .select("id", { count: "exact", head: true })
        .eq("pricing_column", column);
      const { error } = await auth.supabase.from("pricing_catalogue_items").insert({
        pricing_column: column,
        description,
        price,
        sort_order: count ?? 0,
      });
      if (error) return jsonError(mapCatalogueSchemaError(error.message));
    }

    const items = await listItems(auth.supabase);
    return NextResponse.json({ ok: true, items });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Failed to save catalogue item.");
  }
}

export async function DELETE(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.error || !auth.supabase) return auth.error;

  const { payload } = await readFormPayload(request);
  const column = getFormString(payload, "column");
  const rawIds = payload.itemIds;
  const itemIds = Array.isArray(rawIds)
    ? rawIds.filter((id): id is string => typeof id === "string" && id.trim().length > 0)
    : typeof rawIds === "string" && rawIds
      ? [rawIds]
      : [];

  if (!isPricingColumn(column)) return jsonError("Select a valid catalogue column.");
  if (itemIds.length === 0) return jsonError("Select at least one item to delete.");

  const { error } = await auth.supabase.from("pricing_catalogue_items").delete().in("id", itemIds);
  if (error) return jsonError(mapCatalogueSchemaError(error.message));

  try {
    const items = await listItems(auth.supabase);
    return NextResponse.json({ ok: true, items, catalogue: emptyPricingCatalogue() });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Failed to delete catalogue items.");
  }
}
