import { DashboardBoard } from "@/components/dashboard/DashboardBoard";
import { requireUser } from "@/lib/auth";
import { memberPlacementsFromRows, type CrewMemberPlacementRow } from "@/lib/jobPlacements";
import { jobsFromRows, mapJobSchemaError, type JobRow } from "@/lib/jobs";
import { profileDisplayName } from "@/lib/roles";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { employeeDisplayName, mapTimeClockSchemaError, type TimeClockEmployeeRow } from "@/lib/time-clock";

export const dynamic = "force-dynamic";

type DashboardPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const { profile, user } = await requireUser();
  const params = (await searchParams) ?? {};
  const error = typeof params.error === "string" ? params.error : "";
  const name = profileDisplayName({ ...profile, email: user.email ?? profile.email });
  const supabase = await createSupabaseServerClient();

  const { data: employeeData, error: employeeLoadError } = await supabase
    .from("employees")
    .select("id, first_name, last_name, display_name, job_title")
    .eq("is_active", true)
    .order("display_name", { ascending: true });

  const employees = employeeLoadError
    ? []
    : ((employeeData ?? []) as TimeClockEmployeeRow[]).map((employee) => ({
        id: employee.id,
        name: employeeDisplayName(employee),
        jobTitle: (employee.job_title ?? "").trim(),
      }));

  const { data: jobData, error: jobError } = await supabase
    .from("jobs")
    .select(
      "id, number, job_name, customer, address, amount, scheduled_on, status, board_location, crew_id, sort_order, created_at, updated_at",
    )
    .order("sort_order", { ascending: true });

  const { data: placementData, error: placementError } = await supabase
    .from("crew_member_placements")
    .select("id, employee_id, crew_id, sort_order")
    .order("sort_order", { ascending: true });

  const loadError =
    (jobError ? mapJobSchemaError(jobError.message) : "") ||
    (placementError ? mapJobSchemaError(placementError.message) : "");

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
        initialJobs={jobsFromRows((jobData ?? []) as JobRow[])}
        initialMemberIds={memberPlacementsFromRows((placementData ?? []) as CrewMemberPlacementRow[])}
        loadError={loadError}
        openQueue={typeof params.queue === "string" && params.queue === "open"}
      />
    </div>
  );
}
