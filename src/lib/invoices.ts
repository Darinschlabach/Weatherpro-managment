export const invoiceStatuses = ["unpaid", "overdue", "paid"] as const;

export type InvoiceStatus = (typeof invoiceStatuses)[number];

export type Invoice = {
  id: string;
  number: string;
  jobName: string;
  customer: string;
  address: string;
  amount: number;
  balance: number;
  dueOn: string;
  status: InvoiceStatus;
  updatedHoursAgo: number | null;
  updatedOn: string | null;
};

export const invoiceStatusFilters = ["all", "unpaid", "overdue", "paid"] as const;

export type InvoiceStatusFilter = (typeof invoiceStatusFilters)[number];

export type InvoiceListFilter = InvoiceStatusFilter | "outstanding";

export const invoiceDateRanges = [
  { id: "all", label: "All time", maxHours: null },
  { id: "24h", label: "Last 24 hours", maxHours: 24 },
  { id: "7d", label: "Last 7 days", maxHours: 24 * 7 },
  { id: "30d", label: "Last 30 days", maxHours: 24 * 30 },
  { id: "90d", label: "Last 90 days", maxHours: 24 * 90 },
] as const;

export type InvoiceDateRangeId = (typeof invoiceDateRanges)[number]["id"];

const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

export const sampleInvoices: Invoice[] = [
  {
    id: "inv-26028",
    number: "INV-26028",
    jobName: "Cedar Hall",
    customer: "Dana Brooks",
    address: "812 Cedar Hall Dr, Ann Arbor, MI",
    amount: 12480,
    balance: 9800,
    dueOn: "2026-11-18",
    status: "overdue",
    updatedHoursAgo: 24 * 7,
    updatedOn: null,
  },
  {
    id: "inv-26027",
    number: "INV-26027",
    jobName: "Parkview Duplex",
    customer: "Omar Patel",
    address: "55 Parkview Ave, Toledo, OH",
    amount: 8675,
    balance: 8675,
    dueOn: "2026-11-13",
    status: "overdue",
    updatedHoursAgo: 24 * 14,
    updatedOn: null,
  },
  {
    id: "inv-26026",
    number: "INV-26026",
    jobName: "Westfield Office",
    customer: "Northline Builders",
    address: "220 Westfield Blvd, Grand Rapids, MI",
    amount: 15340,
    balance: 15340,
    dueOn: "2026-11-12",
    status: "overdue",
    updatedHoursAgo: 24 * 14,
    updatedOn: null,
  },
  {
    id: "inv-26025",
    number: "INV-26025",
    jobName: "Maple Court",
    customer: "Elena Vasquez",
    address: "14 Maple Court, Kalamazoo, MI",
    amount: 6420,
    balance: 2100,
    dueOn: "2026-11-11",
    status: "unpaid",
    updatedHoursAgo: 24 * 14,
    updatedOn: null,
  },
  {
    id: "inv-26024",
    number: "INV-26024",
    jobName: "Riverbend",
    customer: "Jordan Hale",
    address: "78 Riverbend Ln, Lansing, MI",
    amount: 22150,
    balance: 11000,
    dueOn: "2026-11-04",
    status: "overdue",
    updatedHoursAgo: 24 * 7,
    updatedOn: null,
  },
  {
    id: "inv-26022",
    number: "INV-26022",
    jobName: "Summit Garage",
    customer: "Brightpath Homes",
    address: "401 Summit St, Fort Wayne, IN",
    amount: 4890,
    balance: 0,
    dueOn: "2026-10-30",
    status: "paid",
    updatedHoursAgo: 48,
    updatedOn: null,
  },
  {
    id: "inv-26023",
    number: "INV-26023",
    jobName: "Hilltop Condo",
    customer: "Priya Shah",
    address: "19 Hilltop Ct, Bloomington, IN",
    amount: 7350,
    balance: 7350,
    dueOn: "2026-10-30",
    status: "overdue",
    updatedHoursAgo: 24 * 14,
    updatedOn: null,
  },
  {
    id: "inv-26021",
    number: "INV-26021",
    jobName: "",
    customer: "Alex Nguyen",
    address: "6 Orchard Way, Indianapolis, IN",
    amount: 950,
    balance: 0,
    dueOn: "2026-10-21",
    status: "paid",
    updatedHoursAgo: null,
    updatedOn: "2026-09-21",
  },
  {
    id: "inv-26020",
    number: "INV-26020",
    jobName: "Redwood Barn",
    customer: "Fieldstone Design",
    address: "330 Redwood Rd, Columbus, OH",
    amount: 18640,
    balance: 4200,
    dueOn: "2026-10-14",
    status: "overdue",
    updatedHoursAgo: null,
    updatedOn: "2026-09-14",
  },
  {
    id: "inv-26019",
    number: "INV-26019",
    jobName: "Meadow Lane",
    customer: "Chris Alvarez",
    address: "27 Meadow Ln, Dayton, OH",
    amount: 5125,
    balance: 0,
    dueOn: "2026-10-10",
    status: "paid",
    updatedHoursAgo: 24 * 7,
    updatedOn: null,
  },
];

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export function formatInvoiceAmount(amount: number) {
  return currency.format(amount);
}

export function formatInvoiceDueDate(isoDate: string) {
  const [year, month, day] = isoDate.split("-").map(Number);
  const monthName = monthNames[(month ?? 1) - 1] ?? "";
  return `${monthName} ${day}, ${year}`;
}

export function formatInvoiceUpdated(invoice: Pick<Invoice, "updatedHoursAgo" | "updatedOn">) {
  if (invoice.updatedOn) {
    const [, month, day] = invoice.updatedOn.split("-").map(Number);
    const monthName = monthNames[(month ?? 1) - 1] ?? "";
    return `${monthName} ${day}`;
  }

  const hoursAgo = invoice.updatedHoursAgo ?? 0;
  if (hoursAgo < 1) return "just now";
  if (hoursAgo < 24) return `${Math.round(hoursAgo)}h ago`;
  const days = Math.round(hoursAgo / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.round(days / 7);
  return `${weeks}w ago`;
}

export function invoiceUpdatedHours(invoice: Pick<Invoice, "updatedHoursAgo" | "updatedOn">, now = Date.now()) {
  if (invoice.updatedHoursAgo != null) return invoice.updatedHoursAgo;
  if (!invoice.updatedOn) return 0;
  const [year, month, day] = invoice.updatedOn.split("-").map(Number);
  const updatedAt = Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1);
  return Math.max(0, (now - updatedAt) / (60 * 60 * 1000));
}

export function invoiceStatusLabel(status: InvoiceStatus) {
  switch (status) {
    case "unpaid":
      return "Unpaid";
    case "overdue":
      return "Overdue";
    case "paid":
      return "Paid";
  }
}

export function displayJobName(jobName: string) {
  const trimmed = jobName.trim();
  return trimmed ? trimmed : "—";
}

export function nextInvoiceNumber(invoices: Invoice[]) {
  const max = invoices.reduce((highest, invoice) => {
    const value = Number(invoice.number.replace(/^INV-/, ""));
    return Number.isFinite(value) ? Math.max(highest, value) : highest;
  }, 26000);
  return `INV-${max + 1}`;
}

const hiddenInvoiceKey = "weatherpro-hidden-invoices";

export function hiddenInvoiceIds() {
  if (typeof window === "undefined") return [];
  try {
    const value = JSON.parse(sessionStorage.getItem(hiddenInvoiceKey) ?? "[]");
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function hideInvoice(id: string) {
  const ids = Array.from(new Set([...hiddenInvoiceIds(), id]));
  sessionStorage.setItem(hiddenInvoiceKey, JSON.stringify(ids));
}
