import { requireUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { TimeClockBoard } from "@/components/time-clock/TimeClockBoard";
import {
  buildTimeClockEmployees,
  mapTimeClockSchemaError,
  type TimeClockEmployeeRow,
  type TimeClockEntryRow,
} from "@/lib/time-clock";

export const dynamic = "force-dynamic";

export default async function TimeClockPage() {
  await requireUser();
  const supabase = await createSupabaseServerClient();
  let loadError: string | undefined;
  let employees: ReturnType<typeof buildTimeClockEmployees> = [];

  const { data: employeeRows, error: employeeError } = await supabase
    .from("employees")
    .select("id, first_name, last_name, display_name, job_title, is_salary, salary_cleared_dates")
    .eq("is_active", true)
    .order("display_name", { ascending: true });

  if (employeeError) {
    loadError = mapTimeClockSchemaError(employeeError.message);
  } else {
    const { data: entries, error: entryError } = await supabase
      .from("time_clock_entries")
      .select("id, employee_id, clocked_in_at, clocked_out_at")
      .order("clocked_in_at", { ascending: false });

    if (entryError) {
      loadError = mapTimeClockSchemaError(entryError.message);
    }

    employees = buildTimeClockEmployees(
      (employeeRows ?? []) as TimeClockEmployeeRow[],
      entryError ? [] : ((entries ?? []) as TimeClockEntryRow[]),
    );
  }

  return <TimeClockBoard employees={employees} loadError={loadError} />;
}
