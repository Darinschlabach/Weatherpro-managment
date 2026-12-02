"use client";

import { useEffect, useMemo, useState, type ComponentType, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { Brush, Building2, Calendar, House, Lock, LockOpen, MapPin, MoreHorizontal, SprayCan, Users, X } from "lucide-react";
import { contactInitials } from "@/lib/contacts";
import { firstNameFromDisplay, greetingForHour } from "@/lib/greeting";
import {
  assignJobToCrew,
  assignmentsFromJobs,
  crewIds,
  jobsInOrder,
  saveCrewMemberPlacement,
  type CrewAssignments,
  type CrewId,
  type MemberPlacements as MemberIdPlacements,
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

const topCrews: Crew[] = [
  { id: "walls-1", name: "Walls Crew 1", icon: Building2 },
  { id: "walls-2", name: "Walls Crew 2", icon: Building2 },
  { id: "attic", name: "Attic Crew", icon: House },
  { id: "prep", name: "Prep Crew", icon: Brush },
];

const bottomCrews: Crew[] = [
  { id: "foam-1", name: "Foam Crew 1", icon: SprayCan },
  { id: "foam-2", name: "Foam Crew 2", icon: SprayCan },
  { id: "foam-3", name: "Foam Crew 3", icon: SprayCan },
];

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
  return Object.fromEntries(crewIds.map((crew) => [crew, []])) as unknown as MemberPlacements;
}

function membersFromIds(roster: DashboardEmployee[], ids: MemberIdPlacements): MemberPlacements {
  const allowed = new Map(roster.map((employee) => [employee.id, employee]));
  const next = emptyMembers();
  for (const crew of crewIds) {
    for (const id of ids[crew] ?? []) {
      const employee = allowed.get(id);
      if (!employee) continue;
      next[crew].push({ id: employee.id, initials: contactInitials(employee.name), name: employee.name });
    }
  }
  return next;
}

export function DashboardBoard({
  name,
  employees,
  employeeError = "",
  initialJobs,
  initialMemberIds,
  loadError = "",
  openQueue = false,
}: {
  name: string;
  employees: DashboardEmployee[];
  employeeError?: string;
  initialJobs: Job[];
  initialMemberIds: MemberIdPlacements;
  loadError?: string;
  openQueue?: boolean;
}) {
  const now = useMemo(() => new Date(), []);
  const greeting = greetingForHour(now.getHours());
  const firstName = firstNameFromDisplay(name);
  const [queueOpen, setQueueOpen] = useState(openQueue);
  const [addOpen, setAddOpen] = useState(false);
  const [jobs, setJobs] = useState<Job[]>(initialJobs);
  const [assignments, setAssignments] = useState<CrewAssignments>(() => assignmentsFromJobs(initialJobs));
  const [members, setMembers] = useState<MemberPlacements>(() => membersFromIds(employees, initialMemberIds));
  const [locked, setLocked] = useState(true);
  const [dragging, setDragging] = useState<DragState | null>(null);
  const queueJobs = useMemo(
    () => jobs.filter((job) => job.boardLocation === "queue").sort((a, b) => a.sortOrder - b.sortOrder),
    [jobs],
  );

  useEffect(() => {
    setJobs(initialJobs);
    setAssignments(assignmentsFromJobs(initialJobs));
  }, [initialJobs]);

  useEffect(() => {
    setMembers(membersFromIds(employees, initialMemberIds));
  }, [employees, initialMemberIds]);

  useEffect(() => {
    if (openQueue) setQueueOpen(true);
  }, [openQueue]);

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
      return next;
    });
    void saveCrewMemberPlacement(member.id, crew).catch(() => undefined);
  }

  function startDrag(event: ReactPointerEvent<HTMLElement>, item: DragItem) {
    // Queue / Add Employee can always assign onto crews. Moving items already on a crew still needs unlock.
    if (event.button !== 0) return;
    if (locked && item.sourceCrew !== null) return;
    if ((event.target as HTMLElement).closest("[data-job-menu]")) return;
    event.preventDefault();

    const target = event.currentTarget;
    const pointerId = event.pointerId;
    const startX = event.clientX;
    const startY = event.clientY;
    const rect = target.getBoundingClientRect();
    const offsetX = startX - rect.left;
    const offsetY = startY - rect.top;
    const width = rect.width;
    const height = rect.height;
    let started = false;
    let moved = false;

    try {
      target.setPointerCapture(pointerId);
    } catch {
      // Some browsers throw if capture is unsupported for this pointer.
    }

    const begin = (x: number, y: number) => {
      if (!started) {
        started = true;
        if (locked) setLocked(false);
      }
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
      try {
        if (target.hasPointerCapture(pointerId)) target.releasePointerCapture(pointerId);
      } catch {
        // Ignore release errors after the node unmounts.
      }
      if (started && moved) {
        const crewId = crewAt(ev.clientX, ev.clientY);
        if (crewId && crewId !== item.sourceCrew) {
          if (item.kind === "job") {
            setJobs((current) => {
              const next = current.map((job) =>
                job.id === item.job.id
                  ? {
                      ...job,
                      boardLocation: "crew" as const,
                      crewId,
                      sortOrder: current.filter((row) => row.boardLocation === "crew" && row.crewId === crewId).length,
                    }
                  : job,
              );
              setAssignments(assignmentsFromJobs(next));
              return next;
            });
            void assignJobToCrew(item.job.id, crewId).then((updated) => {
              setJobs((current) => {
                const next = current.map((job) => (job.id === updated.id ? updated : job));
                setAssignments(assignmentsFromJobs(next));
                return next;
              });
            });
            if (item.sourceCrew === null) setQueueOpen(false);
          } else {
            placeMember(item.member, crewId);
            if (item.sourceCrew === null) setAddOpen(false);
          }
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
      {loadError ? (
        <p className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {loadError}
        </p>
      ) : null}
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
            onClick={() => {
              setLocked(false);
              setAddOpen(true);
            }}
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
            onClick={() => {
              setLocked(false);
              setQueueOpen(true);
            }}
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

      <div className="mt-6 space-y-4">
        <div className="grid items-start gap-4 lg:grid-cols-2 xl:grid-cols-4">
          {topCrews.map((crew) => (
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
        <div className="grid items-start gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {bottomCrews.map((crew) => (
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
      </div>

      {addOpen ? (
        <EmployeeList
          employees={employees.filter((employee) => !crewIds.some((crew) => members[crew].some((member) => member.id === employee.id)))}
          empty={employees.length === 0 ? "No employees on the time clock." : "No employees left to add."}
          error={employeeError}
          locked={false}
          dragging={Boolean(dragging)}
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

      {queueOpen ? (
        <QueuePopup
          jobs={queueJobs}
          locked={false}
          dragging={Boolean(dragging)}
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
  dragging,
  onClose,
  onHold,
}: {
  jobs: Job[];
  locked: boolean;
  dragging: boolean;
  onClose: () => void;
  onHold: (event: ReactPointerEvent<HTMLDivElement>, job: Job) => void;
}) {
  return (
    <div
      className={`fixed inset-0 z-50 flex items-start justify-center bg-slate-900/40 p-4 pt-[10vh] ${
        dragging ? "pointer-events-none opacity-0" : ""
      }`}
      onClick={onClose}
    >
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
  dragging,
  onClose,
  onHold,
}: {
  employees: DashboardEmployee[];
  error: string;
  empty: string;
  locked: boolean;
  dragging: boolean;
  onClose: () => void;
  onHold: (event: ReactPointerEvent<HTMLLIElement>, employee: DashboardEmployee) => void;
}) {
  return (
    <div
      className={`fixed inset-0 z-50 flex items-start justify-center bg-slate-900/40 p-4 pt-[10vh] ${
        dragging ? "pointer-events-none opacity-0" : ""
      }`}
      onClick={onClose}
    >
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
