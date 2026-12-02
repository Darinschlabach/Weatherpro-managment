import { jsonError, readFormPayload, requireApiUser } from "@/lib/api-route";
import {
  buildSalaryWeekEntryRows,
  employeeDisplayName,
  mapTimeClockSchemaError,
  weekdayKeysForWeek,
} from "@/lib/time-clock";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.error || !auth.supabase) return auth.error;

  const { payload } = await readFormPayload(request);
  const firstName = typeof payload.firstName === "string" ? payload.firstName.trim() : "";
  const lastName = typeof payload.lastName === "string" ? payload.lastName.trim() : "";
  const jobTitle = typeof payload.jobTitle === "string" ? payload.jobTitle.trim() : "";
  const isSalary =
    payload.salary === "on" ||
    payload.salary === "true" ||
    payload.salary === true ||
    payload.isSalary === "on" ||
    payload.isSalary === "true" ||
    payload.isSalary === true;

  if (!firstName || !lastName) {
    return jsonError("First name and last name are required.");
  }

  const displayName = employeeDisplayName({
    first_name: firstName,
    last_name: lastName,
    display_name: "",
  });

  const { data, error } = await auth.supabase
    .from("employees")
    .insert({
      first_name: firstName,
      last_name: lastName,
      display_name: displayName,
      job_title: jobTitle,
      is_active: true,
      is_salary: isSalary,
    })
    .select("id")
    .maybeSingle();

  if (error) {
    return jsonError(mapTimeClockSchemaError(error.message));
  }

  const employeeId = data && typeof data.id === "string" ? data.id : "";
  if (isSalary && employeeId) {
    const admin = createSupabaseAdminClient();
    const { error: insertError } = await admin.from("time_clock_entries").insert(buildSalaryWeekEntryRows(employeeId));
    if (insertError) {
      return jsonError(mapTimeClockSchemaError(insertError.message));
    }
  }

  return NextResponse.json({ ok: true, id: employeeId || undefined });
}

export async function PATCH(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.error || !auth.supabase) return auth.error;

  const { payload } = await readFormPayload(request);
  const employeeId = typeof payload.employeeId === "string" ? payload.employeeId.trim() : "";
  if (!employeeId) {
    return jsonError("Missing employee ID.");
  }

  const hasSalary =
    payload.isSalary === "on" ||
    payload.isSalary === "true" ||
    payload.isSalary === true ||
    payload.isSalary === "false" ||
    payload.isSalary === false ||
    payload.salary === "on" ||
    payload.salary === "true" ||
    payload.salary === true ||
    payload.salary === "false" ||
    payload.salary === false;

  if (!hasSalary) {
    return jsonError("Choose a pay type.");
  }

  const isSalary =
    payload.isSalary === "on" ||
    payload.isSalary === "true" ||
    payload.isSalary === true ||
    payload.salary === "on" ||
    payload.salary === "true" ||
    payload.salary === true;

  const { data: employee, error: employeeError } = await auth.supabase
    .from("employees")
    .select("id, is_active, salary_cleared_dates")
    .eq("id", employeeId)
    .maybeSingle();

  if (employeeError) {
    return jsonError(mapTimeClockSchemaError(employeeError.message));
  }
  if (!employee || !employee.is_active) {
    return jsonError("That employee is not available.");
  }

  const weekdays = weekdayKeysForWeek(new Date());
  const weekDateKeys = new Set(weekdays.map((day) => day.dateKey));
  const currentCleared = Array.isArray(employee.salary_cleared_dates)
    ? employee.salary_cleared_dates.filter((value): value is string => typeof value === "string")
    : [];

  const updatePayload: { is_salary: boolean; salary_cleared_dates?: string[] } = { is_salary: isSalary };
  if (isSalary) {
    // Switching to salary clears any "reset" marks for this week so Mon–Fri fill as 6–2.
    updatePayload.salary_cleared_dates = currentCleared.filter((value) => !weekDateKeys.has(value));
  }

  const { error } = await auth.supabase.from("employees").update(updatePayload).eq("id", employeeId);
  if (error) {
    return jsonError(mapTimeClockSchemaError(error.message));
  }

  if (isSalary) {
    const admin = createSupabaseAdminClient();
    const weekStart = weekdays[0]?.date;
    const weekEnd = weekdays[4]?.date;
    if (weekStart && weekEnd) {
      const dayStart = new Date(weekStart);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(weekEnd);
      dayEnd.setHours(23, 59, 59, 999);

      // Overwrite this week's Mon–Fri punches with the fixed salary schedule.
      const { error: deleteError } = await admin
        .from("time_clock_entries")
        .delete()
        .eq("employee_id", employeeId)
        .gte("clocked_in_at", dayStart.toISOString())
        .lte("clocked_in_at", dayEnd.toISOString());
      if (deleteError) {
        return jsonError(mapTimeClockSchemaError(deleteError.message));
      }

      const { error: insertError } = await admin
        .from("time_clock_entries")
        .insert(buildSalaryWeekEntryRows(employeeId, weekStart));
      if (insertError) {
        return jsonError(mapTimeClockSchemaError(insertError.message));
      }
    }
  }

  return NextResponse.json({ ok: true, isSalary });
}

export async function DELETE(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.error || !auth.supabase) return auth.error;

  const { payload } = await readFormPayload(request);
  const employeeId = typeof payload.employeeId === "string" ? payload.employeeId.trim() : "";
  if (!employeeId) {
    return jsonError("Missing employee ID.");
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("employees").delete().eq("id", employeeId);
  if (error) {
    return jsonError(mapTimeClockSchemaError(error.message));
  }

  return NextResponse.json({ ok: true });
}
