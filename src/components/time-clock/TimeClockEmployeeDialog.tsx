"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, CalendarDays, ChevronDown, Clock, MoreVertical, Pencil, X } from "lucide-react";
import { contactInitials } from "@/lib/contacts";
import {
  buildWeekRows,
  combineDateAndTime,
  formatClockTime,
  formatDuration,
  listHistoryWeeks,
  timeInputValue,
  weekStartKey,
  weekTotals,
  type TimeClockEmployee,
  type WeekDayRow,
} from "@/lib/time-clock";

type TimeClockEmployeeDialogProps = {
  employee: TimeClockEmployee;
  pending: boolean;
  onClose: () => void;
  onClock: (action: "in" | "out") => void;
  onTimesSaved: () => void;
  onPayTypeSaved: (isSalary: boolean) => void;
  onDeleted: () => void;
};

const inputClassName =
  "w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none ring-brand-600 focus:ring-2";

export function TimeClockEmployeeDialog({
  employee,
  pending,
  onClose,
  onClock,
  onTimesSaved,
  onPayTypeSaved,
  onDeleted,
}: TimeClockEmployeeDialogProps) {
  const weekOptions = { isSalary: employee.isSalary, clearedDateKeys: employee.salaryClearedDates };
  const weekRows = buildWeekRows(employee.entries, new Date(), new Date(), weekOptions);
  const historyWeeks = listHistoryWeeks();
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [weekPickerOpen, setWeekPickerOpen] = useState(false);
  const [historyWeekKey, setHistoryWeekKey] = useState(() => weekStartKey(new Date()));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [payTypeOpen, setPayTypeOpen] = useState(false);
  const [payTypeSalary, setPayTypeSalary] = useState(employee.isSalary);
  const [editing, setEditing] = useState<WeekDayRow | null>(null);
  const [clockInTime, setClockInTime] = useState("");
  const [clockOutTime, setClockOutTime] = useState("");
  const [editError, setEditError] = useState("");
  const [saving, setSaving] = useState(false);
  const [savingPayType, setSavingPayType] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const selectedHistoryWeek = historyWeeks.find((week) => week.key === historyWeekKey) ?? historyWeeks[0] ?? null;
  const historyRows = selectedHistoryWeek
    ? buildWeekRows(employee.entries, new Date(), selectedHistoryWeek.start, weekOptions)
    : [];
  const visibleRows = historyOpen ? historyRows : weekRows;
  const visibleSummary = weekTotals(visibleRows);
  const todayRow = weekRows.find((row) => row.isToday);
  const dayAlreadyComplete = Boolean(todayRow?.clockIn && todayRow?.clockOut);
  const clockButtonsDisabled = employee.isSalary || dayAlreadyComplete;

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (editing) {
        event.stopPropagation();
        setEditing(null);
        return;
      }
      if (payTypeOpen) {
        event.stopPropagation();
        setPayTypeOpen(false);
        return;
      }
      if (confirmDelete) {
        event.stopPropagation();
        setConfirmDelete(false);
        return;
      }
      if (weekPickerOpen) {
        event.stopPropagation();
        setWeekPickerOpen(false);
        return;
      }
      if (historyOpen) {
        event.stopPropagation();
        setHistoryOpen(false);
        return;
      }
      if (menuOpen) {
        event.stopPropagation();
        setMenuOpen(false);
        return;
      }
      onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmDelete, editing, historyOpen, menuOpen, onClose, payTypeOpen, weekPickerOpen]);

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

  function openEditor(row: WeekDayRow) {
    setEditing(row);
    setClockInTime(timeInputValue(row.clockIn));
    setClockOutTime(timeInputValue(row.clockOut));
    setEditError("");
  }

  async function saveTimes() {
    if (!editing) return;
    const clockedInAt = combineDateAndTime(editing.date, clockInTime);
    if (!clockedInAt) {
      setEditError("Enter a clock in time.");
      return;
    }
    const clockedOutAt = clockOutTime ? combineDateAndTime(editing.date, clockOutTime) : "";
    if (clockOutTime && !clockedOutAt) {
      setEditError("Enter a valid clock out time.");
      return;
    }

    setSaving(true);
    setEditError("");
    try {
      const formData = new FormData();
      formData.set("employeeId", employee.id);
      if (editing.entryId) formData.set("entryId", editing.entryId);
      formData.set("dateKey", editing.dateKey);
      formData.set("clockedInAt", clockedInAt);
      formData.set("clockedOutAt", clockedOutAt || "");
      const response = await fetch("/api/time-clock/entries", { method: "POST", body: formData });
      const payload = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !payload.ok) {
        setEditError(payload.error || "Could not save those times.");
        return;
      }
      setEditing(null);
      onTimesSaved();
    } catch {
      setEditError("Could not save those times.");
    } finally {
      setSaving(false);
    }
  }

  async function resetTimes() {
    if (!editing) return;
    setResetting(true);
    setEditError("");
    try {
      const formData = new FormData();
      formData.set("employeeId", employee.id);
      formData.set("dateKey", editing.dateKey);
      if (editing.entryId) formData.set("entryId", editing.entryId);
      const response = await fetch("/api/time-clock/entries", { method: "DELETE", body: formData });
      const payload = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !payload.ok) {
        setEditError(payload.error || "Could not reset those times.");
        return;
      }
      setClockInTime("");
      setClockOutTime("");
      setEditing(null);
      onTimesSaved();
    } catch {
      setEditError("Could not reset those times.");
    } finally {
      setResetting(false);
    }
  }

  async function deleteEmployee() {
    setDeleting(true);
    setEditError("");
    try {
      const formData = new FormData();
      formData.set("employeeId", employee.id);
      const response = await fetch("/api/time-clock/employees", { method: "DELETE", body: formData });
      const payload = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !payload.ok) {
        setEditError(payload.error || "Could not delete that employee.");
        setConfirmDelete(false);
        return;
      }
      onDeleted();
    } catch {
      setEditError("Could not delete that employee.");
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  }

  async function savePayType() {
    setSavingPayType(true);
    setEditError("");
    try {
      const formData = new FormData();
      formData.set("employeeId", employee.id);
      formData.set("isSalary", payTypeSalary ? "true" : "false");
      const response = await fetch("/api/time-clock/employees", { method: "PATCH", body: formData });
      const payload = (await response.json()) as { ok?: boolean; error?: string; isSalary?: boolean };
      if (!response.ok || !payload.ok) {
        setEditError(payload.error || "Could not save pay type.");
        setPayTypeOpen(false);
        return;
      }
      setPayTypeOpen(false);
      onPayTypeSaved(typeof payload.isSalary === "boolean" ? payload.isSalary : payTypeSalary);
    } catch {
      setEditError("Could not save pay type.");
      setPayTypeOpen(false);
    } finally {
      setSavingPayType(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="time-clock-employee-title"
        className="max-h-[calc(100dvh-2rem)] w-full max-w-2xl overflow-visible rounded-2xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand-50 text-base font-semibold text-brand-800">
              {contactInitials(employee.displayName)}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <h2 id="time-clock-employee-title" className="truncate text-xl font-semibold text-slate-800">
                  {employee.displayName}
                </h2>
                <div className="relative shrink-0" ref={menuRef}>
                  <button
                    type="button"
                    onClick={() => setMenuOpen((open) => !open)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-50 hover:text-slate-700"
                    aria-label="Employee options"
                    aria-expanded={menuOpen}
                    aria-haspopup="menu"
                  >
                    <MoreVertical className="h-5 w-5" />
                  </button>
                  {menuOpen ? (
                    <div
                      role="menu"
                      className="absolute left-0 top-full z-20 mt-1 w-44 overflow-hidden rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        className="block w-full px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
                        onClick={() => {
                          setMenuOpen(false);
                          setHistoryWeekKey(weekStartKey(new Date()));
                          setWeekPickerOpen(false);
                          setHistoryOpen(true);
                        }}
                      >
                        History
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className="block w-full px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
                        onClick={() => {
                          setMenuOpen(false);
                          setPayTypeSalary(employee.isSalary);
                          setPayTypeOpen(true);
                        }}
                      >
                        Pay Type
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className="block w-full px-3 py-2 text-left text-sm font-medium text-red-600 hover:bg-red-50"
                        onClick={() => {
                          setMenuOpen(false);
                          setConfirmDelete(true);
                        }}
                      >
                        Delete employee
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
              {employee.jobTitle ? <p className="mt-0.5 text-sm italic text-slate-500">{employee.jobTitle}</p> : null}
              <p className={`mt-2 flex items-center gap-1.5 text-sm font-semibold sm:hidden ${employee.clockedIn ? "text-emerald-700" : "text-slate-500"}`}>
                <span className={`h-2 w-2 rounded-full ${employee.clockedIn ? "bg-emerald-500" : "bg-slate-400"}`} aria-hidden="true" />
                {employee.clockedIn ? "Currently Clocked In" : "Currently Clocked Out"}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <div
              className={`hidden rounded-full px-3 py-1.5 text-right sm:block ${
                employee.clockedIn ? "bg-emerald-50" : "bg-slate-100"
              }`}
            >
              <p className={`flex items-center justify-end gap-1.5 text-sm font-semibold ${employee.clockedIn ? "text-emerald-700" : "text-slate-500"}`}>
                <span className={`h-2 w-2 rounded-full ${employee.clockedIn ? "bg-emerald-500" : "bg-slate-400"}`} aria-hidden="true" />
                {employee.clockedIn ? "Currently Clocked In" : "Currently Clocked Out"}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-400 hover:bg-slate-50 hover:text-slate-600"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {editError && !editing ? (
          <p className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
            {editError}
          </p>
        ) : null}

        {historyOpen ? null : (
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              disabled={pending || employee.clockedIn || clockButtonsDisabled}
              onClick={() => onClock("in")}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-4 text-base font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 disabled:hover:bg-slate-100"
            >
              <Clock className="h-5 w-5" aria-hidden="true" />
              Clock In
            </button>
            <button
              type="button"
              disabled={pending || !employee.clockedIn || clockButtonsDisabled}
              onClick={() => onClock("out")}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-4 text-base font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 disabled:hover:bg-slate-100"
            >
              <Clock className="h-5 w-5" aria-hidden="true" />
              Clock Out
            </button>
          </div>
        )}

        <div className="mt-6">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <CalendarDays className="h-4 w-4 text-brand-700" aria-hidden="true" />
              {historyOpen ? "Time Card History" : "This Week's Hours"}
            </h3>
            {historyOpen ? (
              <button
                type="button"
                onClick={() => setWeekPickerOpen(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-left hover:bg-slate-50"
                aria-haspopup="dialog"
                aria-expanded={weekPickerOpen}
              >
                <span>
                  <span className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">Week</span>
                  <span className="block whitespace-nowrap text-sm font-semibold text-slate-700">
                    {selectedHistoryWeek?.label ?? "Select a week"}
                  </span>
                </span>
                <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div className="max-h-[min(24rem,50dvh)] overflow-y-auto rounded-xl border border-slate-200">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-[0.06em] text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Clock In</th>
                  <th className="px-3 py-2.5">Clock Out</th>
                  <th className="px-3 py-2.5 text-right">Total</th>
                  <th className="w-12 px-2 py-2.5">
                    <span className="sr-only">Edit</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.length === 0 ? (
                  <tr>
                    <td className="px-3 py-8 text-center text-sm text-slate-500" colSpan={5}>
                      {historyOpen ? "No hours for this week." : "No hours this week."}
                    </td>
                  </tr>
                ) : (
                  visibleRows.map((row) => (
                    <tr key={row.dateKey} className={row.isToday ? "bg-brand-50" : "bg-white"}>
                      <td className={`px-3 py-2.5 font-medium ${row.isToday ? "text-brand-800" : "text-slate-700"}`}>
                        {row.label}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">{formatClockTime(row.clockIn) ?? "—"}</td>
                      <td className="px-3 py-2.5 text-slate-600">{formatClockTime(row.clockOut) ?? "—"}</td>
                      <td className="px-3 py-2.5 text-right text-slate-600">
                        {row.totalMs != null ? formatDuration(row.totalMs) : "—"}
                      </td>
                      <td className="px-2 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => openEditor(row)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-white hover:text-brand-700"
                          aria-label={`Edit hours for ${row.label}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <div className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 sm:w-auto sm:min-w-[10rem]">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">Total</p>
            <p className="mt-1 text-lg font-semibold text-slate-800">{formatDuration(visibleSummary.totalMs)}</p>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          {historyOpen ? (
            <button
              type="button"
              onClick={() => {
                setWeekPickerOpen(false);
                setHistoryOpen(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Close
          </button>
        </div>
      </div>

      {editing ? (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/40 p-4"
          onClick={(event) => {
            event.stopPropagation();
            setEditing(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-hours-title"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h3 id="edit-hours-title" className="text-lg font-semibold text-slate-800">
              Edit hours
            </h3>
            <p className="mt-1 text-sm text-slate-500">{editing.label}</p>
            {editError ? (
              <p className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
                {editError}
              </p>
            ) : null}
            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="edit-clock-in" className="mb-1 block text-sm font-medium text-slate-700">
                  Clock In
                </label>
                <input
                  id="edit-clock-in"
                  type="time"
                  value={clockInTime}
                  onChange={(event) => setClockInTime(event.target.value)}
                  className={inputClassName}
                  required
                />
              </div>
              <div>
                <label htmlFor="edit-clock-out" className="mb-1 block text-sm font-medium text-slate-700">
                  Clock Out
                </label>
                <input
                  id="edit-clock-out"
                  type="time"
                  value={clockOutTime}
                  onChange={(event) => setClockOutTime(event.target.value)}
                  className={inputClassName}
                />
              </div>
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={saving || resetting}
                onClick={() => void resetTimes()}
                className="rounded-md border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-70"
              >
                {resetting ? "Resetting..." : "Reset"}
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-md border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving || resetting}
                  onClick={() => void saveTimes()}
                  className="rounded-md bg-brand-600 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-70"
                >
                  {saving ? "Saving..." : "Save times"}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {weekPickerOpen ? (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/40 p-4"
          onClick={(event) => {
            event.stopPropagation();
            setWeekPickerOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="select-week-title"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h3 id="select-week-title" className="text-lg font-semibold text-slate-800">
                Select a week
              </h3>
              <button
                type="button"
                onClick={() => setWeekPickerOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-50 hover:text-slate-600"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-sm text-slate-500">Choose a week from May 2026 through this week.</p>
            <div className="mt-4 max-h-80 overflow-y-auto rounded-xl border border-slate-200">
              {historyWeeks.length === 0 ? (
                <p className="px-3 py-8 text-center text-sm text-slate-500">No weeks available yet.</p>
              ) : (
                <ul>
                  {historyWeeks.map((week) => {
                    const selected = week.key === selectedHistoryWeek?.key;
                    return (
                      <li key={week.key} className="border-b border-slate-100 last:border-b-0">
                        <button
                          type="button"
                          onClick={() => {
                            setHistoryWeekKey(week.key);
                            setWeekPickerOpen(false);
                          }}
                          className={`block w-full px-3 py-2.5 text-left text-sm font-medium ${
                            selected ? "bg-brand-50 text-brand-800" : "text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {week.label}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {confirmDelete ? (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/40 p-4"
          onClick={(event) => {
            event.stopPropagation();
            setConfirmDelete(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-employee-title"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h3 id="delete-employee-title" className="text-lg font-semibold text-slate-800">
              Delete employee
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to delete this employee? This action cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-md border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                No
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void deleteEmployee()}
                className="rounded-md bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-70"
              >
                {deleting ? "Deleting..." : "Yes"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {payTypeOpen ? (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/40 p-4"
          onClick={(event) => {
            event.stopPropagation();
            setPayTypeOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pay-type-title"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h3 id="pay-type-title" className="text-lg font-semibold text-slate-800">
              Pay Type
            </h3>
            <p className="mt-1 text-sm text-slate-500">Choose how this employee is paid.</p>
            <div className="mt-4 space-y-3">
              <label htmlFor="pay-type-salary" className="flex items-center gap-2 text-sm font-medium text-slate-700">
                <input
                  id="pay-type-salary"
                  type="checkbox"
                  checked={payTypeSalary}
                  onChange={() => setPayTypeSalary(true)}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-600"
                />
                Salary
              </label>
              <label htmlFor="pay-type-hourly" className="flex items-center gap-2 text-sm font-medium text-slate-700">
                <input
                  id="pay-type-hourly"
                  type="checkbox"
                  checked={!payTypeSalary}
                  onChange={() => setPayTypeSalary(false)}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-600"
                />
                Hourly
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPayTypeOpen(false)}
                className="rounded-md border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingPayType}
                onClick={() => void savePayType()}
                className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-70"
              >
                {savingPayType ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
