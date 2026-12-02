import { CatalogueTabs } from "@/components/catalogue/CatalogueTabs";
import { requireUser } from "@/lib/auth";
import { catalogueFromRows, mapCatalogueSchemaError, type PricingCatalogueRow } from "@/lib/catalogue";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function CataloguePage() {
  await requireUser();
  const supabase = await createSupabaseServerClient();
  let loadError: string | undefined;

  const { data, error } = await supabase
    .from("pricing_catalogue_items")
    .select("id, pricing_column, description, price, sort_order")
    .order("sort_order", { ascending: true })
    .order("description", { ascending: true });

  if (error) {
    loadError = mapCatalogueSchemaError(error.message);
  }

  const catalogue = catalogueFromRows((data ?? []) as PricingCatalogueRow[]);

  return <CatalogueTabs initialCatalogue={catalogue} loadError={loadError} />;
}
