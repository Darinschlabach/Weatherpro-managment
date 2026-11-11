"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, MoreHorizontal, Pencil } from "lucide-react";
import { deleteStoredJob, moveJobToArchive, moveJobToQueue, readAllJobs } from "@/lib/jobPlacements";
import { formatJobAmount, formatJobDate, jobStatusLabel, type JobStatus } from "@/lib/jobs";

const tabs = ["Overview", "Financials"] as const;
type JobTab = (typeof tabs)[number];

const statusClassName: Record<JobStatus, string> = {
  scheduled: "bg-sky-50 text-sky-700",
  in_progress: "bg-amber-50 text-amber-700",
  completed: "bg-emerald-50 text-emerald-700",
};

const progressByStatus: Record<JobStatus, { overall: number; stages: Array<{ label: string; value: number }> }> = {
  scheduled: {
    overall: 33,
    stages: [
      { label: "Scheduled", value: 33 },
      { label: "Install", value: 0 },
    ],
  },
  in_progress: {
    overall: 66,
    stages: [
      { label: "Scheduled", value: 100 },
      { label: "Install", value: 50 },
    ],
  },
  completed: {
    overall: 100,
    stages: [
      { label: "Scheduled", value: 100 },
      { label: "Install", value: 100 },
    ],
  },
};

export function JobDetail({ jobId }: { jobId: string }) {
  const router = useRouter();
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const job = useMemo(() => readAllJobs().find((item) => item.id === jobId) ?? null, [jobId]);
  const defaultName = job?.jobName ?? "Job";
  const customer = job?.customer ?? "—";
  const amount = job?.amount ?? 0;
  const status = job?.status ?? "scheduled";
  const progress = progressByStatus[status];

  const [tab, setTab] = useState<JobTab>("Overview");
  const [name, setName] = useState(defaultName);
  const [editingName, setEditingName] = useState(false);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    setName(defaultName);
    setEditingName(false);
    setNotes("");
    setTab("Overview");
    setMenuOpen(false);
  }, [defaultName, jobId]);

  useEffect(() => {
    if (!menuOpen) return;
    function close(event: MouseEvent) {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    }
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuOpen]);

  function moveToQueue() {
    moveJobToQueue(jobId);
    setMenuOpen(false);
    router.push("/dashboard?queue=open");
  }

  function moveToArchive() {
    moveJobToArchive(jobId);
    setMenuOpen(false);
    router.push("/jobs/archive");
  }

  function deleteJob() {
    const confirmed = window.confirm(`Delete ${name}?`);
    if (!confirmed) return;
    deleteStoredJob(jobId);
    setMenuOpen(false);
    router.push("/jobs");
  }

  return (
    <div>
      <Link href="/jobs" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        All jobs
      </Link>

      <div className="mt-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          {editingName ? (
            <input
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              onBlur={() => setEditingName(false)}
              onKeyDown={(event) => {
                if (event.key === "Enter") setEditingName(false);
              }}
              className="w-full max-w-xl rounded-md border border-slate-300 px-2 py-1 text-3xl font-semibold tracking-tight text-slate-950 outline-none ring-brand-600 focus:ring-2"
              aria-label="Job name"
            />
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-3xl font-semibold tracking-tight text-slate-950">{name}</h1>
              <button
                type="button"
                onClick={() => setEditingName(true)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Edit job name"
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusClassName[status]}`}>
                {jobStatusLabel(status)}
              </span>
            </div>
          )}
          <p className="mt-1 text-sm text-slate-500">
            {customer} · {formatJobAmount(amount)}
          </p>
        </div>
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
            aria-label="Job actions"
            aria-expanded={menuOpen}
          >
            <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
          </button>
          {menuOpen ? (
            <div className="absolute right-0 z-10 mt-2 w-48 rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
              <MenuItem label="Move to Queue" onClick={moveToQueue} />
              <MenuItem label="Move to Archive" onClick={moveToArchive} />
              <MenuItem label="Delete" onClick={deleteJob} danger />
            </div>
          ) : null}
        </div>
      </div>

      <div className="mt-6 flex gap-5 border-b border-slate-200">
        {tabs.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={
              tab === item
                ? "-mb-px border-b-2 border-slate-900 pb-2 text-sm font-semibold text-slate-900"
                : "-mb-px border-b-2 border-transparent pb-2 text-sm text-slate-500 hover:text-slate-800"
            }
          >
            {item}
          </button>
        ))}
      </div>

      {tab === "Overview" ? (
        <>
          <section className="mt-5 grid gap-4 xl:grid-cols-4">
            <Card title="Financial summary">
              <Metric label="Contract Value" value={formatJobAmount(amount)} strong />
              <Metric label="Payments Made" value={formatJobAmount(0)} valueClassName="text-emerald-600" />
              <div className="mt-3 border-t border-slate-200 pt-3">
                <p className="text-sm text-slate-500">Amount Due</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">{formatJobAmount(amount)}</p>
              </div>
            </Card>

            <Card title="Project timeline">
              <TimelineRow label="Scheduled" value={job ? formatJobDate(job.scheduledOn) : "—"} />
              <TimelineRow label="Measure Date" value="—" />
              <TimelineRow label="Start Date" value="—" />
              <TimelineRow label="Est. Completion" value="—" />
              <TimelineRow label="Follow Up" value="—" />
            </Card>

            <Card title="Job progress">
              <div className="flex items-center gap-3">
                <ProgressRing value={progress.overall} />
                <p className="text-sm text-slate-600">Overall</p>
              </div>
              <div className="mt-4 space-y-2">
                {progress.stages.map((stage) => (
                  <p key={stage.label} className="flex items-center justify-between text-sm text-slate-600">
                    <span>{stage.label}</span>
                    <span className={stage.value > 0 ? "font-medium text-emerald-600" : "text-slate-400"}>
                      {stage.value}%
                    </span>
                  </p>
                ))}
              </div>
            </Card>

            <Card title="Alerts">
              <p className="text-sm text-slate-500">No alerts</p>
            </Card>
          </section>

          <section className="mt-4 grid gap-4 xl:grid-cols-3">
            <Card title="Job notes">
              <textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Add notes about this job..."
                className="mt-1 min-h-40 w-full resize-none rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none ring-brand-600 placeholder:text-slate-400 focus:ring-2"
              />
            </Card>

            <Card
              title="Job info"
              action={
                <button type="button" className="text-slate-400 hover:text-slate-700" aria-label="Edit job info">
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                </button>
              }
            >
              <InfoBlock label="Address" value={job?.address || "—"} />
              <InfoBlock label="Phone" value="—" />
              <InfoBlock label="Email" value="—" />
              <InfoBlock label="Fax" value="—" />
            </Card>

            <Card
              title="Job contact"
              action={
                <button type="button" className="text-sm font-medium text-rose-600 hover:text-rose-700">
                  + Change Contact
                </button>
              }
            >
              <p className="text-base font-semibold text-slate-900">{customer}</p>
              <p className="mt-2 text-sm text-slate-500">—</p>
              <p className="mt-3 text-sm text-slate-500">Customer</p>
            </Card>
          </section>
        </>
      ) : (
        <section className="mt-5 rounded-xl border border-dashed border-slate-200 px-5 py-16 text-center text-sm text-slate-500">
          {tab} will go here.
        </section>
      )}
    </div>
  );
}

function MenuItem({ label, onClick, danger = false }: { label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full rounded-md px-3 py-2 text-left text-sm hover:bg-slate-50 ${danger ? "text-rose-600" : "text-slate-700"}`}
    >
      {label}
    </button>
  );
}

function Card({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Metric({
  label,
  value,
  strong = false,
  valueClassName = "text-slate-900",
}: {
  label: string;
  value: string;
  strong?: boolean;
  valueClassName?: string;
}) {
  return (
    <p className="mt-2 flex items-center justify-between gap-4 text-sm first:mt-0">
      <span className="text-slate-600">{label}</span>
      <span className={strong ? `font-semibold ${valueClassName}` : valueClassName}>{value}</span>
    </p>
  );
}

function TimelineRow({ label, value }: { label: string; value: string }) {
  return (
    <p className="mt-2 flex items-center justify-between gap-4 text-sm first:mt-0">
      <span className="text-slate-600">{label}</span>
      <span className="text-slate-800">{value}</span>
    </p>
  );
}

function InfoBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="mt-3 first:mt-0">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-0.5 text-sm text-slate-900">{value}</p>
    </div>
  );
}

function ProgressRing({ value }: { value: number }) {
  const radius = 15;
  const circumference = 2 * Math.PI * radius;
  const filled = (Math.min(100, Math.max(0, value)) / 100) * circumference;

  return (
    <div className="relative h-16 w-16 shrink-0">
      <svg viewBox="0 0 36 36" className="h-16 w-16 -rotate-90" aria-hidden="true">
        <circle cx="18" cy="18" r={radius} fill="none" stroke="#e5e7eb" strokeWidth="3" />
        <circle
          cx="18"
          cy="18"
          r={radius}
          fill="none"
          stroke="#16a34a"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={`${filled} ${circumference}`}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-sm font-semibold text-slate-800">{value}%</span>
    </div>
  );
}
