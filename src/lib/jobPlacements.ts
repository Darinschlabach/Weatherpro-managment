import { postForm } from "@/lib/client-api";
import { crewIds, type CrewId } from "@/lib/crews";
import { updateJobBoardPlacement, type Job } from "@/lib/jobs";

export { crewIds, type CrewId };

export type JobBuckets = {
  queue: string[];
  archive: string[];
  deleted: string[];
};

export type CrewAssignments = Record<CrewId, string[]>;

export const jobBucketsChanged = "weatherpro-jobs-changed";

export function emptyJobBuckets(): JobBuckets {
  return { queue: [], archive: [], deleted: [] };
}

export function emptyCrewAssignments(): CrewAssignments {
  return Object.fromEntries(crewIds.map((crew) => [crew, []])) as unknown as CrewAssignments;
}

export function bucketsFromJobs(jobs: Job[]): JobBuckets {
  return {
    queue: jobs.filter((job) => job.boardLocation === "queue").sort(bySortOrder).map((job) => job.id),
    archive: jobs.filter((job) => job.boardLocation === "archive").sort(bySortOrder).map((job) => job.id),
    deleted: jobs.filter((job) => job.boardLocation === "deleted").sort(bySortOrder).map((job) => job.id),
  };
}

export function assignmentsFromJobs(jobs: Job[]): CrewAssignments {
  const next = emptyCrewAssignments();
  for (const crew of crewIds) {
    next[crew] = jobs
      .filter((job) => job.boardLocation === "crew" && job.crewId === crew)
      .sort(bySortOrder)
      .map((job) => job.id);
  }
  return next;
}

function bySortOrder(a: Job, b: Job) {
  return a.sortOrder - b.sortOrder;
}

function notifyJobsChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(jobBucketsChanged));
  }
}

export function jobsForBucket(jobs: Job[], bucket: "queue" | "archive") {
  return jobs
    .filter((job) => job.boardLocation === bucket)
    .sort(bySortOrder);
}

export function jobsInOrder(jobs: Job[], ids: string[], deleted: string[] = []) {
  const byId = new Map(jobs.map((job) => [job.id, job]));
  const gone = new Set(deleted);
  return ids.flatMap((id) => {
    const job = byId.get(id);
    return job && !gone.has(id) ? [job] : [];
  });
}

export function activeJobs(jobs: Job[]) {
  return jobs.filter((job) => job.boardLocation === "available");
}

export async function moveJobToQueue(id: string) {
  const job = await updateJobBoardPlacement(id, "queue", null);
  notifyJobsChanged();
  return job;
}

export async function moveJobToArchive(id: string) {
  const job = await updateJobBoardPlacement(id, "archive", null);
  notifyJobsChanged();
  return job;
}

export async function deleteStoredJob(id: string) {
  const job = await updateJobBoardPlacement(id, "deleted", null);
  notifyJobsChanged();
  return job;
}

export async function assignJobToCrew(id: string, crew: CrewId) {
  const job = await updateJobBoardPlacement(id, "crew", crew);
  notifyJobsChanged();
  return job;
}

export async function moveJobToAvailable(id: string) {
  const job = await updateJobBoardPlacement(id, "available", null);
  notifyJobsChanged();
  return job;
}

export type CrewMemberPlacementRow = {
  id: string;
  employee_id: string;
  crew_id: string;
  sort_order: number | null;
};

export type MemberPlacements = Record<CrewId, string[]>;

export function emptyMemberPlacements(): MemberPlacements {
  return Object.fromEntries(crewIds.map((crew) => [crew, []])) as unknown as MemberPlacements;
}

export function memberPlacementsFromRows(rows: CrewMemberPlacementRow[]): MemberPlacements {
  const next = emptyMemberPlacements();
  const sorted = [...rows].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  for (const row of sorted) {
    if (!crewIds.includes(row.crew_id as CrewId)) continue;
    next[row.crew_id as CrewId].push(row.employee_id);
  }
  return next;
}

export async function saveCrewMemberPlacement(employeeId: string, crewId: CrewId | null) {
  const formData = new FormData();
  formData.set("employeeId", employeeId);
  if (crewId) formData.set("crewId", crewId);
  else formData.set("remove", "true");
  const payload = await postForm("/api/crew-members", formData);
  return memberPlacementsFromRows((payload.placements as CrewMemberPlacementRow[] | undefined) ?? []);
}
