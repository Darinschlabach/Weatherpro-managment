export type TimeClockEntry = {
  id: string;
  employeeId: string;
  clockedInAt: string;
  clockedOutAt: string | null;
};

export type TimeClockEmployee = {
  id: string;
  firstName: string;
  lastName: string;
  displayName: string;
  jobTitle: string;
  isSalary: boolean;
  salaryClearedDates: string[];
  clockedIn: boolean;
  since: string | null;
  lastOut: string | null;
  entries: TimeClockEntry[];
};

export type TimeClockEmployeeRow = {
  id: string;
  first_name: string;
  last_name: string;
  display_name: string;
  job_title: string;
  is_salary?: boolean;
  salary_cleared_dates?: string[] | null;
};

export type TimeClockEntryRow = {
  id: string;
  employee_id: string;
  clocked_in_at: string;
  clocked_out_at: string | null;
};

export type WeekDayRow = {
  date: Date;
  dateKey: string;
  label: string;
  isToday: boolean;
  entryId: string | null;
  clockIn: string | null;
  clockOut: string | null;
  totalMs: number | null;
};

const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function mapTimeClockSchemaError(message: string) {
  const lower = message.toLowerCase();
  if (lower.includes("is_salary") || lower.includes("salary_cleared_dates")) {
    return "A time clock salary update is missing. Run supabase/migrations/0006_employee_salary.sql and 0007_time_clock_reset.sql in the Supabase SQL Editor, then refresh.";
  }
  if (lower.includes("employees") || lower.includes("time_clock_entries") || lower.includes("schema cache") || lower.includes("does not exist")) {
    return "The time clock employee tables are missing. Run supabase/migrations/0005_time_clock_employees.sql in the Supabase SQL Editor, then refresh.";
  }
  return message;
}

export function employeeDisplayName(employee: {
  first_name: string;
  last_name: string;
  display_name: string;
}) {
  const combined = [employee.first_name, employee.last_name].filter(Boolean).join(" ").trim();
  return employee.display_name.trim() || combined || "Employee";
}

export function buildTimeClockEmployees(
  employees: TimeClockEmployeeRow[],
  entries: TimeClockEntryRow[],
): TimeClockEmployee[] {
  return employees
    .map((employee) => {
      const employeeEntries = entries
        .filter((entry) => entry.employee_id === employee.id)
        .map((entry) => ({
          id: entry.id,
          employeeId: entry.employee_id,
          clockedInAt: entry.clocked_in_at,
          clockedOutAt: entry.clocked_out_at,
        }))
        .sort((a, b) => new Date(b.clockedInAt).getTime() - new Date(a.clockedInAt).getTime());
      const open = employeeEntries.find((entry) => !entry.clockedOutAt);
      const lastCompleted = employeeEntries.find((entry) => Boolean(entry.clockedOutAt));

      return {
        id: employee.id,
        firstName: employee.first_name,
        lastName: employee.last_name,
        displayName: employeeDisplayName(employee),
        jobTitle: employee.job_title.trim(),
        isSalary: Boolean(employee.is_salary),
        salaryClearedDates: Array.isArray(employee.salary_cleared_dates)
          ? employee.salary_cleared_dates.filter((value): value is string => typeof value === "string")
          : [],
        clockedIn: Boolean(open),
        since: open?.clockedInAt ?? null,
        lastOut: lastCompleted?.clockedOutAt ?? null,
        entries: employeeEntries,
      };
    })
    .sort((a, b) => a.displayName.localeCompare(b.displayName));
}

export function formatClockTime(value: string | Date | null) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

export function formatDuration(ms: number) {
  const safe = Math.max(0, Math.round(ms / 60000));
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  return `${hours}h ${String(minutes).padStart(2, "0")}m`;
}

export function durationMs(start: string | Date, end: string | Date) {
  const startDate = start instanceof Date ? start : new Date(start);
  const endDate = end instanceof Date ? end : new Date(end);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate < startDate) {
    return 0;
  }

  const startMinutes = Date.UTC(
    startDate.getFullYear(),
    startDate.getMonth(),
    startDate.getDate(),
    startDate.getHours(),
    startDate.getMinutes(),
  );
  const endMinutes = Date.UTC(
    endDate.getFullYear(),
    endDate.getMonth(),
    endDate.getDate(),
    endDate.getHours(),
    endDate.getMinutes(),
  );

  return Math.max(0, endMinutes - startMinutes);
}

const MONTH_ABBR = ["Jan.", "Feb.", "Mar.", "Apr.", "May", "June", "July", "Aug.", "Sept.", "Oct.", "Nov.", "Dec."];
const HISTORY_ORIGIN = new Date(2026, 4, 4);

export type HistoryWeek = {
  key: string;
  start: Date;
  label: string;
};

export function startOfWeek(date: Date) {
  const start = new Date(date);
  const day = start.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  start.setDate(start.getDate() + mondayOffset);
  start.setHours(0, 0, 0, 0);
  return start;
}

function dateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function weekStartKey(date: Date) {
  return dateKey(startOfWeek(date));
}

export function formatWeekRange(weekStart: Date) {
  const start = startOfWeek(weekStart);
  const end = new Date(start);
  end.setDate(start.getDate() + 5);
  const startLabel = `${MONTH_ABBR[start.getMonth()]} ${start.getDate()}`;
  const endLabel = `${MONTH_ABBR[end.getMonth()]} ${end.getDate()}`;
  if (start.getFullYear() !== end.getFullYear()) {
    return `${startLabel} ${start.getFullYear()} - ${endLabel} ${end.getFullYear()}`;
  }
  return `${startLabel} - ${endLabel} ${end.getFullYear()}`;
}

export function listHistoryWeeks(now = new Date()): HistoryWeek[] {
  const currentStart = startOfWeek(now);
  const origin = startOfWeek(HISTORY_ORIGIN);
  if (origin.getTime() > currentStart.getTime()) return [];

  const weeks: HistoryWeek[] = [];
  const cursor = new Date(origin);
  while (cursor.getTime() <= currentStart.getTime()) {
    const start = new Date(cursor);
    weeks.push({
      key: dateKey(start),
      start,
      label: formatWeekRange(start),
    });
    cursor.setDate(cursor.getDate() + 7);
  }

  return weeks.reverse();
}

/** Fixed salaried shift: 6:00 AM – 2:00 PM (8 hours), Mon–Fri. */
export const SALARY_CLOCK_IN = "06:00";
export const SALARY_CLOCK_OUT = "14:00";
const SALARY_DAY_MS = 8 * 60 * 60 * 1000;

export function salaryShiftTimes(date: Date) {
  const clockIn = new Date(date);
  clockIn.setHours(6, 0, 0, 0);
  const clockOut = new Date(date);
  clockOut.setHours(14, 0, 0, 0);
  return {
    clockIn: clockIn.toISOString(),
    clockOut: clockOut.toISOString(),
    totalMs: SALARY_DAY_MS,
  };
}

export function buildWeekRows(
  entries: TimeClockEntry[],
  now = new Date(),
  weekDate = now,
  options?: { isSalary?: boolean; clearedDateKeys?: string[] },
): WeekDayRow[] {
  const weekStart = startOfWeek(weekDate);
  const todayKey = dateKey(now);
  const isSalary = Boolean(options?.isSalary);
  const cleared = new Set(options?.clearedDateKeys ?? []);

  return WEEKDAY_LABELS.map((weekday, index) => {
    const date = new Date(weekStart);
    date.setDate(weekStart.getDate() + index);
    const key = dateKey(date);
    const dayStart = new Date(date);
    const dayEnd = new Date(date);
    dayEnd.setHours(23, 59, 59, 999);
    const isWeekday = index < 5;

    const dayEntries = entries
      .filter((entry) => {
        const clockIn = new Date(entry.clockedInAt);
        return clockIn >= dayStart && clockIn <= dayEnd;
      })
      .sort((a, b) => new Date(a.clockedInAt).getTime() - new Date(b.clockedInAt).getTime());
    const primary = dayEntries[0];
    const totalMs = dayEntries.reduce((sum, entry) => {
      const end = entry.clockedOutAt ?? (key === todayKey ? now : null);
      if (!end) return sum;
      return sum + durationMs(entry.clockedInAt, end);
    }, 0);
    const hasAnyTime = dayEntries.length > 0;

    // Salaried weekdays always show the fixed 6am–2pm / 8hr day (40hr week),
    // even if earlier hourly punches existed before a midweek pay-type switch.
    if (isSalary && isWeekday && !cleared.has(key)) {
      const shift = salaryShiftTimes(date);
      return {
        date,
        dateKey: key,
        label: `${weekday}, ${date.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`,
        isToday: key === todayKey,
        entryId: primary?.id ?? null,
        clockIn: shift.clockIn,
        clockOut: shift.clockOut,
        totalMs: shift.totalMs,
      };
    }

    return {
      date,
      dateKey: key,
      label: `${weekday}, ${date.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`,
      isToday: key === todayKey,
      entryId: primary?.id ?? null,
      clockIn: primary?.clockedInAt ?? null,
      clockOut: primary?.clockedOutAt ?? null,
      totalMs: hasAnyTime ? totalMs : null,
    };
  });
}

/** Mon–Fri date keys for the week containing `weekDate`. */
export function weekdayKeysForWeek(weekDate = new Date()) {
  const weekStart = startOfWeek(weekDate);
  return Array.from({ length: 5 }, (_, index) => {
    const date = new Date(weekStart);
    date.setDate(weekStart.getDate() + index);
    return { date, dateKey: dateKey(date) };
  });
}

/** Build fixed salary punch rows for Mon–Fri of the given week. */
export function buildSalaryWeekEntryRows(employeeId: string, weekDate = new Date()) {
  return weekdayKeysForWeek(weekDate).map(({ date }) => {
    const shift = salaryShiftTimes(date);
    return {
      employee_id: employeeId,
      clocked_in_at: shift.clockIn,
      clocked_out_at: shift.clockOut,
    };
  });
}

const REGULAR_WEEK_MS = 40 * 60 * 60 * 1000;

export function weekTotals(rows: WeekDayRow[]) {
  const totalMs = rows.reduce((sum, row) => sum + (row.totalMs ?? 0), 0);
  const regularMs = Math.min(totalMs, REGULAR_WEEK_MS);
  const overtimeMs = Math.max(0, totalMs - REGULAR_WEEK_MS);
  return { totalMs, regularMs, overtimeMs };
}

export function timeInputValue(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function combineDateAndTime(date: Date, time: string) {
  const match = /^(\d{1,2}):(\d{2})/.exec(time.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  const next = new Date(date);
  next.setHours(hours, minutes, 0, 0);
  return next.toISOString();
}
