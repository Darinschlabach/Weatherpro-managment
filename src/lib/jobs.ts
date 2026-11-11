export const jobStatuses = ["scheduled", "in_progress", "completed"] as const;

export type JobStatus = (typeof jobStatuses)[number];

export type Job = {
  id: string;
  number: string;
  jobName: string;
  customer: string;
  address: string;
  amount: number;
  scheduledOn: string;
  status: JobStatus;
  updatedHoursAgo: number | null;
  updatedOn: string | null;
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

export const sampleJobs: Job[] = [
  {
    id: "job-1048",
    number: "JOB-1048",
    jobName: "Birch Street Attic",
    customer: "Lena Ortiz",
    address: "18 Birch St, Ann Arbor, MI",
    amount: 6400,
    scheduledOn: "2026-11-12",
    status: "scheduled",
    updatedHoursAgo: 5,
    updatedOn: null,
  },
  {
    id: "job-1047",
    number: "JOB-1047",
    jobName: "Harbor Loft",
    customer: "Miles Chen",
    address: "90 Harbor Ave, Toledo, OH",
    amount: 11250,
    scheduledOn: "2026-11-06",
    status: "in_progress",
    updatedHoursAgo: 26,
    updatedOn: null,
  },
  {
    id: "job-1046",
    number: "JOB-1046",
    jobName: "County Barn",
    customer: "Harper Lane",
    address: "440 County Road 12, Lansing, MI",
    amount: 8900,
    scheduledOn: "2026-10-28",
    status: "completed",
    updatedHoursAgo: 48,
    updatedOn: null,
  },
  {
    id: "job-1045",
    number: "JOB-1045",
    jobName: "Elm Apartments",
    customer: "Rowan Ellis",
    address: "210 Elm St, Kalamazoo, MI",
    amount: 18600,
    scheduledOn: "2026-11-18",
    status: "scheduled",
    updatedHoursAgo: 24 * 3,
    updatedOn: null,
  },
  {
    id: "job-1044",
    number: "JOB-1044",
    jobName: "Glasshouse Studio",
    customer: "Nina Patel",
    address: "7 Glasshouse Rd, Grand Rapids, MI",
    amount: 4750,
    scheduledOn: "2026-11-04",
    status: "in_progress",
    updatedHoursAgo: 24 * 4,
    updatedOn: null,
  },
  {
    id: "job-1043",
    number: "JOB-1043",
    jobName: "South Depot",
    customer: "Atlas Framing",
    address: "800 Depot St, Fort Wayne, IN",
    amount: 22100,
    scheduledOn: "2026-10-22",
    status: "completed",
    updatedHoursAgo: 24 * 6,
    updatedOn: null,
  },
  {
    id: "job-1042",
    number: "JOB-1042",
    jobName: "Ridge Cabin",
    customer: "Theo Marsh",
    address: "33 Ridge Rd, Bloomington, IN",
    amount: 9800,
    scheduledOn: "2026-11-20",
    status: "scheduled",
    updatedHoursAgo: 24 * 8,
    updatedOn: null,
  },
  {
    id: "job-1041",
    number: "JOB-1041",
    jobName: "Market Hall",
    customer: "Quinn Adler",
    address: "512 Market St, Indianapolis, IN",
    amount: 15440,
    scheduledOn: "2026-11-03",
    status: "in_progress",
    updatedHoursAgo: 24 * 9,
    updatedOn: null,
  },
  {
    id: "job-1040",
    number: "JOB-1040",
    jobName: "Willow Cottage",
    customer: "Samira Cole",
    address: "26 Willow Ln, Dayton, OH",
    amount: 3600,
    scheduledOn: "2026-10-16",
    status: "completed",
    updatedHoursAgo: null,
    updatedOn: "2026-10-18",
  },
  {
    id: "job-1039",
    number: "JOB-1039",
    jobName: "Brick Works",
    customer: "Owen Blake",
    address: "101 Brick Works Dr, Columbus, OH",
    amount: 13200,
    scheduledOn: "2026-11-25",
    status: "scheduled",
    updatedHoursAgo: 24 * 12,
    updatedOn: null,
  },
];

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

export function formatJobUpdated(job: Pick<Job, "updatedHoursAgo" | "updatedOn">) {
  if (job.updatedOn) {
    const [, month, day] = job.updatedOn.split("-").map(Number);
    const monthName = monthNames[(month ?? 1) - 1] ?? "";
    return `${monthName} ${day}`;
  }

  const hoursAgo = job.updatedHoursAgo ?? 0;
  if (hoursAgo < 1) return "just now";
  if (hoursAgo < 24) return `${Math.round(hoursAgo)}h ago`;
  const days = Math.round(hoursAgo / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.round(days / 7);
  return `${weeks}w ago`;
}

export function jobUpdatedHours(job: Pick<Job, "updatedHoursAgo" | "updatedOn">, now = Date.now()) {
  if (job.updatedHoursAgo != null) return job.updatedHoursAgo;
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
