"use client";

import { JobBucketPage } from "@/components/jobs/JobBucketPage";

export default function JobArchivePage() {
  return (
    <JobBucketPage
      bucket="archive"
      title="Archive"
      backHref="/jobs"
      backLabel="All jobs"
      empty="No archived jobs."
    />
  );
}
