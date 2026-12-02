import { jsonError, readFormPayload, requireApiUser } from "@/lib/api-route";
import { mapTimeClockSchemaError } from "@/lib/time-clock";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";

function localDayBounds(dateKey: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const dayStart = new Date(year, month, day, 0, 0, 0, 0);
  const dayEnd = new Date(year, month, day, 23, 59, 59, 999);
  if (Number.isNaN(dayStart.getTime()) || Number.isNaN(dayEnd.getTime())) return null;
  return { dayStart, dayEnd };
}

async function clearSalaryClearedDate(
  supabase: NonNullable<Awaited<ReturnType<typeof requireApiUser>>["supabase"]>,
  employeeId: string,
  dateKey: string,
) {
  const { data: employee, error } = await supabase
    .from("employees")
    .select("salary_cleared_dates")
    .eq("id", employeeId)
    .maybeSingle();
  if (error || !employee) return error?.message ?? null;

  const current = Array.isArray(employee.salary_cleared_dates)
    ? employee.salary_cleared_dates.filter((value): value is string => typeof value === "string")
    : [];
  if (!current.includes(dateKey)) return null;

  const { error: updateError } = await supabase
    .from("employees")
    .update({ salary_cleared_dates: current.filter((value) => value !== dateKey) })
    .eq("id", employeeId);
  return updateError?.message ?? null;
}

export async function POST(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.error || !auth.supabase) return auth.error;

  const { payload } = await readFormPayload(request);
  const employeeId = typeof payload.employeeId === "string" ? payload.employeeId.trim() : "";
  const entryId = typeof payload.entryId === "string" ? payload.entryId.trim() : "";
  const clockedInAt = typeof payload.clockedInAt === "string" ? payload.clockedInAt.trim() : "";
  const clockedOutAt = typeof payload.clockedOutAt === "string" ? payload.clockedOutAt.trim() : "";
  const dateKey = typeof payload.dateKey === "string" ? payload.dateKey.trim() : "";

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
  } else {
    const { error } = await auth.supabase.from("time_clock_entries").insert({
      employee_id: employeeId,
      clocked_in_at: clockInDate.toISOString(),
      clocked_out_at: clockOutValue,
    });

    if (error) {
      return jsonError(mapTimeClockSchemaError(error.message));
    }
  }

  if (dateKey) {
    const clearError = await clearSalaryClearedDate(auth.supabase, employeeId, dateKey);
    if (clearError) {
      return jsonError(mapTimeClockSchemaError(clearError));
    }
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.error || !auth.supabase) return auth.error;

  const { payload } = await readFormPayload(request);
  const employeeId = typeof payload.employeeId === "string" ? payload.employeeId.trim() : "";
  const entryId = typeof payload.entryId === "string" ? payload.entryId.trim() : "";
  const dateKey = typeof payload.dateKey === "string" ? payload.dateKey.trim() : "";

  if (!employeeId) {
    return jsonError("Missing employee ID.");
  }
  if (!dateKey && !entryId) {
    return jsonError("Missing day to reset.");
  }

  const { data: employee, error: employeeError } = await auth.supabase
    .from("employees")
    .select("id, is_active, is_salary, salary_cleared_dates")
    .eq("id", employeeId)
    .maybeSingle();

  if (employeeError) {
    return jsonError(mapTimeClockSchemaError(employeeError.message));
  }
  if (!employee || !employee.is_active) {
    return jsonError("That employee is not available.");
  }

  const admin = createSupabaseAdminClient();

  if (entryId) {
    const { error } = await admin.from("time_clock_entries").delete().eq("id", entryId).eq("employee_id", employeeId);
    if (error) {
      return jsonError(mapTimeClockSchemaError(error.message));
    }
  }

  if (dateKey) {
    const bounds = localDayBounds(dateKey);
    if (!bounds) {
      return jsonError("Invalid day to reset.");
    }

    const { error: dayDeleteError } = await admin
      .from("time_clock_entries")
      .delete()
      .eq("employee_id", employeeId)
      .gte("clocked_in_at", bounds.dayStart.toISOString())
      .lte("clocked_in_at", bounds.dayEnd.toISOString());

    if (dayDeleteError) {
      return jsonError(mapTimeClockSchemaError(dayDeleteError.message));
    }

    if (employee.is_salary) {
      const current = Array.isArray(employee.salary_cleared_dates)
        ? employee.salary_cleared_dates.filter((value): value is string => typeof value === "string")
        : [];
      if (!current.includes(dateKey)) {
        const { error: clearError } = await auth.supabase
          .from("employees")
          .update({ salary_cleared_dates: [...current, dateKey] })
          .eq("id", employeeId);
        if (clearError) {
          return jsonError(mapTimeClockSchemaError(clearError.message));
        }
      }
    }
  }

  return NextResponse.json({ ok: true });
}
