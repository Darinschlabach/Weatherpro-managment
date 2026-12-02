"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronRight, Download, MoreVertical, Plus } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { TimeClockEmployeeDialog } from "@/components/time-clock/TimeClockEmployeeDialog";
import { contactInitials } from "@/lib/contacts";
import {
  formatClockTime,
  listHistoryWeeks,
  weekdayKeysForWeek,
  weekStartKey,
  type TimeClockEmployee,
} from "@/lib/time-clock";
import { downloadTimeCardReportPdf } from "@/lib/timeCardReportPdf";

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
  const menuRef = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState<TimeClockFilter>("all");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportWeekPickerOpen, setReportWeekPickerOpen] = useState(false);
  const [reportWeekKey, setReportWeekKey] = useState(() => weekStartKey(new Date()));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [reportDownloading, setReportDownloading] = useState(false);
  const [employeeList, setEmployeeList] = useState(employees);

  useEffect(() => {
    setEmployeeList(employees);
  }, [employees]);

  const selected = employeeList.find((employee) => employee.id === selectedId) ?? null;
  const inCount = employeeList.filter((employee) => employee.clockedIn).length;
  const outCount = employeeList.length - inCount;
  const historyWeeks = useMemo(() => listHistoryWeeks(), []);
  const selectedReportWeek = historyWeeks.find((week) => week.key === reportWeekKey) ?? historyWeeks[0] ?? null;

  const visible = useMemo(() => {
    if (filter === "in") return employeeList.filter((employee) => employee.clockedIn);
    if (filter === "out") return employeeList.filter((employee) => !employee.clockedIn);
    return employeeList;
  }, [filter, employeeList]);

  useEffect(() => {
    if (!addOpen && !reportOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (reportWeekPickerOpen) {
        setReportWeekPickerOpen(false);
        return;
      }
      setAddOpen(false);
      setReportOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [addOpen, reportOpen, reportWeekPickerOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    function onPointerDown(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    window.addEventListener("mousedown", onPointerDown);
    return () => window.removeEventListener("mousedown", onPointerDown);
  }, [menuOpen]);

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
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-[28px] font-semibold tracking-tight text-slate-800">Time Clock</h1>
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-brand-800 hover:bg-brand-200"
            aria-label="Time clock options"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
          >
            <MoreVertical className="h-5 w-5" aria-hidden="true" />
          </button>
          {menuOpen ? (
            <div
              role="menu"
              className="absolute left-0 top-full z-20 mt-1 min-w-[13.5rem] overflow-hidden rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
            >
              <button
                type="button"
                role="menuitem"
                className="flex w-full items-center gap-2 whitespace-nowrap px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
                onClick={() => {
                  setMenuOpen(false);
                  setError("");
                  setSuccess("");
                  setAddOpen(true);
                }}
              >
                <Plus className="h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
                Add New Employee
              </button>
              <button
                type="button"
                role="menuitem"
                className="flex w-full items-center gap-2 whitespace-nowrap px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
                onClick={() => {
                  setMenuOpen(false);
                  setReportWeekKey(weekStartKey(new Date()));
                  setReportWeekPickerOpen(false);
                  setReportOpen(true);
                }}
              >
                <Download className="h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
                Weekly Report
              </button>
            </div>
          ) : null}
        </div>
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
            {employeeList.length === 0 ? "No employees yet. Add an employee to start the time clock." : "No employees match this filter."}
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
          onPayTypeSaved={(isSalary) => {
            const weekKeys = new Set(weekdayKeysForWeek().map((day) => day.dateKey));
            setEmployeeList((current) =>
              current.map((employee) => {
                if (employee.id !== selectedId) return employee;
                if (!isSalary) {
                  return { ...employee, isSalary: false };
                }
                return {
                  ...employee,
                  isSalary: true,
                  clockedIn: false,
                  since: null,
                  salaryClearedDates: employee.salaryClearedDates.filter((key) => !weekKeys.has(key)),
                };
              }),
            );
            router.refresh();
          }}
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
          <label htmlFor="employee-salary" className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <input
              id="employee-salary"
              name="salary"
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-600"
            />
            Salary
          </label>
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

      <Modal
        title="Weekly Report"
        description="Choose a week, then download the PDF report."
        open={reportOpen}
        onClose={() => {
          setReportWeekPickerOpen(false);
          setReportOpen(false);
        }}
      >
        <div className="space-y-4">
          <div className="relative">
            <p className="mb-1 text-sm font-medium text-slate-700">Week</p>
            <button
              type="button"
              id="weekly-report-week"
              onClick={() => setReportWeekPickerOpen((open) => !open)}
              className={`${inputClassName} flex items-center justify-between gap-2 text-left`}
              aria-haspopup="listbox"
              aria-expanded={reportWeekPickerOpen}
            >
              <span className="truncate">{selectedReportWeek?.label ?? "Select a week"}</span>
              <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            </button>
            {reportWeekPickerOpen ? (
              <div
                className="absolute left-0 right-0 top-full z-20 mt-1 overflow-y-auto overscroll-contain rounded-md border border-slate-200 bg-white shadow-lg"
                style={{ maxHeight: "12rem" }}
                role="listbox"
                aria-labelledby="weekly-report-week"
              >
                {historyWeeks.length === 0 ? (
                  <p className="px-3 py-6 text-center text-sm text-slate-500">No weeks available</p>
                ) : (
                  historyWeeks.map((week) => {
                    const selected = week.key === selectedReportWeek?.key;
                    return (
                      <button
                        key={week.key}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => {
                          setReportWeekKey(week.key);
                          setReportWeekPickerOpen(false);
                        }}
                        className={`block w-full px-3 py-2.5 text-left text-sm font-medium ${
                          selected ? "bg-brand-50 text-brand-800" : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {week.label}
                      </button>
                    );
                  })
                )}
              </div>
            ) : null}
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setReportWeekPickerOpen(false);
                setReportOpen(false);
              }}
              className="rounded-md border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!selectedReportWeek || reportDownloading}
              onClick={() => {
                if (!selectedReportWeek) return;
                setReportDownloading(true);
                void downloadTimeCardReportPdf(employeeList, selectedReportWeek.start)
                  .catch(() => {
                    setError("Could not download the weekly report.");
                  })
                  .finally(() => setReportDownloading(false));
              }}
              className="inline-flex items-center gap-2 rounded-md bg-brand-600 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-70"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {reportDownloading ? "Preparing..." : "Download PDF"}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
