"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, Plus } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { TimeClockEmployeeDialog } from "@/components/time-clock/TimeClockEmployeeDialog";
import { contactInitials } from "@/lib/contacts";
import { formatClockTime, type TimeClockEmployee } from "@/lib/time-clock";

type TimeClockFilter = "all" | "in" | "out";

type TimeClockBoardProps = {
  employees: TimeClockEmployee[];
  loadError?: string;
};

const inputClassName =
  "w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none ring-brand-600 focus:ring-2";

function filterLabel(filter: TimeClockFilter, inCount: number, outCount: number) {
  if (filter === "in") return `Clocked In (${inCount})`;
  if (filter === "out") return `Clocked Out (${outCount})`;
  return "All";
}

export function TimeClockBoard({ employees, loadError }: TimeClockBoardProps) {
  const router = useRouter();
  const [filter, setFilter] = useState<TimeClockFilter>("all");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const selected = employees.find((employee) => employee.id === selectedId) ?? null;
  const inCount = employees.filter((employee) => employee.clockedIn).length;
  const outCount = employees.length - inCount;

  const visible = useMemo(() => {
    if (filter === "in") return employees.filter((employee) => employee.clockedIn);
    if (filter === "out") return employees.filter((employee) => !employee.clockedIn);
    return employees;
  }, [filter, employees]);

  useEffect(() => {
    if (!addOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setAddOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [addOpen]);

  async function saveEmployee(formData: FormData) {
    setError("");
    setSuccess("");
    setPending(true);
    try {
      const response = await fetch("/api/time-clock/employees", { method: "POST", body: formData });
      const payload = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !payload.ok) {
        setError(payload.error || "Could not add that employee.");
        return;
      }
      setAddOpen(false);
      setSuccess("Employee added.");
      router.refresh();
    } catch {
      setError("Could not add that employee.");
    } finally {
      setPending(false);
    }
  }

  async function punch(action: "in" | "out") {
    if (!selectedId) return;
    setError("");
    setPending(true);
    try {
      const formData = new FormData();
      formData.set("employeeId", selectedId);
      formData.set("action", action);
      const response = await fetch("/api/time-clock", { method: "POST", body: formData });
      const payload = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !payload.ok) {
        setError(payload.error || "Could not update the time clock.");
        return;
      }
      router.refresh();
    } catch {
      setError("Could not update the time clock.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex min-h-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[28px] font-semibold tracking-tight text-slate-800">Time Clock</h1>
        <button
          type="button"
          onClick={() => {
            setAddOpen(true);
            setError("");
            setSuccess("");
          }}
          className="inline-flex items-center gap-2 rounded-full bg-brand-100 px-4 py-2 text-sm font-semibold text-brand-800 hover:bg-brand-200"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add New Employee
        </button>
      </div>

      {error ? (
        <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      {success ? (
        <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{success}</p>
      ) : null}
      {loadError ? (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800" role="alert">
          {loadError}
        </p>
      ) : null}

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <p className="text-sm text-slate-500">Tap a name to clock in or out</p>
          <div className="flex flex-wrap gap-1" role="tablist" aria-label="Time clock status">
            {(["all", "in", "out"] as const).map((item) => {
              const active = filter === item;
              return (
                <button
                  key={item}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(item)}
                  className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                    active ? "bg-brand-700 text-white" : "text-brand-800 hover:bg-brand-50"
                  }`}
                >
                  {filterLabel(item, inCount, outCount)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {visible.map((employee) => {
            const since = formatClockTime(employee.since);
            const lastOut = formatClockTime(employee.lastOut);

            return (
              <button
                key={employee.id}
                type="button"
                onClick={() => {
                  setSelectedId(employee.id);
                  setError("");
                }}
                className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-3.5 py-3 text-left shadow-sm transition hover:border-brand-200 hover:bg-brand-50/40"
              >
                <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-800">
                  {contactInitials(employee.displayName)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-slate-800">{employee.displayName}</span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-[13px]">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${employee.clockedIn ? "bg-emerald-500" : "bg-slate-400"}`}
                      aria-hidden="true"
                    />
                    <span className={employee.clockedIn ? "font-medium text-emerald-600" : "font-medium text-slate-500"}>
                      {employee.clockedIn ? "Clocked In" : "Clocked Out"}
                    </span>
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-400">
                    {employee.clockedIn
                      ? since
                        ? `Since ${since}`
                        : "Since just now"
                      : lastOut
                        ? `Last Out: ${lastOut}`
                        : "Not clocked in yet"}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" aria-hidden="true" />
              </button>
            );
          })}
        </div>

        {visible.length === 0 ? (
          <p className="mt-6 text-center text-sm text-slate-500">
            {employees.length === 0 ? "No employees yet. Add an employee to start the time clock." : "No employees match this filter."}
          </p>
        ) : null}
      </section>

      {selected ? (
        <TimeClockEmployeeDialog
          employee={selected}
          pending={pending}
          onClose={() => setSelectedId(null)}
          onClock={(action) => void punch(action)}
          onTimesSaved={() => router.refresh()}
          onDeleted={() => {
            setSelectedId(null);
            setSuccess("Employee deleted.");
            router.refresh();
          }}
        />
      ) : null}

      <Modal title="Add New Employee" description="Add a crew member to the time clock. This does not create a login." open={addOpen} onClose={() => setAddOpen(false)}>
        <form action={(formData) => void saveEmployee(formData)} className="space-y-3">
          <div>
            <label htmlFor="employee-firstName" className="mb-1 block text-sm font-medium text-slate-700">
              First Name
            </label>
            <input id="employee-firstName" name="firstName" required className={inputClassName} />
          </div>
          <div>
            <label htmlFor="employee-lastName" className="mb-1 block text-sm font-medium text-slate-700">
              Last Name
            </label>
            <input id="employee-lastName" name="lastName" required className={inputClassName} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="rounded-md border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={pending}
              className="rounded-md bg-brand-600 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-70"
            >
              {pending ? "Saving..." : "Add Employee"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
