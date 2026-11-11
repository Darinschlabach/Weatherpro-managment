"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft, Download, Mail, MapPin, MoreHorizontal, Pencil, Phone } from "lucide-react";
import { downloadBlankPdf } from "@/lib/blankPdf";
import { quoteStatusLabel, sampleQuotes, type QuoteStatus } from "@/lib/quotes";

const tabs = ["Overview", "Rooms", "Services", "Files"] as const;
type QuoteTab = (typeof tabs)[number];

const TAX_RATE = 0.07;

const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

const lineMoney = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const summaryMoney = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const statusClassName: Record<QuoteStatus, string> = {
  draft: "bg-slate-100 text-slate-600",
  sent: "bg-sky-50 text-sky-700",
  approved: "bg-emerald-50 text-emerald-700",
  lost: "bg-rose-50 text-rose-600",
};

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

function formatCalendar(date: Date) {
  return `${monthNames[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function displayMoney(value: number) {
  if (Number.isInteger(value)) return summaryMoney.format(value);
  return lineMoney.format(value);
}

export function QuoteDetail({ quoteId }: { quoteId: string }) {
  const quote = useMemo(() => sampleQuotes.find((item) => item.id === quoteId) ?? null, [quoteId]);
  const number = quote?.number ?? quoteId.replace(/^q-/i, "Q-").toUpperCase();
  const customer = quote?.customer ?? "Quote";
  const jobName = quote?.jobName?.trim() || "—";
  const defaultTitle = quote ? `${quote.customer} — ${quote.jobName}` : "Quote";
  const status = quote?.status ?? "draft";

  const [tab, setTab] = useState<QuoteTab>("Overview");
  const [title, setTitle] = useState(defaultTitle);
  const [editingTitle, setEditingTitle] = useState(false);
  const [leadWeeks, setLeadWeeks] = useState(7);
  const [includeTax, setIncludeTax] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setTitle(defaultTitle);
    setEditingTitle(false);
    setIncludeTax(false);
    setLeadWeeks(7);
    setTab("Overview");
    setMenuOpen(false);
  }, [defaultTitle]);

  useEffect(() => {
    if (!menuOpen) return;
    function close(event: MouseEvent) {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    }
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuOpen]);

  const baseAmount = quote?.amount ?? 0;
  const tax = includeTax ? roundMoney(baseAmount * TAX_RATE) : 0;
  const total = roundMoney(baseAmount + tax);
  const updatedAt = new Date(Date.now() - (quote?.updatedHoursAgo ?? 0) * 60 * 60 * 1000);
  const followUp = addDays(updatedAt, 21);
  const expires = addDays(updatedAt, 30);
  const sentOn = status === "draft" ? null : updatedAt;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <Link href="/quotes" className="inline-flex shrink-0 items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        Back to Quotes
      </Link>

      <div className="mt-2 flex shrink-0 items-start justify-between gap-3">
        <div className="min-w-0">
          {editingTitle ? (
            <input
              autoFocus
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              onBlur={() => setEditingTitle(false)}
              onKeyDown={(event) => {
                if (event.key === "Enter") setEditingTitle(false);
              }}
              className="w-full max-w-3xl rounded-md border border-slate-300 px-2 py-1 text-2xl font-semibold tracking-tight text-slate-950 outline-none ring-brand-600 focus:ring-2"
              aria-label="Quote title"
            />
          ) : (
            <div className="flex items-center gap-2">
              <h1 className="truncate text-2xl font-semibold tracking-tight text-slate-950">{title}</h1>
              <button
                type="button"
                onClick={() => setEditingTitle(true)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Edit quote title"
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
          <p className="mt-1 flex items-center gap-2 text-sm text-slate-500">
            <span>Quote # {number}</span>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusClassName[status]}`}>
              {quoteStatusLabel(status)}
            </span>
          </p>
        </div>
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
            aria-label="Quote actions"
            aria-expanded={menuOpen}
          >
            <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
          </button>
          {menuOpen ? (
            <div className="absolute right-0 z-10 mt-2 w-44 rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  downloadBlankPdf(number);
                }}
                className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Download PDF
              </button>
            </div>
          ) : null}
        </div>
      </div>

      <div className="mt-3 flex shrink-0 gap-6 border-b border-slate-200">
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
            {item === "Files" ? "Files (0)" : item}
          </button>
        ))}
      </div>

      {tab === "Overview" ? (
        <div className="mt-3 flex min-h-0 flex-1 flex-col">
          <section className="grid shrink-0 overflow-hidden rounded-xl border border-slate-200 sm:grid-cols-2 xl:grid-cols-4">
            <InfoCell title="Customer">
              <p className="text-base font-semibold text-slate-900">{customer}</p>
              <ContactLine icon={<Phone className="h-3.5 w-3.5" aria-hidden="true" />}>—</ContactLine>
              <ContactLine icon={<Mail className="h-3.5 w-3.5" aria-hidden="true" />}>—</ContactLine>
              <ContactLine icon={<MapPin className="h-3.5 w-3.5" aria-hidden="true" />}>
                {quote?.address || "—"}
              </ContactLine>
            </InfoCell>
            <InfoCell title="Job info">
              <p className="text-sm text-slate-600">
                Job Name: <span className="text-slate-900">{jobName}</span>
              </p>
              <p className="mt-2 text-sm text-slate-600">
                Address: <span className="text-slate-900">{quote?.address || "—"}</span>
              </p>
            </InfoCell>
            <InfoCell title="Quote summary">
              <p className="text-sm text-slate-500">Quote Total</p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">{displayMoney(total)}</p>
            </InfoCell>
            <InfoCell title="Dates">
              <DateLine label="Created" value={formatCalendar(updatedAt)} />
              <DateLine label="Sent" value={sentOn ? formatCalendar(sentOn) : "—"} />
              <DateLine label="Last Updated" value={formatCalendar(updatedAt)} />
              <DateLine label="Follow Up" value={formatCalendar(followUp)} emphasize />
            </InfoCell>
          </section>

          <div className="mt-3 grid min-h-0 flex-1 items-stretch gap-3 xl:grid-cols-2">
            <div className="flex min-h-0 flex-col">
              <section className="flex min-h-0 flex-1 flex-col rounded-xl border border-slate-200">
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  <span>Project summary</span>
                </div>
                <div className="flex items-center justify-between px-4 py-2 text-xs font-medium text-slate-400">
                  <span>Item</span>
                  <span>Amount</span>
                </div>
                <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2.5 text-sm text-slate-800">
                  <span>{jobName}</span>
                  <span>{lineMoney.format(baseAmount)}</span>
                </div>
                <div className="flex items-center justify-between border-t border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-950">
                  <span>Total</span>
                  <span>{lineMoney.format(total)}</span>
                </div>
              </section>
              <p className="mt-2 shrink-0 rounded-lg border border-amber-100 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                This quote is valid for 30 days. Expiration Date: {formatCalendar(expires)}
              </p>
            </div>

            <section className="flex min-h-0 flex-col rounded-xl border border-slate-200 p-3">
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-semibold tracking-wide text-slate-500">QUOTE PREVIEW</h2>
                <div className="flex items-center gap-3 text-sm text-slate-600">
                  <label className="inline-flex items-center gap-2">
                    Lead time
                    <input
                      type="number"
                      min={0}
                      value={leadWeeks}
                      onChange={(event) => setLeadWeeks(Number(event.target.value))}
                      className="h-8 w-14 rounded-md border border-slate-200 px-2 text-center text-sm text-slate-800 outline-none ring-brand-600 focus:ring-2"
                    />
                    weeks
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={includeTax}
                      onChange={(event) => setIncludeTax(event.target.checked)}
                      className="h-4 w-4 accent-slate-900"
                    />
                    Include tax
                  </label>
                </div>
              </div>

              <div className="mt-2 flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden rounded-lg bg-slate-50 px-4 py-3 text-center">
                <img
                  src="/weatherpro-logo.jpg"
                  alt="Weatherpro Insulation"
                  className="h-auto max-h-24 w-auto max-w-[180px] object-contain mix-blend-multiply"
                />
                <p className="mt-2 text-xs font-semibold tracking-[0.22em] text-slate-800">QUOTE</p>
                <p className="mt-2 text-sm font-semibold text-slate-900">{title}</p>
                <p className="mt-1 text-xl font-semibold text-slate-950">{displayMoney(total)}</p>
                <p className="mt-1 text-xs text-slate-500">{number}</p>
              </div>

              <button
                type="button"
                onClick={() => downloadBlankPdf(number)}
                className="mt-2 inline-flex h-9 w-full shrink-0 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Download PDF
              </button>
            </section>
          </div>
        </div>
      ) : (
        <section className="mt-5 rounded-xl border border-dashed border-slate-200 px-5 py-16 text-center text-sm text-slate-500">
          {tab === "Files" ? "Files (0)" : tab} will go here.
        </section>
      )}
    </div>
  );
}

function InfoCell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="border-b border-slate-200 p-3 last:border-b-0 sm:[&:nth-child(odd)]:border-r xl:border-b-0 xl:border-r xl:last:border-r-0">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{title}</p>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

function ContactLine({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <p className="mt-1 flex items-start gap-2 text-sm text-slate-500">
      <span className="mt-0.5 text-slate-400">{icon}</span>
      <span>{children}</span>
    </p>
  );
}

function DateLine({ label, value, emphasize = false }: { label: string; value: string; emphasize?: boolean }) {
  return (
    <p className="mt-1 flex items-baseline justify-between gap-3 text-sm first:mt-0">
      <span className="text-slate-500">{label}</span>
      <span className={emphasize ? "text-right font-medium text-rose-600" : "text-right text-slate-800"}>{value}</span>
    </p>
  );
}
