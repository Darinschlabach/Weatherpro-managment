import { NextResponse } from "next/server";
import { getFormString, jsonError, readFormPayload, requireApiUser } from "@/lib/api-route";
import { isCrewId } from "@/lib/crews";
import { mapJobSchemaError } from "@/lib/jobs";

async function listPlacements(supabase: NonNullable<Awaited<ReturnType<typeof requireApiUser>>["supabase"]>) {
  const { data, error } = await supabase
    .from("crew_member_placements")
    .select("id, employee_id, crew_id, sort_order")
    .order("sort_order", { ascending: true });
  if (error) throw new Error(mapJobSchemaError(error.message));
  return data ?? [];
}

export async function GET(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.error || !auth.supabase) return auth.error;

  try {
    const placements = await listPlacements(auth.supabase);
    return NextResponse.json({ ok: true, placements });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Failed to load crew placements.");
  }
}

export async function POST(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.error || !auth.supabase) return auth.error;

  const { payload } = await readFormPayload(request);
  const employeeId = getFormString(payload, "employeeId");
  const remove = getFormString(payload, "remove") === "true";
  const crewId = getFormString(payload, "crewId");

  if (!employeeId) return jsonError("Missing employee ID.");

  if (remove || !crewId) {
    const { error } = await auth.supabase.from("crew_member_placements").delete().eq("employee_id", employeeId);
    if (error) return jsonError(mapJobSchemaError(error.message));
  } else {
    if (!isCrewId(crewId)) return jsonError("Select a valid crew.");
    const { count } = await auth.supabase
      .from("crew_member_placements")
      .select("id", { count: "exact", head: true })
      .eq("crew_id", crewId);

    const { error } = await auth.supabase.from("crew_member_placements").upsert(
      {
        employee_id: employeeId,
        crew_id: crewId,
        sort_order: count ?? 0,
      },
      { onConflict: "employee_id" },
    );
    if (error) return jsonError(mapJobSchemaError(error.message));
  }

  try {
    const placements = await listPlacements(auth.supabase);
    return NextResponse.json({ ok: true, placements });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Failed to save crew placement.");
  }
}
