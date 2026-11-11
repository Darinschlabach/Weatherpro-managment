import { sampleJobs, type Job } from "@/lib/jobs";

export type JobBuckets = {
  queue: string[];
  archive: string[];
  deleted: string[];
};

export const crewIds = ["foam", "walls", "attic", "prep"] as const;

export type CrewId = (typeof crewIds)[number];

export type CrewAssignments = Record<CrewId, string[]>;

const bucketKey = "weatherpro-job-buckets";
const createdKey = "weatherpro-created-jobs";
const assignmentKey = "weatherpro-crew-assignments";

export const jobBucketsChanged = "weatherpro-jobs-changed";

export function emptyJobBuckets(): JobBuckets {
  return { queue: [], archive: [], deleted: [] };
}

function stringList(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

export function readJobBuckets(): JobBuckets {
  if (typeof window === "undefined") return emptyJobBuckets();
  try {
    const value = JSON.parse(sessionStorage.getItem(bucketKey) ?? "");
    return {
      queue: stringList(value?.queue),
      archive: stringList(value?.archive),
      deleted: stringList(value?.deleted),
    };
  } catch {
    return emptyJobBuckets();
  }
}

function writeJobBuckets(next: JobBuckets, assignments?: CrewAssignments) {
  sessionStorage.setItem(bucketKey, JSON.stringify(next));
  if (assignments) sessionStorage.setItem(assignmentKey, JSON.stringify(assignments));
  window.dispatchEvent(new Event(jobBucketsChanged));
}

export function emptyCrewAssignments(): CrewAssignments {
  return { foam: [], walls: [], attic: [], prep: [] };
}

export function readCrewAssignments(): CrewAssignments {
  if (typeof window === "undefined") return emptyCrewAssignments();
  try {
    const value = JSON.parse(sessionStorage.getItem(assignmentKey) ?? "");
    const next = emptyCrewAssignments();
    for (const crew of crewIds) next[crew] = stringList(value?.[crew]);
    return next;
  } catch {
    return emptyCrewAssignments();
  }
}

function clearedAssignment(id: string, current = readCrewAssignments()) {
  const next = emptyCrewAssignments();
  for (const crew of crewIds) next[crew] = without(current[crew], id);
  return next;
}

function without(ids: string[], id: string) {
  return ids.filter((item) => item !== id);
}

export function moveJobToQueue(id: string) {
  const current = readJobBuckets();
  writeJobBuckets(
    {
      queue: [id, ...without(current.queue, id)],
      archive: without(current.archive, id),
      deleted: without(current.deleted, id),
    },
    clearedAssignment(id),
  );
}

export function moveJobToArchive(id: string) {
  const current = readJobBuckets();
  writeJobBuckets(
    {
      queue: without(current.queue, id),
      archive: [id, ...without(current.archive, id)],
      deleted: without(current.deleted, id),
    },
    clearedAssignment(id),
  );
}

export function deleteStoredJob(id: string) {
  const current = readJobBuckets();
  writeJobBuckets(
    {
      queue: without(current.queue, id),
      archive: without(current.archive, id),
      deleted: [id, ...without(current.deleted, id)],
    },
    clearedAssignment(id),
  );
}

export function assignJobToCrew(id: string, crew: CrewId) {
  const current = readJobBuckets();
  const assignments = clearedAssignment(id);
  assignments[crew] = [...assignments[crew], id];
  writeJobBuckets(
    {
      queue: without(current.queue, id),
      archive: without(current.archive, id),
      deleted: without(current.deleted, id),
    },
    assignments,
  );
}

export function readCreatedJobs(): Job[] {
  if (typeof window === "undefined") return [];
  try {
    const value = JSON.parse(sessionStorage.getItem(createdKey) ?? "[]");
    return Array.isArray(value) ? value.filter(isJob) : [];
  } catch {
    return [];
  }
}

export function saveCreatedJob(job: Job) {
  const current = readCreatedJobs().filter((item) => item.id !== job.id);
  sessionStorage.setItem(createdKey, JSON.stringify([job, ...current]));
}

export function readAllJobs() {
  const known = new Set(sampleJobs.map((job) => job.id));
  return [...readCreatedJobs().filter((job) => !known.has(job.id)), ...sampleJobs];
}

export function jobsForBucket(jobs: Job[], bucket: "queue" | "archive", buckets = readJobBuckets()) {
  const ids = new Set(buckets[bucket]);
  return jobs.filter((job) => ids.has(job.id) && !buckets.deleted.includes(job.id));
}

export function jobsInOrder(jobs: Job[], ids: string[], deleted: string[] = []) {
  const byId = new Map(jobs.map((job) => [job.id, job]));
  const gone = new Set(deleted);
  return ids.flatMap((id) => {
    const job = byId.get(id);
    return job && !gone.has(id) ? [job] : [];
  });
}

export function activeJobs(jobs: Job[], buckets = readJobBuckets(), assignments: CrewAssignments = emptyCrewAssignments()) {
  const hidden = new Set([...buckets.queue, ...buckets.archive, ...buckets.deleted, ...crewIds.flatMap((crew) => assignments[crew])]);
  return jobs.filter((job) => !hidden.has(job.id));
}

function isJob(value: unknown): value is Job {
  if (!value || typeof value !== "object") return false;
  const job = value as Partial<Job>;
  return typeof job.id === "string" && typeof job.number === "string" && typeof job.jobName === "string";
}
