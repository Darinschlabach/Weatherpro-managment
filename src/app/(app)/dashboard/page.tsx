import { DashboardBoard } from "@/components/dashboard/DashboardBoard";
import { requireUser } from "@/lib/auth";
import { profileDisplayName } from "@/lib/roles";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { employeeDisplayName, mapTimeClockSchemaError, type TimeClockEmployeeRow } from "@/lib/time-clock";

type DashboardPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const { profile, user } = await requireUser();
  const params = (await searchParams) ?? {};
  const error = typeof params.error === "string" ? params.error : "";
  const name = profileDisplayName({ ...profile, email: user.email ?? profile.email });
  const supabase = await createSupabaseServerClient();
  const { data, error: employeeLoadError } = await supabase
    .from("employees")
    .select("id, first_name, last_name, display_name, job_title")
    .eq("is_active", true)
    .order("display_name", { ascending: true });
  const employees = employeeLoadError
    ? []
    : ((data ?? []) as TimeClockEmployeeRow[]).map((employee) => ({
        id: employee.id,
        name: employeeDisplayName(employee),
        jobTitle: (employee.job_title ?? "").trim(),
      }));

  return (
    <div>
      {error ? (
        <p className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      <DashboardBoard
        name={name}
        employees={employees}
        employeeError={employeeLoadError ? mapTimeClockSchemaError(employeeLoadError.message) : ""}
      />
    </div>
  );
}
