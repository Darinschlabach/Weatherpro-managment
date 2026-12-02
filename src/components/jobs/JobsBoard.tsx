"use client";

import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type MouseEvent as ReactMouseEvent, type ReactNode, type RefObject } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Briefcase, Calendar, ChevronDown, ChevronRight, CircleDollarSign, Columns3, FileText, Hammer, Plus, RefreshCw, Search } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { activeJobs, bucketsFromJobs } from "@/lib/jobPlacements";
import {
  createJobRecord,
  formatJobAmount,
  formatJobDate,
  formatJobUpdated,
  jobDateRanges,
  jobStatusLabel,
  jobUpdatedHours,
  nextJobNumber,
  type Job,
  type JobDateRangeId,
  type JobStatus,
  type JobStatusFilter,
} from "@/lib/jobs";

const statusClassName: Record<JobStatus, string> = {
  scheduled: "bg-sky-50 text-sky-700",
  in_progress: "bg-amber-50 text-amber-700",
  completed: "bg-emerald-50 text-emerald-700",
};

type VisibleColumns = {
  jobName: boolean;
  customer: boolean;
  amount: boolean;
  scheduled: boolean;
  status: boolean;
  updated: boolean;
};

const defaultColumns: VisibleColumns = {
  jobName: true,
  customer: true,
  amount: true,
  scheduled: true,
  status: true,
  updated: true,
};

const columnOptions: Array<{ key: keyof VisibleColumns; label: string }> = [
  { key: "jobName", label: "Job name" },
  { key: "customer", label: "Customer" },
  { key: "amount", label: "Amount" },
  { key: "scheduled", label: "Scheduled" },
  { key: "status", label: "Status" },
  { key: "updated", label: "Updated" },
];

type SummaryCard = "total" | "scheduled" | "in_progress" | "completed";

const inputClassName =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none ring-brand-600 focus:ring-2";

export function JobsBoard({
  initialJobs,
  loadError,
}: {
  initialJobs: Job[];
  loadError?: string;
}) {
  const router = useRouter();
  const [jobs, setJobs] = useState<Job[]>(initialJobs);
  const [query, setQuery] = useState("");
  const [listFilter, setListFilter] = useState<JobStatusFilter>("all");
  const [activeCard, setActiveCard] = useState<SummaryCard | null>(null);
  const [dateRange, setDateRange] = useState<JobDateRangeId>("all");
  const [columns, setColumns] = useState<VisibleColumns>(defaultColumns);
  const [dateMenuOpen, setDateMenuOpen] = useState(false);
  const [columnMenuOpen, setColumnMenuOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState(loadError ?? "");
  const dateMenuRef = useRef<HTMLDivElement>(null);
  const columnMenuRef = useRef<HTMLDivElement>(null);

  useDismiss(dateMenuOpen, dateMenuRef, () => setDateMenuOpen(false));
  useDismiss(columnMenuOpen, columnMenuRef, () => setColumnMenuOpen(false));

  useEffect(() => {
    setJobs(initialJobs);
  }, [initialJobs]);

  const buckets = useMemo(() => bucketsFromJobs(jobs), [jobs]);
  const listed = useMemo(() => activeJobs(jobs), [jobs]);
  const archivedCount = buckets.archive.length;

  const counts = useMemo(() => {
    const scheduled = listed.filter((job) => job.status === "scheduled");
    const inProgress = listed.filter((job) => job.status === "in_progress");
    const completed = listed.filter((job) => job.status === "completed");
    return {
      total: listed.length,
      scheduled: scheduled.length,
      inProgress: inProgress.length,
      completed: completed.length,
      completedValue: completed.reduce((total, job) => total + job.amount, 0),
    };
  }, [listed]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const range = jobDateRanges.find((item) => item.id === dateRange);
    return listed.filter((job) => {
      if (listFilter !== "all" && job.status !== listFilter) return false;
      if (range?.maxHours != null && jobUpdatedHours(job) > range.maxHours) return false;
      if (!needle) return true;
      const haystack = [job.number, job.jobName, job.customer, job.address].join(" ").toLowerCase();
      return haystack.includes(needle);
    });
  }, [dateRange, listed, listFilter, query]);

  const filters: Array<{ id: JobStatusFilter; label: string }> = [
    { id: "all", label: "All Jobs" },
    { id: "scheduled", label: `Scheduled (${counts.scheduled})` },
    { id: "in_progress", label: `In Progress (${counts.inProgress})` },
    { id: "completed", label: `Completed (${counts.completed})` },
  ];

  const selectedRange = jobDateRanges.find((item) => item.id === dateRange) ?? jobDateRanges[0];

  function applyFilter(next: JobStatusFilter, card: SummaryCard | null) {
    setListFilter(next);
    setActiveCard(card);
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-slate-900">Jobs</h1>
          <p className="mt-1 text-sm text-slate-500">Schedule and track insulation jobs from quote to completion.</p>
        </div>
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-brand-800 px-4 text-sm font-semibold text-white hover:bg-brand-900"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          New Job
        </button>
      </div>

      {error ? (
        <p className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}

      <section className="mt-5 grid overflow-hidden rounded-xl bg-[#eef3fb] sm:grid-cols-2 xl:grid-cols-5" aria-label="Job summary">
        <SummaryButton
          active={activeCard === "total"}
          icon={<Briefcase className="h-[18px] w-[18px]" aria-hidden="true" />}
          value={String(counts.total)}
          label="Total Jobs"
          onClick={() => applyFilter("all", "total")}
        />
        <SummaryButton
          active={activeCard === "scheduled"}
          icon={<Calendar className="h-[18px] w-[18px]" aria-hidden="true" />}
          value={String(counts.scheduled)}
          label="Scheduled"
          onClick={() => applyFilter("scheduled", "scheduled")}
        />
        <SummaryButton
          active={activeCard === "in_progress"}
          icon={<Hammer className="h-[18px] w-[18px]" aria-hidden="true" />}
          value={String(counts.inProgress)}
          label="In Progress"
          onClick={() => applyFilter("in_progress", "in_progress")}
        />
        <SummaryButton
          active={activeCard === "completed"}
          icon={<CircleDollarSign className="h-[18px] w-[18px]" aria-hidden="true" />}
          value={formatJobAmount(counts.completedValue)}
          label="Completed Value"
          onClick={() => applyFilter("completed", "completed")}
        />
        <Link
          href="/jobs/archive"
          className="flex items-center gap-3 border-t border-white px-5 py-4 text-left first:border-t-0 hover:bg-white/45 sm:[&:nth-child(2)]:border-t-0 sm:[&:nth-child(odd)]:border-l-0 xl:border-t-0 xl:border-l xl:first:border-l-0"
        >
          <RefreshCw className="h-[18px] w-[18px] text-slate-400" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block text-[22px] font-semibold leading-none tracking-tight text-slate-900 tabular-nums">{archivedCount}</span>
            <span className="mt-1.5 block text-[13px] text-slate-500">Archived</span>
          </span>
        </Link>
      </section>

      <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Job status">
        {filters.map((filter) => {
          const active = listFilter === filter.id;
          return (
            <button
              key={filter.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => applyFilter(filter.id, null)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                active ? "bg-brand-800 text-white" : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {filter.label}
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex flex-col gap-2 lg:flex-row lg:items-center">
        <label htmlFor="job-search" className="sr-only">
          Search jobs
        </label>
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            id="job-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search jobs by customer, job #, job name, or address..."
            className="h-10 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-sm text-slate-800 outline-none ring-brand-600 placeholder:text-slate-400 focus:ring-2"
          />
        </div>
        <div className="flex gap-2">
          <div className="relative" ref={dateMenuRef}>
            <button
              type="button"
              aria-expanded={dateMenuOpen}
              aria-haspopup="menu"
              onClick={() => {
                setDateMenuOpen((open) => !open);
                setColumnMenuOpen(false);
              }}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Calendar className="h-4 w-4 text-slate-500" aria-hidden="true" />
              {dateRange === "all" ? "Date Range" : selectedRange.label}
              <ChevronDown className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </button>
            {dateMenuOpen ? (
              <div role="menu" className="absolute right-0 z-20 mt-2 w-48 rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
                {jobDateRanges.map((range) => (
                  <button
                    key={range.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={dateRange === range.id}
                    onClick={() => {
                      setDateRange(range.id);
                      setDateMenuOpen(false);
                    }}
                    className={`flex w-full rounded-md px-3 py-2 text-left text-sm ${
                      dateRange === range.id ? "bg-brand-50 font-medium text-brand-900" : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {range.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <div className="relative" ref={columnMenuRef}>
            <button
              type="button"
              aria-expanded={columnMenuOpen}
              aria-haspopup="menu"
              onClick={() => {
                setColumnMenuOpen((open) => !open);
                setDateMenuOpen(false);
              }}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Columns3 className="h-4 w-4 text-slate-500" aria-hidden="true" />
              Columns
            </button>
            {columnMenuOpen ? (
              <div role="menu" className="absolute right-0 z-20 mt-2 w-48 rounded-lg border border-slate-200 bg-white p-2 shadow-lg">
                {columnOptions.map((column) => (
                  <label key={column.key} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm text-slate-700 hover:bg-slate-50">
                    <input
                      type="checkbox"
                      checked={columns[column.key]}
                      onChange={() =>
                        setColumns((current) => ({
                          ...current,
                          [column.key]: !current[column.key],
                        }))
                      }
                      className="h-4 w-4 accent-brand-800"
                    />
                    {column.label}
                  </label>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[860px] border-separate border-spacing-0 text-left">
          <thead>
            <tr className="text-[11px] font-semibold tracking-[0.08em] text-slate-400 uppercase">
              <th scope="col" className="px-3 pb-3 font-semibold">
                Job #
              </th>
              {columns.jobName ? (
                <th scope="col" className="px-3 pb-3 font-semibold">
                  Job name
                </th>
              ) : null}
              {columns.customer ? (
                <th scope="col" className="px-3 pb-3 font-semibold">
                  Customer
                </th>
              ) : null}
              {columns.amount ? (
                <th scope="col" className="px-3 pb-3 font-semibold">
                  Amount
                </th>
              ) : null}
              {columns.scheduled ? (
                <th scope="col" className="px-3 pb-3 font-semibold">
                  Scheduled
                </th>
              ) : null}
              {columns.status ? (
                <th scope="col" className="px-3 pb-3 font-semibold">
                  Status
                </th>
              ) : null}
              {columns.updated ? (
                <th scope="col" className="px-3 pb-3 font-semibold">
                  Updated
                </th>
              ) : null}
              <th scope="col" className="w-10 pb-3">
                <span className="sr-only">Open</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((job) => (
              <tr key={job.id} className="cursor-pointer hover:bg-slate-50" onClick={() => router.push(`/jobs/${job.id}`)}>
                <td className="border-t border-slate-100 px-3 py-3.5 whitespace-nowrap">
                  <Link
                    href={`/jobs/${job.id}`}
                    className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 hover:underline"
                    onClick={(event: ReactMouseEvent<HTMLAnchorElement>) => event.stopPropagation()}
                  >
                    <FileText className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    {job.number}
                  </Link>
                </td>
                {columns.jobName ? (
                  <td className="border-t border-slate-100 px-3 py-3.5 text-sm whitespace-nowrap text-slate-700">{job.jobName}</td>
                ) : null}
                {columns.customer ? (
                  <td className="border-t border-slate-100 px-3 py-3.5 text-sm whitespace-nowrap text-slate-600">{job.customer}</td>
                ) : null}
                {columns.amount ? (
                  <td className="border-t border-slate-100 px-3 py-3.5 text-sm whitespace-nowrap text-slate-700 tabular-nums">
                    {formatJobAmount(job.amount)}
                  </td>
                ) : null}
                {columns.scheduled ? (
                  <td className="border-t border-slate-100 px-3 py-3.5 text-sm whitespace-nowrap text-slate-600">{formatJobDate(job.scheduledOn)}</td>
                ) : null}
                {columns.status ? (
                  <td className="border-t border-slate-100 px-3 py-3.5 whitespace-nowrap">
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${statusClassName[job.status]}`}>
                      {jobStatusLabel(job.status)}
                    </span>
                  </td>
                ) : null}
                {columns.updated ? (
                  <td className="border-t border-slate-100 px-3 py-3.5 text-sm whitespace-nowrap text-slate-500">{formatJobUpdated(job)}</td>
                ) : null}
                <td className="border-t border-slate-100 px-2 py-3.5 text-right">
                  <ChevronRight className="ml-auto h-4 w-4 text-slate-300" aria-hidden="true" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 ? (
          <p className="border-t border-slate-100 px-3 py-10 text-center text-sm text-slate-500">No jobs match this view.</p>
        ) : null}
      </div>

      <NewJobDialog
        open={creating}
        nextNumber={nextJobNumber(jobs)}
        onClose={() => setCreating(false)}
        onCreate={async (draft) => {
          const job = await createJobRecord({
            number: draft.number,
            jobName: draft.jobName,
            customer: draft.customer,
            address: draft.address,
            amount: draft.amount,
            scheduledOn: draft.scheduledOn,
            status: draft.status,
          });
          setJobs((current) => [job, ...current]);
          setCreating(false);
          setListFilter("all");
          setActiveCard(null);
          setQuery("");
          setError("");
          router.push(`/jobs/${job.id}`);
        }}
      />
    </div>
  );
}

function SummaryButton({
  active,
  icon,
  value,
  label,
  onClick,
}: {
  active: boolean;
  icon: ReactNode;
  value: string;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex items-center gap-3 border-t border-white px-5 py-4 text-left first:border-t-0 hover:bg-white/45 sm:[&:nth-child(2)]:border-t-0 sm:[&:nth-child(odd)]:border-l-0 xl:border-t-0 xl:border-l xl:first:border-l-0 ${
        active ? "ring-2 ring-brand-800 ring-inset" : ""
      }`}
    >
      <span className="text-slate-400">{icon}</span>
      <span className="min-w-0">
        <span className="block text-[22px] font-semibold leading-none tracking-tight text-slate-900 tabular-nums">{value}</span>
        <span className="mt-1.5 block text-[13px] text-slate-500">{label}</span>
      </span>
    </button>
  );
}

function NewJobDialog({
  open,
  nextNumber,
  onClose,
  onCreate,
}: {
  open: boolean;
  nextNumber: string;
  onClose: () => void;
  onCreate: (job: Job) => Promise<void>;
}) {
  const formId = useId();
  const [jobName, setJobName] = useState("");
  const [customer, setCustomer] = useState("");
  const [address, setAddress] = useState("");
  const [amount, setAmount] = useState("");
  const [scheduledOn, setScheduledOn] = useState("");
  const [status, setStatus] = useState<JobStatus>("scheduled");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setJobName("");
    setCustomer("");
    setAddress("");
    setAmount("");
    setScheduledOn("");
    setStatus("scheduled");
    setError("");
    setSaving(false);
  }, [open]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsedAmount = Number(amount.replace(/[$,\s]/g, ""));
    if (!jobName.trim() || !customer.trim() || !scheduledOn) {
      setError("Job name, customer, and scheduled date are required.");
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError("Enter an amount greater than zero.");
      return;
    }
    try {
      setSaving(true);
      await onCreate({
        id: "pending",
        number: nextNumber,
        jobName: jobName.trim(),
        customer: customer.trim(),
        address: address.trim(),
        amount: Math.round(parsedAmount),
        scheduledOn,
        status,
        boardLocation: "available",
        crewId: null,
        sortOrder: 0,
        updatedHoursAgo: 0,
        updatedOn: null,
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Failed to create job.");
      setSaving(false);
    }
  }

  return (
    <Modal title="New Job" description={`This job will be saved as ${nextNumber}.`} open={open} onClose={onClose}>
      <form id={formId} className="space-y-3" onSubmit={(event) => void handleSubmit(event)}>
        {error ? (
          <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
            {error}
          </p>
        ) : null}
        <Field label="Job name" value={jobName} onChange={setJobName} />
        <Field label="Customer" value={customer} onChange={setCustomer} />
        <Field label="Address" value={address} onChange={setAddress} />
        <Field label="Amount" value={amount} onChange={setAmount} inputMode="decimal" />
        <label className="block text-sm font-medium text-slate-700">
          Scheduled
          <input type="date" value={scheduledOn} onChange={(event) => setScheduledOn(event.target.value)} className={`${inputClassName} mt-1`} />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Status
          <select value={status} onChange={(event) => setStatus(event.target.value as JobStatus)} className={`${inputClassName} mt-1`}>
            {(["scheduled", "in_progress", "completed"] as const).map((item) => (
              <option key={item} value={item}>
                {jobStatusLabel(item)}
              </option>
            ))}
          </select>
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-brand-800 px-3.5 py-2 text-sm font-semibold text-white hover:bg-brand-900 disabled:opacity-50"
          >
            {saving ? "Creating..." : "Create job"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function Field({
  label,
  value,
  onChange,
  inputMode,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  inputMode?: "decimal";
}) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      <input value={value} onChange={(event) => onChange(event.target.value)} inputMode={inputMode} className={`${inputClassName} mt-1`} />
    </label>
  );
}

function useDismiss(open: boolean, ref: RefObject<HTMLDivElement | null>, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (!ref.current?.contains(event.target as Node)) onClose();
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose, open, ref]);
}
