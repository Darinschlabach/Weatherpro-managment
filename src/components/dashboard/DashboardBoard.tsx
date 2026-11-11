"use client";

import { useEffect, useMemo, useState, type ComponentType, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { Brush, Building2, Calendar, House, Lock, LockOpen, MapPin, MoreHorizontal, SprayCan, Users, X } from "lucide-react";
import { contactInitials } from "@/lib/contacts";
import { firstNameFromDisplay, greetingForHour } from "@/lib/greeting";
import {
  assignJobToCrew,
  crewIds,
  emptyCrewAssignments,
  jobBucketsChanged,
  jobsInOrder,
  readAllJobs,
  readCrewAssignments,
  readJobBuckets,
  type CrewAssignments,
  type CrewId,
} from "@/lib/jobPlacements";
import type { Job } from "@/lib/jobs";

type CrewMember = {
  id: string;
  initials: string;
  name: string;
  jobTitle?: string;
};

type Crew = {
  id: CrewId;
  name: string;
  icon: ComponentType<{ className?: string }>;
};

type MemberPlacements = Record<CrewId, CrewMember[]>;

type DragJob = {
  kind: "job";
  job: Job;
  sourceCrew: CrewId | null;
};

type DragEmployee = {
  kind: "employee";
  member: CrewMember;
  sourceCrew: CrewId | null;
};

type DragItem = DragJob | DragEmployee;

type DragState = DragItem & {
  x: number;
  y: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
  crewId: CrewId | null;
};

const crews: Crew[] = [
  { id: "foam", name: "Foam Crew", icon: SprayCan },
  { id: "walls", name: "Walls Crew", icon: Building2 },
  { id: "attic", name: "Attic Crew", icon: House },
  { id: "prep", name: "Prep Crew", icon: Brush },
];

const defaultMembers: MemberPlacements = {
  foam: [],
  walls: [],
  attic: [],
  prep: [],
};

const memberKey = "weatherpro-crew-members";

export type DashboardEmployee = {
  id: string;
  name: string;
  jobTitle: string;
};

const dateFormat = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric",
});

const holdMs = 180;
const dragSlop = 8;

function isCrewId(value: string | null): value is CrewId {
  return crewIds.some((id) => id === value);
}

function crewAt(x: number, y: number) {
  const hit = document.elementFromPoint(x, y)?.closest("[data-crew-id]");
  const id = hit?.getAttribute("data-crew-id") ?? null;
  return isCrewId(id) ? id : null;
}

function emptyMembers(): MemberPlacements {
  return { foam: [], walls: [], attic: [], prep: [] };
}

function readStoredIds(): Record<CrewId, string[]> {
  const next: Record<CrewId, string[]> = { foam: [], walls: [], attic: [], prep: [] };
  if (typeof window === "undefined") return next;
  try {
    const value = JSON.parse(sessionStorage.getItem(memberKey) ?? "");
    for (const crew of crewIds) {
      const ids = Array.isArray(value?.[crew]) ? value[crew] : [];
      next[crew] = ids.filter((id: unknown): id is string => typeof id === "string");
    }
  } catch {
    return next;
  }
  return next;
}

function membersFromStorage(roster: DashboardEmployee[]): MemberPlacements {
  const allowed = new Map(roster.map((employee) => [employee.id, employee]));
  const stored = readStoredIds();
  const next = emptyMembers();
  let legacy = false;
  for (const crew of crewIds) {
    for (const id of stored[crew]) {
      const employee = allowed.get(id);
      if (!employee) {
        legacy = true;
        continue;
      }
      next[crew].push({ id: employee.id, initials: contactInitials(employee.name), name: employee.name });
    }
  }
  if (legacy && typeof window !== "undefined") writeMembers(next);
  return next;
}

function writeMembers(next: MemberPlacements) {
  const stored: Record<CrewId, string[]> = { foam: [], walls: [], attic: [], prep: [] };
  for (const crew of crewIds) stored[crew] = next[crew].map((member) => member.id);
  sessionStorage.setItem(memberKey, JSON.stringify(stored));
}

export function DashboardBoard({
  name,
  employees,
  employeeError = "",
}: {
  name: string;
  employees: DashboardEmployee[];
  employeeError?: string;
}) {
  const now = useMemo(() => new Date(), []);
  const greeting = greetingForHour(now.getHours());
  const firstName = firstNameFromDisplay(name);
  const [queueOpen, setQueueOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [queueJobs, setQueueJobs] = useState<Job[]>([]);
  const [assignments, setAssignments] = useState<CrewAssignments>(emptyCrewAssignments);
  const [members, setMembers] = useState<MemberPlacements>(defaultMembers);
  const [locked, setLocked] = useState(true);
  const [dragging, setDragging] = useState<DragState | null>(null);

  useEffect(() => {
    const refresh = () => {
      const buckets = readJobBuckets();
      const nextAssignments = readCrewAssignments();
      const nextJobs = readAllJobs();
      setJobs(nextJobs);
      setQueueJobs(jobsInOrder(nextJobs, buckets.queue, buckets.deleted));
      setAssignments(nextAssignments);
    };
    refresh();
    if (new URLSearchParams(window.location.search).get("queue") === "open") setQueueOpen(true);
    window.addEventListener(jobBucketsChanged, refresh);
    return () => window.removeEventListener(jobBucketsChanged, refresh);
  }, []);

  useEffect(() => {
    setMembers(membersFromStorage(employees));
  }, [employees]);

  useEffect(() => {
    if (!queueOpen && !addOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setQueueOpen(false);
      setAddOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [addOpen, queueOpen]);

  function placeMember(member: CrewMember, crew: CrewId) {
    setMembers((current) => {
      const next = emptyMembers();
      for (const key of crewIds) next[key] = current[key].filter((item) => item.id !== member.id);
      next[crew] = [...next[crew], member];
      writeMembers(next);
      return next;
    });
  }

  function startDrag(event: ReactPointerEvent<HTMLElement>, item: DragItem) {
    if (locked || event.button !== 0) return;
    if ((event.target as HTMLElement).closest("[data-job-menu]")) return;
    event.preventDefault();

    const pointerId = event.pointerId;
    const startX = event.clientX;
    const startY = event.clientY;
    const rect = event.currentTarget.getBoundingClientRect();
    const offsetX = startX - rect.left;
    const offsetY = startY - rect.top;
    const width = rect.width;
    const height = rect.height;
    let started = false;
    let moved = false;

    const begin = (x: number, y: number) => {
      if (!started) started = true;
      if (Math.hypot(x - startX, y - startY) >= dragSlop) moved = true;
      setDragging({ ...item, x, y, offsetX, offsetY, width, height, crewId: moved ? crewAt(x, y) : null });
    };

    const timer = window.setTimeout(() => begin(startX, startY), holdMs);

    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      if (!started && Math.hypot(ev.clientX - startX, ev.clientY - startY) < dragSlop) return;
      begin(ev.clientX, ev.clientY);
    };

    const finish = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      window.clearTimeout(timer);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      if (started && moved) {
        const crewId = crewAt(ev.clientX, ev.clientY);
        if (crewId && crewId !== item.sourceCrew) {
          if (item.kind === "job") assignJobToCrew(item.job.id, crewId);
          else placeMember(item.member, crewId);
        }
      }
      setDragging(null);
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight text-slate-900">
            {greeting}, {firstName}.
          </h1>
          <p className="mt-1 text-sm text-slate-500">Here&apos;s what&apos;s scheduled for today.</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex h-10 items-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 shadow-sm hover:bg-slate-50"
          >
            Add Employee
          </button>
          <button
            type="button"
            aria-pressed={locked}
            aria-label={locked ? "Dashboard locked" : "Dashboard unlocked"}
            onClick={() => setLocked((value) => !value)}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border bg-white shadow-sm ${
              locked ? "border-slate-200 text-slate-700 hover:bg-slate-50" : "border-brand-800 text-brand-800 hover:bg-brand-50"
            }`}
          >
            {locked ? <Lock className="h-4 w-4" aria-hidden="true" /> : <LockOpen className="h-4 w-4" aria-hidden="true" />}
          </button>
          <button
            type="button"
            onClick={() => setQueueOpen(true)}
            className="inline-flex h-10 items-center rounded-lg bg-brand-800 px-4 text-sm font-semibold text-white hover:bg-brand-900"
          >
            Open Queue
          </button>
          <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm">
            <Calendar className="h-4 w-4 text-slate-500" aria-hidden="true" />
            {dateFormat.format(now)}
          </div>
        </div>
      </div>

      <div className="mt-6 grid items-start gap-4 lg:grid-cols-2 xl:grid-cols-4">
        {crews.map((crew) => (
          <CrewCard
            key={crew.id}
            crew={crew}
            members={members[crew.id].filter((member) => employees.some((employee) => employee.id === member.id))}
            jobs={jobsInOrder(jobs, assignments[crew.id])}
            dragging={dragging}
            locked={locked}
            onDragEmployee={(event, member) => startDrag(event, { kind: "employee", member, sourceCrew: crew.id })}
            onDragJob={(event, job) => startDrag(event, { kind: "job", job, sourceCrew: crew.id })}
          />
        ))}
      </div>

      {addOpen && !dragging ? (
        <EmployeeList
          employees={employees.filter((employee) => !crewIds.some((crew) => members[crew].some((member) => member.id === employee.id)))}
          empty={employees.length === 0 ? "No employees on the time clock." : "No employees left to add."}
          error={employeeError}
          locked={locked}
          onClose={() => setAddOpen(false)}
          onHold={(event, employee) =>
            startDrag(event, {
              kind: "employee",
              sourceCrew: null,
              member: {
                id: employee.id,
                initials: contactInitials(employee.name),
                name: employee.name,
                jobTitle: employee.jobTitle,
              },
            })
          }
        />
      ) : null}

      {queueOpen && !dragging ? (
        <QueuePopup
          jobs={queueJobs}
          locked={locked}
          onClose={() => setQueueOpen(false)}
          onHold={(event, job) => startDrag(event, { kind: "job", job, sourceCrew: null })}
        />
      ) : null}

      {dragging
        ? createPortal(
        <div
          className="pointer-events-none fixed z-[70] overflow-hidden rounded-lg bg-slate-50 shadow-lg ring-2 ring-brand-800"
          style={{
            left: dragging.x - dragging.offsetX,
            top: dragging.y - dragging.offsetY,
            width: dragging.width,
            height: dragging.height,
          }}
        >
          {dragging.kind === "employee" ? (
            dragging.sourceCrew ? (
              <div className="flex h-full items-center gap-3 px-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-slate-200 text-[10px] font-semibold text-slate-600">
                  {dragging.member.initials}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800">{dragging.member.name}</span>
              </div>
            ) : (
              <div className="flex h-full items-center gap-3 bg-white px-4">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-200 text-[11px] font-semibold text-slate-600">
                  {dragging.member.initials}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-slate-900">{dragging.member.name}</span>
                  {dragging.member.jobTitle ? (
                    <span className="block truncate text-xs text-slate-500">{dragging.member.jobTitle}</span>
                  ) : null}
                </span>
              </div>
            )
          ) : dragging.sourceCrew ? (
            <div className="h-full px-3 py-3">
              <p className="truncate text-sm font-semibold text-slate-900">{dragging.job.jobName}</p>
              <p className="mt-0.5 truncate text-xs text-slate-500">{dragging.job.customer}</p>
              <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-5 text-slate-500">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{dragging.job.address}</span>
              </p>
            </div>
          ) : (
            <div className="h-full">
              <p className="truncate text-sm font-semibold text-slate-900">{dragging.job.jobName}</p>
              <p className="mt-0.5 truncate text-xs text-slate-500">
                {dragging.job.number} · {dragging.job.customer}
              </p>
            </div>
          )}
        </div>,
        document.body,
      )
        : null}
    </div>
  );
}

function CrewCard({
  crew,
  members,
  jobs,
  dragging,
  locked,
  onDragEmployee,
  onDragJob,
}: {
  crew: Crew;
  members: CrewMember[];
  jobs: Job[];
  dragging: DragState | null;
  locked: boolean;
  onDragEmployee: (event: ReactPointerEvent<HTMLElement>, member: CrewMember) => void;
  onDragJob: (event: ReactPointerEvent<HTMLElement>, job: Job) => void;
}) {
  const Icon = crew.icon;
  const targeted = dragging?.crewId === crew.id;
  const draggingEmployee = dragging?.kind === "employee";

  return (
    <article
      data-crew-id={crew.id}
      className={`overflow-hidden rounded-xl border bg-white ${targeted ? "border-brand-800 ring-2 ring-brand-800" : "border-slate-200"}`}
    >
      <header className="flex items-center justify-between gap-3 bg-brand-800 px-4 py-3 text-white">
        <div className="flex min-w-0 items-center gap-2">
          <Icon className="h-5 w-5 shrink-0" />
          <h2 className="truncate text-base font-semibold">{crew.name}</h2>
        </div>
        <span className="shrink-0 rounded-full bg-white/15 px-2.5 py-1 text-xs font-medium">
          {members.length} Employees
        </span>
      </header>

      <div className="space-y-5 p-4">
        <section>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <Users className="h-4 w-4" aria-hidden="true" />
            Crew
          </h3>
          <ul className="mt-2 space-y-2">
            {members.map((member) => {
              const moving = dragging?.kind === "employee" && dragging.member.id === member.id;
              return (
                <li
                  key={member.id}
                  className={`flex h-9 items-center gap-3 rounded-lg bg-slate-50 px-3 ${
                    locked ? "" : "cursor-grab touch-none select-none active:cursor-grabbing"
                  } ${moving ? "opacity-40" : ""}`}
                  onPointerDown={(event) => onDragEmployee(event, member)}
                >
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-slate-200 text-[10px] font-semibold text-slate-600">
                    {member.initials}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800">{member.name}</span>
                </li>
              );
            })}
            {draggingEmployee ? (
              <li
                className={`rounded-lg border border-dashed px-3 py-2 text-center text-xs ${
                  targeted ? "border-brand-800 bg-brand-50 text-brand-800" : "border-slate-300 text-slate-400"
                }`}
              >
                Drop here
              </li>
            ) : null}
          </ul>
        </section>

        <section>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <Calendar className="h-4 w-4" aria-hidden="true" />
            Today&apos;s Schedule
          </h3>
          <ul className="mt-2 space-y-2">
            {jobs.length === 0 && dragging?.kind !== "job" ? (
              <li className="text-sm text-slate-400">Nothing is scheduled for today.</li>
            ) : null}
            {jobs.map((job) => {
              const moving = dragging?.kind === "job" && dragging.job.id === job.id;
              return (
                <li
                  key={job.id}
                  className={`rounded-lg bg-slate-50 px-3 py-3 ${
                    locked ? "" : "cursor-grab touch-none select-none active:cursor-grabbing"
                  } ${moving ? "opacity-40" : ""}`}
                  onPointerDown={(event) => onDragJob(event, job)}
                >
                  <p className="text-sm font-semibold text-slate-900">{job.jobName}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{job.customer}</p>
                  <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-5 text-slate-500">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{job.address}</span>
                  </p>
                </li>
              );
            })}
            {dragging?.kind === "job" ? (
              <li
                className={`rounded-lg border border-dashed px-3 py-3 text-center text-xs ${
                  targeted ? "border-brand-800 bg-brand-50 text-brand-800" : "border-slate-300 text-slate-400"
                }`}
              >
                Drop here
              </li>
            ) : null}
          </ul>
        </section>
      </div>
    </article>
  );
}

function QueuePopup({
  jobs,
  locked,
  onClose,
  onHold,
}: {
  jobs: Job[];
  locked: boolean;
  onClose: () => void;
  onHold: (event: ReactPointerEvent<HTMLDivElement>, job: Job) => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/40 p-4 pt-[10vh]" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="queue-title"
        className="flex max-h-[70vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
          <div>
            <h2 id="queue-title" className="text-lg font-semibold text-slate-900">
              Queue
            </h2>
            <p className="text-xs text-slate-500">
              {jobs.length} {jobs.length === 1 ? "job" : "jobs"}
              {locked ? ". Unlock the dashboard to drag a job onto a crew." : ". Hold a row to drag it onto a crew."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
            aria-label="Close queue"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {jobs.length === 0 ? (
          <p className="px-4 py-12 text-center text-sm text-slate-500">No jobs in the queue.</p>
        ) : (
          <ul className="overflow-y-auto">
            {jobs.map((job) => (
              <li key={job.id} className="flex items-center gap-3 border-t border-slate-100 px-4 py-3 first:border-t-0">
                <div
                  className={`min-w-0 flex-1 touch-none select-none ${locked ? "" : "cursor-grab active:cursor-grabbing"}`}
                  onPointerDown={(event) => onHold(event, job)}
                >
                  <p className="truncate text-sm font-semibold text-slate-900">{job.jobName}</p>
                  <p className="mt-0.5 truncate text-xs text-slate-500">
                    {job.number} · {job.customer}
                  </p>
                </div>
                <button
                  type="button"
                  data-job-menu
                  aria-label={`Actions for ${job.jobName}`}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
                >
                  <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function EmployeeList({
  employees,
  error,
  empty,
  locked,
  onClose,
  onHold,
}: {
  employees: DashboardEmployee[];
  error: string;
  empty: string;
  locked: boolean;
  onClose: () => void;
  onHold: (event: ReactPointerEvent<HTMLLIElement>, employee: DashboardEmployee) => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/40 p-4 pt-[10vh]" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-employee-title"
        className="flex max-h-[70vh] w-full max-w-md flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
          <div>
            <h2 id="add-employee-title" className="text-lg font-semibold text-slate-900">
              Add Employee
            </h2>
            <p className="text-xs text-slate-500">
              Employees on the time clock.{locked ? " Unlock the dashboard to drag one onto a crew." : " Hold a row to drag it onto a crew."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
            aria-label="Close employee list"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {error ? (
          <p className="px-4 py-6 text-sm text-red-700" role="alert">
            {error}
          </p>
        ) : employees.length === 0 ? (
          <p className="px-4 py-12 text-center text-sm text-slate-500">{empty}</p>
        ) : (
          <ul className="overflow-y-auto">
            {employees.map((employee) => (
              <li
                key={employee.id}
                className={`flex items-center gap-3 border-t border-slate-100 px-4 py-3 first:border-t-0 touch-none select-none ${
                  locked ? "" : "cursor-grab active:cursor-grabbing"
                }`}
                onPointerDown={(event) => onHold(event, employee)}
              >
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-200 text-[11px] font-semibold text-slate-600">
                  {contactInitials(employee.name)}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-slate-900">{employee.name}</span>
                  {employee.jobTitle ? <span className="block truncate text-xs text-slate-500">{employee.jobTitle}</span> : null}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
