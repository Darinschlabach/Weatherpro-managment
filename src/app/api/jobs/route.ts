import { NextResponse } from "next/server";
import { getFormString, jsonError, readFormPayload, requireApiUser } from "@/lib/api-route";
import { isCrewId } from "@/lib/crews";
import { isJobBoardLocation, isJobStatus, mapJobSchemaError } from "@/lib/jobs";

async function getJob(
  supabase: NonNullable<Awaited<ReturnType<typeof requireApiUser>>["supabase"]>,
  jobId: string,
) {
  const { data, error } = await supabase
    .from("jobs")
    .select(
      "id, number, job_name, customer, address, amount, scheduled_on, status, board_location, crew_id, sort_order, created_at, updated_at",
    )
    .eq("id", jobId)
    .maybeSingle();
  if (error) throw new Error(mapJobSchemaError(error.message));
  return data;
}

export async function GET(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.error || !auth.supabase) return auth.error;

  const { data, error } = await auth.supabase
    .from("jobs")
    .select(
      "id, number, job_name, customer, address, amount, scheduled_on, status, board_location, crew_id, sort_order, created_at, updated_at",
    )
    .order("updated_at", { ascending: false });
  if (error) return jsonError(mapJobSchemaError(error.message));
  return NextResponse.json({ ok: true, jobs: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.error || !auth.supabase) return auth.error;

  const { payload } = await readFormPayload(request);
  const number = getFormString(payload, "number");
  const jobName = getFormString(payload, "jobName");
  const customer = getFormString(payload, "customer");
  const address = getFormString(payload, "address");
  const scheduledOn = getFormString(payload, "scheduledOn");
  const status = getFormString(payload, "status");
  const amount = Number(getFormString(payload, "amount"));

  if (!number) return jsonError("Job number is required.");
  if (!customer) return jsonError("Customer is required.");
  if (!scheduledOn) return jsonError("Scheduled date is required.");
  if (!isJobStatus(status)) return jsonError("Select a valid status.");
  if (!Number.isFinite(amount) || amount < 0) return jsonError("Enter a valid amount.");

  const { data, error } = await auth.supabase
    .from("jobs")
    .insert({
      number,
      job_name: jobName,
      customer,
      address,
      amount,
      scheduled_on: scheduledOn,
      status,
      board_location: "available",
      crew_id: null,
      sort_order: 0,
    })
    .select(
      "id, number, job_name, customer, address, amount, scheduled_on, status, board_location, crew_id, sort_order, created_at, updated_at",
    )
    .maybeSingle();

  if (error) return jsonError(mapJobSchemaError(error.message));
  return NextResponse.json({ ok: true, job: data });
}

export async function PATCH(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.error || !auth.supabase) return auth.error;

  const { payload } = await readFormPayload(request);
  const jobId = getFormString(payload, "jobId");
  const boardLocation = getFormString(payload, "boardLocation");
  const crewIdRaw = getFormString(payload, "crewId");

  if (!jobId) return jsonError("Missing job ID.");
  if (!isJobBoardLocation(boardLocation)) return jsonError("Invalid board location.");

  if (boardLocation === "crew" && !isCrewId(crewIdRaw)) {
    return jsonError("Select a valid crew.");
  }
  const crewId = boardLocation === "crew" && isCrewId(crewIdRaw) ? crewIdRaw : null;

  let countQuery = auth.supabase
    .from("jobs")
    .select("id", { count: "exact", head: true })
    .eq("board_location", boardLocation);
  if (crewId) {
    countQuery = countQuery.eq("crew_id", crewId);
  }
  const { count } = await countQuery;

  const { error } = await auth.supabase
    .from("jobs")
    .update({
      board_location: boardLocation,
      crew_id: crewId,
      sort_order: count ?? 0,
    })
    .eq("id", jobId);

  if (error) return jsonError(mapJobSchemaError(error.message));

  try {
    const job = await getJob(auth.supabase, jobId);
    return NextResponse.json({ ok: true, job });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Failed to update job.");
  }
}

export async function DELETE(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.error || !auth.supabase) return auth.error;

  const { payload } = await readFormPayload(request);
  const jobId = getFormString(payload, "jobId");
  const hardDelete = getFormString(payload, "hardDelete") === "true";
  if (!jobId) return jsonError("Missing job ID.");

  if (hardDelete) {
    const { error } = await auth.supabase.from("jobs").delete().eq("id", jobId);
    if (error) return jsonError(mapJobSchemaError(error.message));
    return NextResponse.json({ ok: true });
  }

  const { error } = await auth.supabase
    .from("jobs")
    .update({ board_location: "deleted", crew_id: null })
    .eq("id", jobId);
  if (error) return jsonError(mapJobSchemaError(error.message));
  return NextResponse.json({ ok: true });
}
