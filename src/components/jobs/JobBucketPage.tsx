"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, FileText } from "lucide-react";
import {
  emptyCrewAssignments,
  emptyJobBuckets,
  jobBucketsChanged,
  jobsForBucket,
  readAllJobs,
  readCrewAssignments,
  readJobBuckets,
  type CrewAssignments,
  type JobBuckets,
} from "@/lib/jobPlacements";
import { formatJobAmount, formatJobDate, jobStatusLabel, type Job, type JobStatus } from "@/lib/jobs";

const statusClassName: Record<JobStatus, string> = {
  scheduled: "bg-sky-50 text-sky-700",
  in_progress: "bg-amber-50 text-amber-700",
  completed: "bg-emerald-50 text-emerald-700",
};

export function JobBucketPage({
  bucket,
  title,
  backHref,
  backLabel,
  empty,
}: {
  bucket: "queue" | "archive";
  title: string;
  backHref: string;
  backLabel: string;
  empty: string;
}) {
  const router = useRouter();
  const [jobs, setJobs] = useState<Job[]>([]);

  useEffect(() => {
    const refresh = () => {
      const buckets = readJobBuckets();
      setJobs(jobsForBucket(readAllJobs(), bucket, buckets));
    };
    refresh();
    window.addEventListener(jobBucketsChanged, refresh);
    return () => window.removeEventListener(jobBucketsChanged, refresh);
  }, [bucket]);

  return (
    <div>
      <Link href={backHref} className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        {backLabel}
      </Link>
      <h1 className="mt-4 text-[22px] font-semibold tracking-tight text-slate-900">{title}</h1>
      <p className="mt-1 text-sm text-slate-500">
        {jobs.length} {jobs.length === 1 ? "job" : "jobs"}
      </p>

      {jobs.length === 0 ? (
        <p className="mt-8 rounded-xl border border-dashed border-slate-200 px-5 py-12 text-center text-sm text-slate-500">{empty}</p>
      ) : (
        <div className="mt-5 overflow-x-auto rounded-xl border border-slate-200">
          <table className="min-w-[720px] w-full text-left">
            <thead>
              <tr className="text-xs uppercase tracking-wide text-slate-400">
                <th className="px-3 pb-3 font-semibold">Job #</th>
                <th className="px-3 pb-3 font-semibold">Job name</th>
                <th className="px-3 pb-3 font-semibold">Customer</th>
                <th className="px-3 pb-3 font-semibold">Amount</th>
                <th className="px-3 pb-3 font-semibold">Scheduled</th>
                <th className="px-3 pb-3 font-semibold">Status</th>
                <th className="w-10 pb-3">
                  <span className="sr-only">Open</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((job) => (
                <tr key={job.id} className="cursor-pointer hover:bg-slate-50" onClick={() => router.push(`/jobs/${job.id}`)}>
                  <td className="border-t border-slate-100 px-3 py-3.5 whitespace-nowrap">
                    <Link href={`/jobs/${job.id}`} className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 hover:underline" onClick={(event) => event.stopPropagation()}>
                      <FileText className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      {job.number}
                    </Link>
                  </td>
                  <td className="border-t border-slate-100 px-3 py-3.5 text-sm whitespace-nowrap text-slate-700">{job.jobName}</td>
                  <td className="border-t border-slate-100 px-3 py-3.5 text-sm whitespace-nowrap text-slate-600">{job.customer}</td>
                  <td className="border-t border-slate-100 px-3 py-3.5 text-sm whitespace-nowrap text-slate-700 tabular-nums">{formatJobAmount(job.amount)}</td>
                  <td className="border-t border-slate-100 px-3 py-3.5 text-sm whitespace-nowrap text-slate-600">{formatJobDate(job.scheduledOn)}</td>
                  <td className="border-t border-slate-100 px-3 py-3.5 whitespace-nowrap">
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${statusClassName[job.status]}`}>
                      {jobStatusLabel(job.status)}
                    </span>
                  </td>
                  <td className="border-t border-slate-100 px-2 py-3.5 text-right">
                    <ChevronRight className="ml-auto h-4 w-4 text-slate-300" aria-hidden="true" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function useJobBuckets() {
  const [buckets, setBuckets] = useState<JobBuckets>(emptyJobBuckets);

  useEffect(() => {
    const refresh = () => setBuckets(readJobBuckets());
    refresh();
    window.addEventListener(jobBucketsChanged, refresh);
    return () => window.removeEventListener(jobBucketsChanged, refresh);
  }, []);

  return buckets;
}

export function useCrewAssignments() {
  const [assignments, setAssignments] = useState<CrewAssignments>(emptyCrewAssignments);

  useEffect(() => {
    const refresh = () => setAssignments(readCrewAssignments());
    refresh();
    window.addEventListener(jobBucketsChanged, refresh);
    return () => window.removeEventListener(jobBucketsChanged, refresh);
  }, []);

  return assignments;
}
