import { jsonError, readFormPayload, requireApiUser } from "@/lib/api-route";
import { mapTimeClockSchemaError } from "@/lib/time-clock";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.error || !auth.supabase) return auth.error;

  const { payload } = await readFormPayload(request);
  const employeeId = typeof payload.employeeId === "string" ? payload.employeeId.trim() : "";
  const action = typeof payload.action === "string" ? payload.action.trim() : "";

  if (!employeeId) {
    return jsonError("Missing employee ID.");
  }
  if (action !== "in" && action !== "out") {
    return jsonError("Choose clock in or clock out.");
  }

  const { data: employee, error: employeeError } = await auth.supabase
    .from("employees")
    .select("id, is_active, is_salary")
    .eq("id", employeeId)
    .maybeSingle();

  if (employeeError) {
    return jsonError(mapTimeClockSchemaError(employeeError.message));
  }
  if (!employee || !employee.is_active) {
    return jsonError("That employee is not available.");
  }
  if (employee.is_salary) {
    return jsonError("Salaried employees use a fixed schedule and cannot clock in or out.");
  }

  const { data: openEntry, error: openError } = await auth.supabase
    .from("time_clock_entries")
    .select("id")
    .eq("employee_id", employeeId)
    .is("clocked_out_at", null)
    .maybeSingle();

  if (openError) {
    return jsonError(mapTimeClockSchemaError(openError.message));
  }

  if (action === "in") {
    if (openEntry?.id) {
      return jsonError("This employee is already clocked in.");
    }

    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date();
    dayEnd.setHours(23, 59, 59, 999);

    const { data: todaysEntries, error: todayError } = await auth.supabase
      .from("time_clock_entries")
      .select("id, clocked_out_at")
      .eq("employee_id", employeeId)
      .gte("clocked_in_at", dayStart.toISOString())
      .lte("clocked_in_at", dayEnd.toISOString());

    if (todayError) {
      return jsonError(mapTimeClockSchemaError(todayError.message));
    }
    if ((todaysEntries ?? []).some((entry) => Boolean(entry.clocked_out_at))) {
      return jsonError("This employee already has clock in and out times for today.");
    }

    const { error } = await auth.supabase.from("time_clock_entries").insert({ employee_id: employeeId });
    if (error) {
      return jsonError(mapTimeClockSchemaError(error.message));
    }
    return NextResponse.json({ ok: true, clockedIn: true });
  }

  if (!openEntry?.id) {
    return jsonError("This employee is already clocked out.");
  }

  const { error } = await auth.supabase
    .from("time_clock_entries")
    .update({ clocked_out_at: new Date().toISOString() })
    .eq("id", openEntry.id);

  if (error) {
    return jsonError(mapTimeClockSchemaError(error.message));
  }
  return NextResponse.json({ ok: true, clockedIn: false });
}
