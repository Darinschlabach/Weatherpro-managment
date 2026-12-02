import { JobsBoard } from "@/components/jobs/JobsBoard";
import { requireUser } from "@/lib/auth";
import { jobsFromRows, mapJobSchemaError, type JobRow } from "@/lib/jobs";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function JobsPage() {
  await requireUser();
  const supabase = await createSupabaseServerClient();
  let loadError: string | undefined;

  const { data, error } = await supabase
    .from("jobs")
    .select(
      "id, number, job_name, customer, address, amount, scheduled_on, status, board_location, crew_id, sort_order, created_at, updated_at",
    )
    .order("updated_at", { ascending: false });

  if (error) loadError = mapJobSchemaError(error.message);

  return <JobsBoard initialJobs={jobsFromRows((data ?? []) as JobRow[])} loadError={loadError} />;
}
