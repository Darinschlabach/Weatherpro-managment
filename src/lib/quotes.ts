export const quoteStatuses = ["draft", "sent", "approved", "lost"] as const;

export type QuoteStatus = (typeof quoteStatuses)[number];

export type Quote = {
  id: string;
  number: string;
  jobName: string;
  customer: string;
  address: string;
  amount: number;
  status: QuoteStatus;
  updatedHoursAgo: number;
};

export const quoteStatusFilters = ["all", "draft", "sent", "approved"] as const;

export type QuoteStatusFilter = (typeof quoteStatusFilters)[number];

export const quoteDateRanges = [
  { id: "all", label: "All time", maxHours: null },
  { id: "24h", label: "Last 24 hours", maxHours: 24 },
  { id: "7d", label: "Last 7 days", maxHours: 24 * 7 },
  { id: "30d", label: "Last 30 days", maxHours: 24 * 30 },
  { id: "90d", label: "Last 90 days", maxHours: 24 * 90 },
] as const;

export type QuoteDateRangeId = (typeof quoteDateRanges)[number]["id"];

export const sampleQuotes: Quote[] = [
  {
    id: "q-26102",
    number: "Q-26102",
    jobName: "Maple Grove Residence",
    customer: "John Miller",
    address: "418 Maple Grove Ln, Middlebury, IN",
    amount: 14850,
    status: "draft",
    updatedHoursAgo: 2,
  },
  {
    id: "q-26101",
    number: "Q-26101",
    jobName: "Oakwood Apartments",
    customer: "Oakwood Builders",
    address: "90 Oakwood Ave, Goshen, IN",
    amount: 48600,
    status: "sent",
    updatedHoursAgo: 24,
  },
  {
    id: "q-26099",
    number: "Q-26099",
    jobName: "Thompson Residence",
    customer: "Mark Thompson",
    address: "15 Birch St, Shipshewana, IN",
    amount: 7950,
    status: "approved",
    updatedHoursAgo: 48,
  },
  {
    id: "q-26098",
    number: "Q-26098",
    jobName: "Lakeside Remodel",
    customer: "Sarah Peterson",
    address: "220 Lakeview Dr, Syracuse, IN",
    amount: 12400,
    status: "sent",
    updatedHoursAgo: 72,
  },
  {
    id: "q-26097",
    number: "Q-26097",
    jobName: "Pine Creek Development",
    customer: "Pine Creek Homes",
    address: "500 Pine Creek Rd, Elkhart, IN",
    amount: 92300,
    status: "draft",
    updatedHoursAgo: 96,
  },
  {
    id: "q-26096",
    number: "Q-26096",
    jobName: "Hillside Residence",
    customer: "David Wilson",
    address: "88 Hillside Ct, Topeka, IN",
    amount: 6875,
    status: "approved",
    updatedHoursAgo: 120,
  },
  {
    id: "q-26095",
    number: "Q-26095",
    jobName: "Johnson Addition",
    customer: "Brian Johnson",
    address: "14 County Road 16, Millersburg, IN",
    amount: 9420,
    status: "sent",
    updatedHoursAgo: 144,
  },
  {
    id: "q-26094",
    number: "Q-26094",
    jobName: "Cedar Ridge Homes",
    customer: "Cedar Ridge Builders",
    address: "310 Cedar Ridge Dr, Nappanee, IN",
    amount: 38600,
    status: "draft",
    updatedHoursAgo: 168,
  },
  {
    id: "q-26093",
    number: "Q-26093",
    jobName: "Eastview Residence",
    customer: "Emily Carter",
    address: "77 Eastview Blvd, Ligonier, IN",
    amount: 5275,
    status: "lost",
    updatedHoursAgo: 168,
  },
  {
    id: "q-26092",
    number: "Q-26092",
    jobName: "Mill Creek Remodel",
    customer: "Thomas Davis",
    address: "640 Mill Creek Rd, Howe, IN",
    amount: 11025,
    status: "sent",
    updatedHoursAgo: 168,
  },
];

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export function formatQuoteAmount(amount: number) {
  return currency.format(amount);
}

export function formatQuoteUpdated(hoursAgo: number) {
  if (hoursAgo < 1) return "just now";
  if (hoursAgo < 24) return `${Math.round(hoursAgo)}h ago`;
  const days = Math.round(hoursAgo / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.round(days / 7);
  return `${weeks}w ago`;
}

export function quoteStatusLabel(status: QuoteStatus) {
  switch (status) {
    case "draft":
      return "Draft";
    case "sent":
      return "Sent";
    case "approved":
      return "Approved";
    case "lost":
      return "Lost";
  }
}

export function nextQuoteNumber(quotes: Quote[]) {
  const max = quotes.reduce((highest, quote) => {
    const value = Number(quote.number.replace(/^Q-/, ""));
    return Number.isFinite(value) ? Math.max(highest, value) : highest;
  }, 26000);
  return `Q-${max + 1}`;
}
