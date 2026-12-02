import { asNumber, hoursAgoFromTimestamp, mapSchemaMissingError, postForm } from "@/lib/client-api";
import { isCrewId, type CrewId } from "@/lib/crews";
import type { CrewIdDb, JobBoardLocationDb, JobStatusDb } from "@/types/database";

export const jobStatuses = ["scheduled", "in_progress", "completed"] as const;

export type JobStatus = (typeof jobStatuses)[number];

export type JobBoardLocation = "available" | "queue" | "archive" | "deleted" | "crew";

export type Job = {
  id: string;
  number: string;
  jobName: string;
  customer: string;
  address: string;
  amount: number;
  scheduledOn: string;
  status: JobStatus;
  boardLocation: JobBoardLocation;
  crewId: CrewId | null;
  sortOrder: number;
  updatedHoursAgo: number | null;
  updatedOn: string | null;
  updatedAt?: string;
};

export const jobStatusFilters = ["all", "scheduled", "in_progress", "completed"] as const;

export type JobStatusFilter = (typeof jobStatusFilters)[number];

export const jobDateRanges = [
  { id: "all", label: "All time", maxHours: null },
  { id: "24h", label: "Last 24 hours", maxHours: 24 },
  { id: "7d", label: "Last 7 days", maxHours: 24 * 7 },
  { id: "30d", label: "Last 30 days", maxHours: 24 * 30 },
  { id: "90d", label: "Last 90 days", maxHours: 24 * 90 },
] as const;

export type JobDateRangeId = (typeof jobDateRanges)[number]["id"];

const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

export type JobRow = {
  id: string;
  number: string;
  job_name: string;
  customer: string;
  address: string;
  amount: number | string;
  scheduled_on: string;
  status: JobStatusDb | string;
  board_location: JobBoardLocationDb | string;
  crew_id: CrewIdDb | string | null;
  sort_order: number | null;
  created_at?: string;
  updated_at?: string;
};

export function mapJobSchemaError(message: string) {
  return mapSchemaMissingError(
    message,
    "The jobs tables are missing. Run supabase/migrations/0008_shared_ops.sql in the Supabase SQL Editor, then refresh.",
  );
}

export function isJobStatus(value: string): value is JobStatus {
  return (jobStatuses as readonly string[]).includes(value);
}

export function isJobBoardLocation(value: string): value is JobBoardLocation {
  return value === "available" || value === "queue" || value === "archive" || value === "deleted" || value === "crew";
}

export function jobFromRow(row: JobRow): Job {
  const updatedAt = row.updated_at ?? null;
  const crewId = typeof row.crew_id === "string" && isCrewId(row.crew_id) ? row.crew_id : null;
  return {
    id: row.id,
    number: row.number,
    jobName: row.job_name ?? "",
    customer: row.customer ?? "",
    address: row.address ?? "",
    amount: asNumber(row.amount),
    scheduledOn: row.scheduled_on,
    status: isJobStatus(row.status) ? row.status : "scheduled",
    boardLocation: isJobBoardLocation(row.board_location) ? row.board_location : "available",
    crewId,
    sortOrder: row.sort_order ?? 0,
    updatedHoursAgo: hoursAgoFromTimestamp(updatedAt),
    updatedOn: null,
    updatedAt: updatedAt ?? undefined,
  };
}

export function jobsFromRows(rows: JobRow[]) {
  return rows.map(jobFromRow);
}

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export function formatJobAmount(amount: number) {
  return currency.format(amount);
}

export function formatJobDate(isoDate: string) {
  const [year, month, day] = isoDate.split("-").map(Number);
  const monthName = monthNames[(month ?? 1) - 1] ?? "";
  return `${monthName} ${day}, ${year}`;
}

export function formatJobUpdated(job: Pick<Job, "updatedHoursAgo" | "updatedOn" | "updatedAt">) {
  if (job.updatedOn) {
    const [, month, day] = job.updatedOn.split("-").map(Number);
    const monthName = monthNames[(month ?? 1) - 1] ?? "";
    return `${monthName} ${day}`;
  }

  const hoursAgo = job.updatedHoursAgo ?? hoursAgoFromTimestamp(job.updatedAt);
  if (hoursAgo < 1) return "just now";
  if (hoursAgo < 24) return `${Math.round(hoursAgo)}h ago`;
  const days = Math.round(hoursAgo / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.round(days / 7);
  return `${weeks}w ago`;
}

export function jobUpdatedHours(job: Pick<Job, "updatedHoursAgo" | "updatedOn" | "updatedAt">, now = Date.now()) {
  if (job.updatedHoursAgo != null) return job.updatedHoursAgo;
  if (job.updatedAt) return hoursAgoFromTimestamp(job.updatedAt, now);
  if (!job.updatedOn) return 0;
  const [year, month, day] = job.updatedOn.split("-").map(Number);
  const updatedAt = Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1);
  return Math.max(0, (now - updatedAt) / (60 * 60 * 1000));
}

export function jobStatusLabel(status: JobStatus) {
  switch (status) {
    case "scheduled":
      return "Scheduled";
    case "in_progress":
      return "In Progress";
    case "completed":
      return "Completed";
  }
}

export function nextJobNumber(jobs: Job[]) {
  const max = jobs.reduce((highest, job) => {
    const value = Number(job.number.replace(/^JOB-/, ""));
    return Number.isFinite(value) ? Math.max(highest, value) : highest;
  }, 1000);
  return `JOB-${max + 1}`;
}

export async function createJobRecord(input: {
  number: string;
  jobName: string;
  customer: string;
  address: string;
  amount: number;
  scheduledOn: string;
  status: JobStatus;
}) {
  const formData = new FormData();
  formData.set("number", input.number);
  formData.set("jobName", input.jobName);
  formData.set("customer", input.customer);
  formData.set("address", input.address);
  formData.set("amount", String(input.amount));
  formData.set("scheduledOn", input.scheduledOn);
  formData.set("status", input.status);
  const payload = await postForm("/api/jobs", formData);
  return jobFromRow(payload.job as JobRow);
}

export async function updateJobBoardPlacement(
  jobId: string,
  boardLocation: JobBoardLocation,
  crewId: CrewId | null = null,
) {
  const formData = new FormData();
  formData.set("jobId", jobId);
  formData.set("boardLocation", boardLocation);
  if (crewId) formData.set("crewId", crewId);
  const payload = await postForm("/api/jobs", formData, "PATCH");
  return jobFromRow(payload.job as JobRow);
}

export async function deleteJobRecord(jobId: string) {
  const formData = new FormData();
  formData.set("jobId", jobId);
  formData.set("hardDelete", "true");
  await postForm("/api/jobs", formData, "DELETE");
}
