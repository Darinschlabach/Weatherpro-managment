"use client";

import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type MouseEvent as ReactMouseEvent, type ReactNode, type RefObject } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Columns3,
  FileText,
  Plus,
  Search,
  Send,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import {
  createQuoteRecord,
  formatQuoteAmount,
  formatQuoteUpdated,
  nextQuoteNumber,
  quoteDateRanges,
  quoteStatusLabel,
  type Quote,
  type QuoteDateRangeId,
  type QuoteStatus,
  type QuoteStatusFilter,
} from "@/lib/quotes";

const creatableStatuses: Array<Exclude<QuoteStatus, "lost">> = ["draft", "sent", "approved"];

const statusClassName: Record<QuoteStatus, string> = {
  draft: "bg-slate-100 text-slate-600",
  sent: "bg-sky-50 text-sky-700",
  approved: "bg-emerald-50 text-emerald-700",
  lost: "bg-rose-50 text-rose-600",
};

type VisibleColumns = {
  jobName: boolean;
  customer: boolean;
  amount: boolean;
  status: boolean;
  updated: boolean;
};

const defaultColumns: VisibleColumns = {
  jobName: true,
  customer: true,
  amount: true,
  status: true,
  updated: true,
};

const columnOptions: Array<{ key: keyof VisibleColumns; label: string }> = [
  { key: "jobName", label: "Job name" },
  { key: "customer", label: "Customer" },
  { key: "amount", label: "Amount" },
  { key: "status", label: "Status" },
  { key: "updated", label: "Updated" },
];

const inputClassName =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none ring-brand-600 focus:ring-2";

export function QuotesBoard({
  initialQuotes,
  loadError,
}: {
  initialQuotes: Quote[];
  loadError?: string;
}) {
  const router = useRouter();
  const [quotes, setQuotes] = useState<Quote[]>(initialQuotes);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<QuoteStatusFilter>("all");
  const [dateRange, setDateRange] = useState<QuoteDateRangeId>("all");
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
    setQuotes(initialQuotes);
  }, [initialQuotes]);

  const counts = useMemo(() => {
    const draft = quotes.filter((quote) => quote.status === "draft");
    const sent = quotes.filter((quote) => quote.status === "sent");
    const approved = quotes.filter((quote) => quote.status === "approved");
    return {
      total: quotes.length,
      draft: draft.length,
      sent: sent.length,
      sentAmount: sumAmounts(sent),
      approved: approved.length,
      approvedAmount: sumAmounts(approved),
      pipeline: sumAmounts(sent) + sumAmounts(approved),
    };
  }, [quotes]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const range = quoteDateRanges.find((item) => item.id === dateRange);
    return quotes.filter((quote) => {
      if (statusFilter !== "all" && quote.status !== statusFilter) return false;
      if (range?.maxHours != null && quote.updatedHoursAgo > range.maxHours) return false;
      if (!needle) return true;
      const haystack = [quote.number, quote.jobName, quote.customer, quote.address].join(" ").toLowerCase();
      return haystack.includes(needle);
    });
  }, [dateRange, query, quotes, statusFilter]);

  const filters: Array<{ id: QuoteStatusFilter; label: string }> = [
    { id: "all", label: "All Quotes" },
    { id: "draft", label: `Draft (${counts.draft})` },
    { id: "sent", label: `Sent (${counts.sent})` },
    { id: "approved", label: `Approved (${counts.approved})` },
  ];

  const selectedRange = quoteDateRanges.find((item) => item.id === dateRange) ?? quoteDateRanges[0];

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-slate-900">Quotes</h1>
          <p className="mt-1 text-sm text-slate-500">Create and manage insulation quotes for your customers.</p>
        </div>
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-brand-800 px-4 text-sm font-semibold text-white hover:bg-brand-900"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          New Quote
        </button>
      </div>

      {error ? (
        <p className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}

      <section className="mt-5 grid overflow-hidden rounded-xl bg-[#eef3fb] sm:grid-cols-2 xl:grid-cols-4" aria-label="Quote summary">
        <SummaryStat icon={<FileText className="h-[18px] w-[18px]" aria-hidden="true" />} value={String(counts.total)} label="Total Quotes" />
        <SummaryStat
          icon={<Send className="h-[18px] w-[18px]" aria-hidden="true" />}
          value={String(counts.sent)}
          label="Sent Quotes"
          amount={formatQuoteAmount(counts.sentAmount)}
        />
        <SummaryStat
          icon={<CheckCircle2 className="h-[18px] w-[18px]" aria-hidden="true" />}
          value={String(counts.approved)}
          label="Approved Quotes"
          amount={formatQuoteAmount(counts.approvedAmount)}
        />
        <SummaryStat icon={null} value={formatQuoteAmount(counts.pipeline)} label="Pipeline Value" />
      </section>

      <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Quote status">
        {filters.map((filter) => {
          const active = statusFilter === filter.id;
          return (
            <button
              key={filter.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setStatusFilter(filter.id)}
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
        <label htmlFor="quote-search" className="sr-only">
          Search quotes
        </label>
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            id="quote-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search quotes by customer, quote #, job name, or address..."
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
                {quoteDateRanges.map((range) => (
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
        <table className="w-full min-w-[760px] border-separate border-spacing-0 text-left">
          <thead>
            <tr className="text-[11px] font-semibold tracking-[0.08em] text-slate-400 uppercase">
              <th scope="col" className="px-3 pb-3 font-semibold">
                Quote #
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
            {filtered.map((quote) => (
              <tr
                key={quote.id}
                className="cursor-pointer border-t border-slate-100 hover:bg-slate-50"
                onClick={() => router.push(`/quotes/${quote.id}`)}
              >
                <td className="border-t border-slate-100 px-3 py-3.5">
                  <Link
                    href={`/quotes/${quote.id}`}
                    className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 hover:underline"
                    onClick={(event: ReactMouseEvent<HTMLAnchorElement>) => event.stopPropagation()}
                  >
                    <FileText className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    {quote.number}
                  </Link>
                </td>
                {columns.jobName ? <td className="border-t border-slate-100 px-3 py-3.5 text-sm text-slate-700">{quote.jobName}</td> : null}
                {columns.customer ? <td className="border-t border-slate-100 px-3 py-3.5 text-sm text-slate-600">{quote.customer}</td> : null}
                {columns.amount ? (
                  <td className="border-t border-slate-100 px-3 py-3.5 text-sm text-slate-700 tabular-nums">{formatQuoteAmount(quote.amount)}</td>
                ) : null}
                {columns.status ? (
                  <td className="border-t border-slate-100 px-3 py-3.5">
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${statusClassName[quote.status]}`}>
                      {quoteStatusLabel(quote.status)}
                    </span>
                  </td>
                ) : null}
                {columns.updated ? (
                  <td className="border-t border-slate-100 px-3 py-3.5 text-sm text-slate-500">{formatQuoteUpdated(quote.updatedHoursAgo)}</td>
                ) : null}
                <td className="border-t border-slate-100 px-2 py-3.5 text-right">
                  <ChevronRight className="ml-auto h-4 w-4 text-slate-300" aria-hidden="true" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 ? (
          <p className="border-t border-slate-100 px-3 py-10 text-center text-sm text-slate-500">No quotes match this view.</p>
        ) : null}
      </div>

      <NewQuoteDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreate={async (draft) => {
          const quote = await createQuoteRecord({
            number: draft.number,
            jobName: draft.jobName,
            customer: draft.customer,
            address: draft.address,
            amount: draft.amount,
            status: draft.status,
          });
          setQuotes((current) => [quote, ...current]);
          setCreating(false);
          setStatusFilter("all");
          setQuery("");
          setError("");
          router.push(`/quotes/${quote.id}`);
        }}
        nextNumber={nextQuoteNumber(quotes)}
      />
    </div>
  );
}

function SummaryStat({
  icon,
  value,
  label,
  amount,
}: {
  icon: ReactNode;
  value: string;
  label: string;
  amount?: string;
}) {
  return (
    <div className="flex items-center gap-3 border-t border-white px-5 py-4 first:border-t-0 sm:[&:nth-child(2)]:border-t-0 sm:[&:nth-child(odd)]:border-l-0 xl:border-t-0 xl:border-l xl:first:border-l-0">
      {icon ? <span className="text-slate-400">{icon}</span> : null}
      <span className="min-w-0">
        <span className="block text-[22px] font-semibold leading-none tracking-tight text-slate-900 tabular-nums">{value}</span>
        <span className="mt-1.5 block text-[13px] text-slate-500">
          {label}
          {amount ? <span className="ml-1.5 font-semibold text-slate-700 tabular-nums">{amount}</span> : null}
        </span>
      </span>
    </div>
  );
}

function NewQuoteDialog({
  open,
  nextNumber,
  onClose,
  onCreate,
}: {
  open: boolean;
  nextNumber: string;
  onClose: () => void;
  onCreate: (quote: Quote) => Promise<void>;
}) {
  const formId = useId();
  const [jobName, setJobName] = useState("");
  const [customer, setCustomer] = useState("");
  const [address, setAddress] = useState("");
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState<Exclude<QuoteStatus, "lost">>("draft");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setJobName("");
    setCustomer("");
    setAddress("");
    setAmount("");
    setStatus("draft");
    setError("");
    setSaving(false);
  }, [open]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsedAmount = Number(amount.replace(/[$,\s]/g, ""));
    if (!jobName.trim() || !customer.trim()) {
      setError("Job name and customer are required.");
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
        status,
        updatedHoursAgo: 0,
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Failed to create quote.");
      setSaving(false);
    }
  }

  return (
    <Modal title="New Quote" description={`This quote will be saved as ${nextNumber}.`} open={open} onClose={onClose}>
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
          Status
          <select value={status} onChange={(event) => setStatus(event.target.value as Exclude<QuoteStatus, "lost">)} className={`${inputClassName} mt-1`}>
            {creatableStatuses.map((item) => (
              <option key={item} value={item}>
                {quoteStatusLabel(item)}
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
            {saving ? "Creating..." : "Create quote"}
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

function sumAmounts(quotes: Quote[]) {
  return quotes.reduce((total, quote) => total + quote.amount, 0);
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
