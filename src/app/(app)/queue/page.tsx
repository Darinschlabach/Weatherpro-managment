import { JobBucketPage } from "@/components/jobs/JobBucketPage";
import { requireUser } from "@/lib/auth";
import { jobsFromRows, mapJobSchemaError, type JobRow } from "@/lib/jobs";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function QueuePage() {
  await requireUser();
  const supabase = await createSupabaseServerClient();
  let loadError: string | undefined;

  const { data, error } = await supabase
    .from("jobs")
    .select(
      "id, number, job_name, customer, address, amount, scheduled_on, status, board_location, crew_id, sort_order, created_at, updated_at",
    )
    .order("sort_order", { ascending: true });

  if (error) loadError = mapJobSchemaError(error.message);

  return (
    <JobBucketPage
      bucket="queue"
      title="Queue"
      backHref="/dashboard"
      backLabel="Back to dashboard"
      empty="No jobs in the queue."
      jobs={jobsFromRows((data ?? []) as JobRow[])}
      loadError={loadError}
    />
  );
}
