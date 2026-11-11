"use client";

import { useParams } from "next/navigation";
import { JobDetail } from "@/components/jobs/JobDetail";

export default function JobDetailPage() {
  const params = useParams<{ jobId: string }>();
  const jobId = Array.isArray(params.jobId) ? params.jobId[0] : params.jobId;

  return <JobDetail jobId={jobId ?? ""} />;
}
