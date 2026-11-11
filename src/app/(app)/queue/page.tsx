"use client";

import { JobBucketPage } from "@/components/jobs/JobBucketPage";

export default function QueuePage() {
  return (
    <JobBucketPage
      bucket="queue"
      title="Queue"
      backHref="/dashboard"
      backLabel="Back to dashboard"
      empty="No jobs in the queue."
    />
  );
}
