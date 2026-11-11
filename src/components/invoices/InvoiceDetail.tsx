"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, Download, Mail, MapPin, Phone, Trash2 } from "lucide-react";
import { downloadBlankPdf } from "@/lib/blankPdf";
import {
  displayJobName,
  formatInvoiceDueDate,
  formatInvoiceUpdated,
  hideInvoice,
  sampleInvoices,
} from "@/lib/invoices";

const tabs = ["Overview", "Billing", "Payments", "Credits"] as const;
type InvoiceTab = (typeof tabs)[number];

const TAX_RATE = 0.07;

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

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

function shiftIsoDate(isoDate: string, days: number) {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1));
  date.setUTCDate(date.getUTCDate() + days);
  const nextYear = date.getUTCFullYear();
  const nextMonth = String(date.getUTCMonth() + 1).padStart(2, "0");
  const nextDay = String(date.getUTCDate()).padStart(2, "0");
  return `${nextYear}-${nextMonth}-${nextDay}`;
}

function displayMoney(value: number, cents: boolean) {
  if (!cents && Number.isInteger(value)) return summaryMoney.format(value);
  return lineMoney.format(value);
}

export function InvoiceDetail({ invoiceId }: { invoiceId: string }) {
  const router = useRouter();
  const invoice = useMemo(
    () => sampleInvoices.find((item) => item.id === invoiceId) ?? null,
    [invoiceId],
  );
  const [tab, setTab] = useState<InvoiceTab>("Overview");
  const [taxOn, setTaxOn] = useState(true);
  const [standardPreview, setStandardPreview] = useState(true);
  const [advancePreview, setAdvancePreview] = useState(false);

  const number = invoice?.number ?? invoiceId.replace(/^inv-/i, "INV-").toUpperCase();
  const customer = invoice?.customer ?? "Invoice";
  const listTotal = invoice?.amount ?? 0;
  const subtotal = roundMoney(listTotal / (1 + TAX_RATE));
  const includedTax = roundMoney(listTotal - subtotal);
  const discount = 0;
  const tax = taxOn ? includedTax : 0;
  const total = taxOn ? listTotal : subtotal;
  const payments = invoice ? roundMoney(Math.max(0, invoice.amount - invoice.balance)) : 0;
  const balanceDue = roundMoney(Math.max(0, total - payments));
  const createdOn = invoice ? shiftIsoDate(invoice.dueOn, -30) : null;

  function deleteInvoice() {
    const confirmed = window.confirm(`Delete invoice ${number}?`);
    if (!confirmed) return;
    hideInvoice(invoiceId);
    router.push("/invoices");
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <Link href="/invoices" className="inline-flex shrink-0 items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        Back to Invoices
      </Link>

      <div className="mt-2 flex shrink-0 flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">{customer}</h1>
          <p className="mt-0.5 text-sm text-slate-500">Invoice # {number}</p>
        </div>
        <button
          type="button"
          onClick={deleteInvoice}
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-rose-200 bg-white px-3 text-sm font-medium text-rose-600 hover:bg-rose-50"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          Delete Invoice
        </button>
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
            {item}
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
                {invoice?.address || "—"}
              </ContactLine>
            </InfoCell>
            <InfoCell title="Job info">
              <p className="text-sm text-slate-600">
                Job Name: <span className="text-slate-900">{invoice ? displayJobName(invoice.jobName) : "—"}</span>
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Address: <span className="text-slate-900">{invoice?.address || "—"}</span>
              </p>
            </InfoCell>
            <InfoCell title="Invoice summary">
              <p className="text-sm text-slate-500">Invoice Total</p>
              <p className="mt-0.5 text-xl font-semibold tracking-tight text-slate-950">{displayMoney(total, false)}</p>
              <p className="mt-2 text-sm text-slate-500">Balance Due</p>
              <p className="mt-0.5 text-xl font-semibold tracking-tight text-slate-950">
                {displayMoney(balanceDue, false)}
              </p>
            </InfoCell>
            <InfoCell title="Dates">
              <DateLine label="Created" value={createdOn ? formatInvoiceDueDate(createdOn) : "—"} />
              <DateLine label="Due" value={invoice ? formatInvoiceDueDate(invoice.dueOn) : "—"} />
              <DateLine label="Last Updated" value={invoice ? formatInvoiceUpdated(invoice) : "—"} />
            </InfoCell>
          </section>

          <div className="mt-3 grid min-h-0 flex-1 items-stretch gap-3 xl:grid-cols-2">
            <div className="flex min-h-0 flex-col gap-2">
              <section className="rounded-xl border border-slate-200">
                <MoneyRow label="Subtotal" value={lineMoney.format(subtotal)} />
                <MoneyRow label="Discount" value={lineMoney.format(discount)} />
                <div className="flex items-center justify-between gap-4 border-t border-slate-100 px-4 py-2 text-sm">
                  <label className="inline-flex items-center gap-2 text-slate-700">
                    <input
                      type="checkbox"
                      checked={taxOn}
                      onChange={(event) => setTaxOn(event.target.checked)}
                      className="h-4 w-4 accent-slate-900"
                    />
                    Tax
                  </label>
                  <span className="text-slate-700">{lineMoney.format(tax)}</span>
                </div>
                <MoneyRow label="Total" value={lineMoney.format(total)} strong />
                <MoneyRow label="Payments/Credits Applied" value={lineMoney.format(payments)} />
                <div className="flex items-center justify-between gap-4 border-t border-slate-200 px-4 py-2 text-sm font-semibold">
                  <span className="text-rose-700">Balance Due</span>
                  <span className="text-rose-700">{lineMoney.format(balanceDue)}</span>
                </div>
              </section>
            </div>

            <section className="flex min-h-0 flex-col rounded-xl border border-slate-200 p-3">
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-semibold tracking-wide text-slate-500">INVOICE PREVIEW</h2>
                <div className="flex items-center gap-4 text-sm text-slate-700">
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={standardPreview}
                      onChange={(event) => setStandardPreview(event.target.checked)}
                      className="h-4 w-4 accent-slate-900"
                    />
                    Standard
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={advancePreview}
                      onChange={(event) => setAdvancePreview(event.target.checked)}
                      className="h-4 w-4 accent-slate-900"
                    />
                    Advance payment
                  </label>
                </div>
              </div>

              <div className="mt-2 flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden rounded-lg bg-slate-50 px-4 py-3 text-center">
                <img
                  src="/weatherpro-logo.jpg"
                  alt="Weatherpro Insulation"
                  className="h-auto max-h-24 w-auto max-w-[180px] object-contain mix-blend-multiply"
                />
                <p className="mt-2 text-xs font-semibold tracking-[0.22em] text-slate-800">INVOICE</p>
                <p className="mt-2 text-sm font-semibold text-slate-900">{customer}</p>
                <p className="mt-1 text-xl font-semibold text-slate-950">{displayMoney(total, false)}</p>
                <p className="mt-1 text-xs text-slate-500">{number}</p>
                {advancePreview && !standardPreview ? (
                  <p className="mt-1 text-xs font-medium uppercase tracking-wide text-slate-400">Advance payment</p>
                ) : null}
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
          {tab} will go here.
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

function DateLine({ label, value }: { label: string; value: string }) {
  return (
    <p className="mt-1 flex items-baseline justify-between gap-3 text-sm first:mt-0">
      <span className="text-slate-500">{label}</span>
      <span className="text-right text-slate-800">{value}</span>
    </p>
  );
}

function MoneyRow({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div
      className={`flex items-center justify-between gap-4 border-t border-slate-100 px-4 py-2 text-sm first:border-t-0 ${
        strong ? "font-semibold text-slate-900" : "text-slate-700"
      }`}
    >
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}
