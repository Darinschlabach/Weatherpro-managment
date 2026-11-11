import { jsonError, readFormPayload, requireApiUser } from "@/lib/api-route";
import { mapTimeClockSchemaError } from "@/lib/time-clock";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.error || !auth.supabase) return auth.error;

  const { payload } = await readFormPayload(request);
  const employeeId = typeof payload.employeeId === "string" ? payload.employeeId.trim() : "";
  const entryId = typeof payload.entryId === "string" ? payload.entryId.trim() : "";
  const clockedInAt = typeof payload.clockedInAt === "string" ? payload.clockedInAt.trim() : "";
  const clockedOutAt = typeof payload.clockedOutAt === "string" ? payload.clockedOutAt.trim() : "";

  if (!employeeId) {
    return jsonError("Missing employee ID.");
  }
  if (!clockedInAt) {
    return jsonError("Clock in time is required.");
  }

  const clockInDate = new Date(clockedInAt);
  if (Number.isNaN(clockInDate.getTime())) {
    return jsonError("Enter a valid clock in time.");
  }

  let clockOutValue: string | null = null;
  if (clockedOutAt) {
    const clockOutDate = new Date(clockedOutAt);
    if (Number.isNaN(clockOutDate.getTime())) {
      return jsonError("Enter a valid clock out time.");
    }
    if (clockOutDate < clockInDate) {
      return jsonError("Clock out must be after clock in.");
    }
    clockOutValue = clockOutDate.toISOString();
  }

  const { data: employee, error: employeeError } = await auth.supabase
    .from("employees")
    .select("id, is_active")
    .eq("id", employeeId)
    .maybeSingle();

  if (employeeError) {
    return jsonError(mapTimeClockSchemaError(employeeError.message));
  }
  if (!employee || !employee.is_active) {
    return jsonError("That employee is not available.");
  }

  if (!clockOutValue) {
    const openQuery = auth.supabase
      .from("time_clock_entries")
      .select("id")
      .eq("employee_id", employeeId)
      .is("clocked_out_at", null);
    const { data: openEntry, error: openError } = entryId
      ? await openQuery.neq("id", entryId).maybeSingle()
      : await openQuery.maybeSingle();

    if (openError) {
      return jsonError(mapTimeClockSchemaError(openError.message));
    }
    if (openEntry?.id) {
      return jsonError("This employee already has an open clock-in. Add a clock-out time first.");
    }
  }

  if (entryId) {
    const { error } = await auth.supabase
      .from("time_clock_entries")
      .update({
        clocked_in_at: clockInDate.toISOString(),
        clocked_out_at: clockOutValue,
      })
      .eq("id", entryId)
      .eq("employee_id", employeeId);

    if (error) {
      return jsonError(mapTimeClockSchemaError(error.message));
    }
    return NextResponse.json({ ok: true });
  }

  const { error } = await auth.supabase.from("time_clock_entries").insert({
    employee_id: employeeId,
    clocked_in_at: clockInDate.toISOString(),
    clocked_out_at: clockOutValue,
  });

  if (error) {
    return jsonError(mapTimeClockSchemaError(error.message));
  }
  return NextResponse.json({ ok: true });
}
