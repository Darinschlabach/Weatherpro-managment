import { notFound } from "next/navigation";
import { JobDetail } from "@/components/jobs/JobDetail";
import { requireUser } from "@/lib/auth";
import { jobFromRow, mapJobSchemaError, type JobRow } from "@/lib/jobs";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type JobDetailPageProps = {
  params: Promise<{ jobId: string }>;
};

export default async function JobDetailPage({ params }: JobDetailPageProps) {
  await requireUser();
  const { jobId } = await params;
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("jobs")
    .select(
      "id, number, job_name, customer, address, amount, scheduled_on, status, board_location, crew_id, sort_order, created_at, updated_at",
    )
    .eq("id", jobId)
    .maybeSingle();

  if (error) {
    return (
      <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
        {mapJobSchemaError(error.message)}
      </p>
    );
  }

  if (!data) notFound();

  return <JobDetail job={jobFromRow(data as JobRow)} />;
}
