"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Mail, MapPin, Pencil, Phone, Plus } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { billingSubtotal, fetchInvoiceBillingItems, type InvoiceBillingLineItem } from "@/lib/invoiceBilling";
import { creditsTotal, fetchInvoiceCredits, type InvoiceCredit } from "@/lib/invoiceCredits";
import {
  paymentMethods,
  paymentsTotal,
  fetchInvoicePayments,
  readLegacyInvoicePayments,
  saveInvoicePayments,
  type InvoicePayment,
  type InvoicePaymentMethod,
} from "@/lib/invoicePayments";
import { displayJobName, formatInvoiceDueDate } from "@/lib/invoices";

const TAX_RATE = 0.07;

const inputClassName =
  "w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none ring-brand-600 focus:ring-2";

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

type InvoicePaymentsTabProps = {
  invoiceId: string;
  invoiceNumber: string;
  customer: string;
  address: string;
  jobName: string;
  invoiceDate: string;
  dueDate: string;
  taxOn: boolean;
  onTaxOnChange: (value: boolean) => void;
  fallbackPaymentsApplied: number;
  onPaymentsChange?: (total: number) => void;
};

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

function todayIso() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function InvoicePaymentsTab({
  invoiceId,
  invoiceNumber,
  customer,
  address,
  jobName,
  invoiceDate,
  dueDate,
  taxOn,
  onTaxOnChange,
  fallbackPaymentsApplied,
  onPaymentsChange,
}: InvoicePaymentsTabProps) {
  const [payments, setPayments] = useState<InvoicePayment[]>([]);
  const [billingItems, setBillingItems] = useState<InvoiceBillingLineItem[]>([]);
  const [credits, setCredits] = useState<InvoiceCredit[]>([]);
  const [recordOpen, setRecordOpen] = useState(false);
  const [pendingTaxOn, setPendingTaxOn] = useState<boolean | null>(null);
  const [formError, setFormError] = useState("");
  const [date, setDate] = useState(todayIso);
  const [method, setMethod] = useState<InvoicePaymentMethod>("Check");
  const [reference, setReference] = useState("");
  const [amount, setAmount] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [nextPayments, nextBilling, nextCredits] = await Promise.all([
          fetchInvoicePayments(invoiceId),
          fetchInvoiceBillingItems(invoiceId),
          fetchInvoiceCredits(invoiceId),
        ]);
        if (cancelled) return;
        if (nextPayments.length === 0) {
          const legacy = readLegacyInvoicePayments(invoiceId);
          if (legacy.length > 0) {
            const saved = await saveInvoicePayments(invoiceId, legacy);
            if (!cancelled) setPayments(saved);
          } else {
            setPayments([]);
          }
        } else {
          setPayments(nextPayments);
        }
        setBillingItems(nextBilling);
        setCredits(nextCredits);
      } catch {
        if (!cancelled) {
          setPayments([]);
          setBillingItems([]);
          setCredits([]);
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [invoiceId]);

  const subtotal = useMemo(() => billingSubtotal(billingItems), [billingItems]);
  const tax = taxOn ? roundMoney(subtotal * TAX_RATE) : 0;
  const total = roundMoney(subtotal + tax);
  const discount = 0;
  const recordedPayments = paymentsTotal(payments);
  const recordedCredits = creditsTotal(credits);
  const paymentsApplied = roundMoney(recordedPayments + recordedCredits);
  const balanceDue = roundMoney(Math.max(0, total - paymentsApplied));

  useEffect(() => {
    onPaymentsChange?.(paymentsApplied);
  }, [onPaymentsChange, paymentsApplied]);

  function persist(next: InvoicePayment[]) {
    setPayments(next);
    void saveInvoicePayments(invoiceId, next).catch(() => undefined);
  }

  function openRecord() {
    setRecordOpen(true);
    setFormError("");
    setDate(todayIso());
    setMethod("Check");
    setReference("");
    setAmount("");
  }

  function savePayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextAmount = Number(amount);
    if (!date) {
      setFormError("Enter a payment date.");
      return;
    }
    if (!Number.isFinite(nextAmount) || nextAmount <= 0) {
      setFormError("Enter a valid payment amount.");
      return;
    }
    persist([
      {
        id: crypto.randomUUID(),
        date,
        method,
        reference: reference.trim(),
        amount: roundMoney(nextAmount),
        qbSynced: false,
      },
      ...payments,
    ]);
    setRecordOpen(false);
  }

  return (
    <div className="mt-3 grid min-h-0 flex-1 gap-3 xl:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.9fr)]">
      <section className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <h2 className="text-base font-semibold text-slate-900">Payment History</h2>
          <button
            type="button"
            onClick={openRecord}
            className="inline-flex items-center gap-1.5 rounded-md bg-brand-800 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-900"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Record Payment
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-auto">
          <table className="w-full min-w-[640px] border-separate border-spacing-0 text-left">
            <thead className="sticky top-0 bg-slate-50">
              <tr className="text-[11px] font-semibold tracking-[0.08em] text-slate-400 uppercase">
                <th scope="col" className="px-4 py-3 font-semibold">
                  Date
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Method
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Reference
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Amount
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  QB
                </th>
              </tr>
            </thead>
            <tbody>
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-16 text-center text-sm text-slate-500">
                    No payments recorded yet.
                  </td>
                </tr>
              ) : (
                payments.map((payment) => (
                  <tr key={payment.id} className="align-middle">
                    <td className="border-t border-slate-100 px-4 py-3 text-sm text-slate-800">
                      {formatInvoiceDueDate(payment.date)}
                    </td>
                    <td className="border-t border-slate-100 px-4 py-3 text-sm text-slate-700">{payment.method}</td>
                    <td className="border-t border-slate-100 px-4 py-3 text-sm text-slate-700">
                      {payment.reference || "—"}
                    </td>
                    <td className="border-t border-slate-100 px-4 py-3 text-sm font-medium text-slate-800">
                      {money.format(payment.amount)}
                    </td>
                    <td className="border-t border-slate-100 px-4 py-3">
                      {payment.qbSynced ? (
                        <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                          Synced
                        </span>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                            Not synced
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              persist(
                                payments.map((row) => (row.id === payment.id ? { ...row, qbSynced: true } : row)),
                              )
                            }
                            className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Retry Sync
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <div className="flex min-h-0 flex-col gap-3">
        <section className="shrink-0 rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.08em] text-slate-400 uppercase">Bill to</p>
              <p className="mt-2 text-base font-semibold text-slate-900">{customer}</p>
              <p className="mt-2 flex items-center gap-2 text-sm text-slate-500">
                <Phone className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                —
              </p>
              <p className="mt-1 flex items-center gap-2 text-sm text-slate-500">
                <Mail className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                —
              </p>
              <p className="mt-1 flex items-start gap-2 text-sm text-slate-500">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                <span>{address || "—"}</span>
              </p>
            </div>
            <button
              type="button"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-50 hover:text-slate-700"
              aria-label="Edit bill to"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <dl className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-sm">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-slate-500">Invoice #</dt>
              <dd className="text-slate-800">{invoiceNumber}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-slate-500">Invoice Date</dt>
              <dd className="text-slate-800">{formatInvoiceDueDate(invoiceDate)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-slate-500">Due Date</dt>
              <dd className="text-slate-800">{formatInvoiceDueDate(dueDate)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-slate-500">Job</dt>
              <dd className="text-right text-slate-800">{displayJobName(jobName)}</dd>
            </div>
          </dl>
        </section>

        <section className="flex min-h-0 flex-1 flex-col rounded-xl border border-slate-200 bg-white px-4 py-1">
          <MoneyRow label="Subtotal" value={money.format(subtotal)} />
          <MoneyRow label="Discount" value={money.format(discount)} />
          <div className="flex items-center justify-between gap-4 py-2.5 text-sm text-slate-700">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={taxOn}
                onChange={(event) => setPendingTaxOn(event.target.checked)}
                className="h-4 w-4 accent-slate-900"
              />
              Tax
            </label>
            <span>{money.format(tax)}</span>
          </div>
          <div className="border-t border-slate-200 pt-1">
            <MoneyRow label="Total" value={money.format(total)} strong />
            <MoneyRow label="Payments/Credits Applied" value={money.format(paymentsApplied)} />
          </div>
          <div className="mt-auto border-t border-slate-200 pt-1">
            <div className="flex items-center justify-between gap-4 py-2.5 text-sm font-semibold text-rose-800">
              <span>Balance Due</span>
              <span>{money.format(balanceDue)}</span>
            </div>
          </div>
        </section>
      </div>

      <Modal
        title={pendingTaxOn ? "Turn tax on?" : "Turn tax off?"}
        description={
          pendingTaxOn === null
            ? undefined
            : pendingTaxOn
              ? "Are you sure you want to add tax to this invoice?"
              : "Are you sure you want to remove tax from this invoice?"
        }
        open={pendingTaxOn !== null}
        onClose={() => setPendingTaxOn(null)}
      >
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setPendingTaxOn(null)}
            className="rounded-md border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              if (pendingTaxOn === null) return;
              onTaxOnChange(pendingTaxOn);
              setPendingTaxOn(null);
            }}
            className="rounded-md bg-brand-800 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-900"
          >
            Confirm
          </button>
        </div>
      </Modal>

      <Modal
        title="Record payment"
        description="Add a payment to this invoice history."
        open={recordOpen}
        onClose={() => setRecordOpen(false)}
      >
        <form onSubmit={savePayment} className="space-y-3">
          <div>
            <label htmlFor="payment-date" className="mb-1 block text-sm font-medium text-slate-700">
              Date
            </label>
            <input
              id="payment-date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className={inputClassName}
              required
            />
          </div>
          <div>
            <label htmlFor="payment-method" className="mb-1 block text-sm font-medium text-slate-700">
              Method
            </label>
            <select
              id="payment-method"
              value={method}
              onChange={(event) => setMethod(event.target.value as InvoicePaymentMethod)}
              className={inputClassName}
            >
              {paymentMethods.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="payment-reference" className="mb-1 block text-sm font-medium text-slate-700">
              Reference
            </label>
            <input
              id="payment-reference"
              value={reference}
              onChange={(event) => setReference(event.target.value)}
              className={inputClassName}
              placeholder="Check # or confirmation"
            />
          </div>
          <div>
            <label htmlFor="payment-amount" className="mb-1 block text-sm font-medium text-slate-700">
              Amount
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate-500">$</span>
              <input
                id="payment-amount"
                type="text"
                inputMode="decimal"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                className={`${inputClassName} pl-7`}
                placeholder="0.00"
                required
              />
            </div>
          </div>
          {formError ? (
            <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
              {formError}
            </p>
          ) : null}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRecordOpen(false)}
              className="rounded-md border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button type="submit" className="rounded-md bg-brand-800 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-900">
              Save payment
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function MoneyRow({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div
      className={`flex items-center justify-between gap-4 py-2.5 text-sm ${
        strong ? "font-semibold text-slate-900" : "text-slate-700"
      }`}
    >
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}
