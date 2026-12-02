"use client";

import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import {
  emptyPricingCatalogue,
  fetchPricingCatalogue,
  pricingColumns,
  pricingMoney,
  type PricingCatalogue,
  type PricingColumn,
  type PricingLineItem,
} from "@/lib/catalogue";
import {
  billingSubtotal,
  fetchInvoiceBillingItems,
  lineAmount,
  readLegacyInvoiceBillingItems,
  saveInvoiceBillingItems,
  type InvoiceBillingLineItem,
} from "@/lib/invoiceBilling";

const TAX_RATE = 0.07;
const dragMime = "application/x-weatherpro-pricing-item";

type InvoiceBillingTabProps = {
  invoiceId: string;
  paymentsApplied: number;
  taxOn: boolean;
  onTaxOnChange: (value: boolean) => void;
  onTotalsChange: (totals: { subtotal: number; tax: number; total: number; itemCount: number }) => void;
};

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

export function InvoiceBillingTab({
  invoiceId,
  paymentsApplied,
  taxOn,
  onTaxOnChange,
  onTotalsChange,
}: InvoiceBillingTabProps) {
  const [items, setItems] = useState<InvoiceBillingLineItem[]>([]);
  const [category, setCategory] = useState<PricingColumn>("House");
  const [catalogue, setCatalogue] = useState<PricingCatalogue>(emptyPricingCatalogue);
  const [dropActive, setDropActive] = useState(false);
  const [qtyDrafts, setQtyDrafts] = useState<Record<string, string>>({});
  const [descriptionDrafts, setDescriptionDrafts] = useState<Record<string, string>>({});
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<InvoiceBillingLineItem | null>(null);
  const [pendingTaxOn, setPendingTaxOn] = useState<boolean | null>(null);
  const qtyInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [nextItems, nextCatalogue] = await Promise.all([
          fetchInvoiceBillingItems(invoiceId),
          fetchPricingCatalogue(),
        ]);
        if (cancelled) return;
        if (nextItems.length === 0) {
          const legacy = readLegacyInvoiceBillingItems(invoiceId);
          if (legacy.length > 0) {
            const saved = await saveInvoiceBillingItems(invoiceId, legacy);
            if (!cancelled) setItems(saved);
          } else {
            setItems([]);
          }
        } else {
          setItems(nextItems);
        }
        setCatalogue(nextCatalogue);
      } catch {
        if (!cancelled) {
          setItems([]);
          setCatalogue(emptyPricingCatalogue());
        }
      }
      if (!cancelled) {
        setQtyDrafts({});
        setDescriptionDrafts({});
        setPriceDrafts({});
        setEditingItemId(null);
        setDeleteTarget(null);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [invoiceId]);

  useEffect(() => {
    if (!editingItemId) return;
    qtyInputRef.current?.focus();
    qtyInputRef.current?.select();
  }, [editingItemId]);

  const categoryItems = catalogue[category];
  const subtotal = useMemo(() => billingSubtotal(items), [items]);
  const tax = taxOn ? roundMoney(subtotal * TAX_RATE) : 0;
  const total = roundMoney(subtotal + tax);
  const discount = 0;
  const balanceDue = roundMoney(Math.max(0, total - paymentsApplied));

  useEffect(() => {
    onTotalsChange({ subtotal, tax, total, itemCount: items.length });
  }, [onTotalsChange, subtotal, tax, total, items.length]);

  function persist(next: InvoiceBillingLineItem[]) {
    setItems(next);
    void saveInvoiceBillingItems(invoiceId, next).catch(() => {
      // Keep optimistic UI; next reload will reconcile.
    });
  }

  function clearDrafts(itemId: string) {
    setQtyDrafts((current) => {
      const next = { ...current };
      delete next[itemId];
      return next;
    });
    setDescriptionDrafts((current) => {
      const next = { ...current };
      delete next[itemId];
      return next;
    });
    setPriceDrafts((current) => {
      const next = { ...current };
      delete next[itemId];
      return next;
    });
  }

  function addCatalogueItem(pricingItem: PricingLineItem) {
    persist([
      ...items,
      {
        id: crypto.randomUUID(),
        description: pricingItem.description,
        unitPrice: pricingItem.price,
        qty: null,
        source: "catalogue",
        catalogueItemId: pricingItem.id,
        locked: false,
      },
    ]);
  }

  function qtyInputValue(item: InvoiceBillingLineItem) {
    if (Object.prototype.hasOwnProperty.call(qtyDrafts, item.id)) return qtyDrafts[item.id];
    return item.qty === null ? "" : String(item.qty);
  }

  function descriptionInputValue(item: InvoiceBillingLineItem) {
    if (Object.prototype.hasOwnProperty.call(descriptionDrafts, item.id)) return descriptionDrafts[item.id];
    return item.description;
  }

  function priceInputValue(item: InvoiceBillingLineItem) {
    if (Object.prototype.hasOwnProperty.call(priceDrafts, item.id)) return priceDrafts[item.id];
    return item.unitPrice ? String(item.unitPrice) : "";
  }

  function isRowEditable(item: InvoiceBillingLineItem) {
    if (item.source === "misc") {
      return !item.locked || editingItemId === item.id;
    }
    return !item.locked || item.qty === null || editingItemId === item.id;
  }

  function parseQty(raw: string) {
    const trimmed = raw.trim();
    if (trimmed === "") return null;
    const value = Number(trimmed);
    return Number.isFinite(value) && value >= 0 ? value : null;
  }

  function parsePrice(raw: string) {
    const trimmed = raw.trim();
    if (trimmed === "") return null;
    const value = Number(trimmed);
    return Number.isFinite(value) && value >= 0 ? value : null;
  }

  function tryCommitItem(item: InvoiceBillingLineItem) {
    const qtyRaw = qtyInputValue(item);
    const descriptionRaw = descriptionInputValue(item).trim();
    const priceRaw = priceInputValue(item);
    const qty = parseQty(qtyRaw);

    if (item.source === "catalogue") {
      if (qty === null) return false;
      persist(
        items.map((row) =>
          row.id === item.id
            ? {
                ...row,
                qty,
                locked: true,
              }
            : row,
        ),
      );
      clearDrafts(item.id);
      setEditingItemId(null);
      return true;
    }

    const unitPrice = parsePrice(priceRaw);
    if (!descriptionRaw || qty === null || unitPrice === null) {
      return false;
    }

    persist(
      items.map((row) =>
        row.id === item.id
          ? {
              ...row,
              description: descriptionRaw,
              qty,
              unitPrice,
              locked: true,
            }
          : row,
      ),
    );
    clearDrafts(item.id);
    setEditingItemId(null);
    return true;
  }

  function handleEnter(item: InvoiceBillingLineItem) {
    tryCommitItem(item);
  }

  function startEdit(item: InvoiceBillingLineItem) {
    setEditingItemId(item.id);
    setQtyDrafts((current) => ({
      ...current,
      [item.id]: item.qty === null ? "" : String(item.qty),
    }));
    if (item.source === "misc") {
      setDescriptionDrafts((current) => ({
        ...current,
        [item.id]: item.description,
      }));
      setPriceDrafts((current) => ({
        ...current,
        [item.id]: item.unitPrice === 0 ? "" : String(item.unitPrice),
      }));
      persist(items.map((row) => (row.id === item.id ? { ...row, locked: false } : row)));
    } else {
      persist(items.map((row) => (row.id === item.id ? { ...row, locked: false } : row)));
    }
  }

  function cancelEdit(itemId: string) {
    clearDrafts(itemId);
    setEditingItemId((current) => (current === itemId ? null : current));
  }

  function removeItem(itemId: string) {
    persist(items.filter((item) => item.id !== itemId));
    setDeleteTarget(null);
    cancelEdit(itemId);
  }

  function addBlankLineItem() {
    const id = crypto.randomUUID();
    persist([
      ...items,
      {
        id,
        description: "",
        unitPrice: 0,
        qty: null,
        source: "misc",
        locked: false,
      },
    ]);
    setEditingItemId(id);
    setQtyDrafts((current) => ({ ...current, [id]: "" }));
    setDescriptionDrafts((current) => ({ ...current, [id]: "" }));
    setPriceDrafts((current) => ({ ...current, [id]: "" }));
  }

  function handleDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setDropActive(false);
    const raw = event.dataTransfer.getData(dragMime) || event.dataTransfer.getData("text/plain");
    if (!raw) return;
    try {
      const pricingItem = JSON.parse(raw) as PricingLineItem;
      if (!pricingItem?.id || typeof pricingItem.description !== "string" || typeof pricingItem.price !== "number") {
        return;
      }
      addCatalogueItem(pricingItem);
    } catch {
      // Ignore invalid drag payloads.
    }
  }

  return (
    <div className="mt-3 grid min-h-0 flex-1 gap-3 xl:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.9fr)]">
      <section
        className={`flex min-h-0 flex-col overflow-hidden rounded-xl border bg-white ${
          dropActive ? "border-brand-500 ring-2 ring-brand-200" : "border-slate-200"
        }`}
        onDragOver={(event) => {
          event.preventDefault();
          setDropActive(true);
        }}
        onDragLeave={() => setDropActive(false)}
        onDrop={handleDrop}
      >
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <h2 className="text-base font-semibold text-slate-900">Invoice Items</h2>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Add Quote Items
            </button>
            <button
              type="button"
              onClick={addBlankLineItem}
              className="inline-flex items-center gap-1.5 rounded-md bg-brand-800 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-900"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Line Item
            </button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-auto px-3 py-3">
          <div className="mb-2 grid min-w-[520px] shrink-0 grid-cols-[4.5rem_minmax(0,1fr)_7.5rem_7.5rem_4rem] gap-2 px-3 text-[11px] font-semibold tracking-[0.08em] text-slate-400 uppercase">
            <span>Qty</span>
            <span>Description</span>
            <span className="text-center">Unit Price</span>
            <span className="text-center">Price</span>
            <span className="sr-only">Actions</span>
          </div>

          {items.length === 0 ? (
            <div className="flex min-h-0 flex-1 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-10 text-center text-sm text-slate-500">
              Drag pricing items here, or add a misc line item.
            </div>
          ) : (
            <ul className="min-h-0 min-w-[520px] flex-1 space-y-2">
              {items.map((item) => {
                const editable = isRowEditable(item);
                const displayQty = Object.prototype.hasOwnProperty.call(qtyDrafts, item.id)
                  ? parseQty(qtyDrafts[item.id])
                  : item.qty;
                const displayPrice = Object.prototype.hasOwnProperty.call(priceDrafts, item.id)
                  ? parsePrice(priceDrafts[item.id])
                  : item.unitPrice;
                const previewAmount =
                  displayQty === null || displayPrice === null
                    ? null
                    : Math.round(displayQty * displayPrice * 100) / 100;

                return (
                  <li
                    key={item.id}
                    className="group grid grid-cols-[4.5rem_minmax(0,1fr)_7.5rem_7.5rem_4rem] items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 shadow-sm transition-colors hover:border-slate-300 hover:bg-white"
                  >
                    <div>
                      {editable ? (
                        <input
                          ref={editingItemId === item.id || !item.locked ? qtyInputRef : undefined}
                          type="text"
                          inputMode="decimal"
                          value={qtyInputValue(item)}
                          onChange={(event) =>
                            setQtyDrafts((current) => ({
                              ...current,
                              [item.id]: event.target.value,
                            }))
                          }
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              event.preventDefault();
                              handleEnter(item);
                            }
                            if (event.key === "Escape") {
                              event.preventDefault();
                              cancelEdit(item.id);
                            }
                          }}
                          placeholder="—"
                          className="w-16 rounded-full border border-slate-200 bg-white px-2 py-1.5 text-center text-sm text-slate-800 outline-none ring-brand-600 placeholder:text-center focus:ring-2"
                          aria-label={`Quantity for ${item.description || "line item"}`}
                        />
                      ) : (
                        <span className="inline-flex w-16 justify-center text-sm text-slate-800">
                          {item.qty === null ? "—" : item.qty}
                        </span>
                      )}
                    </div>
                    <div>
                      {item.source === "misc" && editable ? (
                        <input
                          type="text"
                          value={descriptionInputValue(item)}
                          onChange={(event) =>
                            setDescriptionDrafts((current) => ({
                              ...current,
                              [item.id]: event.target.value,
                            }))
                          }
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              event.preventDefault();
                              handleEnter(item);
                            }
                            if (event.key === "Escape") {
                              event.preventDefault();
                              cancelEdit(item.id);
                            }
                          }}
                          placeholder="Description"
                          className="w-full rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-800 outline-none ring-brand-600 placeholder:text-slate-400 focus:ring-2"
                          aria-label="Line item description"
                        />
                      ) : (
                        <p className="truncate text-sm font-medium text-slate-800">{item.description || "—"}</p>
                      )}
                    </div>
                    <div className="text-center text-sm text-slate-700">
                      {item.source === "misc" && editable ? (
                        <div className="relative mx-auto max-w-[8rem]">
                          <span className="pointer-events-none absolute inset-y-0 left-2 flex items-center text-sm text-slate-500">
                            $
                          </span>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={priceInputValue(item)}
                            onChange={(event) =>
                              setPriceDrafts((current) => ({
                                ...current,
                                [item.id]: event.target.value,
                              }))
                            }
                            onKeyDown={(event) => {
                              if (event.key === "Enter") {
                                event.preventDefault();
                                handleEnter(item);
                              }
                              if (event.key === "Escape") {
                                event.preventDefault();
                                cancelEdit(item.id);
                              }
                            }}
                            placeholder="0.00"
                            className="w-full rounded-full border border-slate-200 bg-white py-1.5 pr-2 pl-5 text-center text-sm text-slate-800 outline-none ring-brand-600 focus:ring-2"
                            aria-label={`Unit price for ${item.description || "line item"}`}
                          />
                        </div>
                      ) : (
                        pricingMoney.format(item.unitPrice)
                      )}
                    </div>
                    <p className="text-center text-sm font-medium text-slate-800">
                      {previewAmount === null && item.qty === null
                        ? "—"
                        : pricingMoney.format(
                            item.locked || item.source === "catalogue"
                              ? lineAmount(item)
                              : (previewAmount ?? lineAmount(item)),
                          )}
                    </p>
                    <div className="flex items-center justify-end gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                      <button
                        type="button"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => startEdit(item)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                        aria-label={`Edit ${item.description || "line item"}`}
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => setDeleteTarget(item)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                        aria-label={`Delete ${item.description || "line item"}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      <div className="flex min-h-0 flex-col gap-3">
        <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="shrink-0 border-b border-slate-200 px-3 py-2">
            <p className="text-[11px] font-semibold tracking-[0.08em] text-slate-400 uppercase">Pricing catalogue</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {pricingColumns.map((column) => {
                const selected = category === column;
                return (
                  <button
                    key={column}
                    type="button"
                    onClick={() => setCategory(column)}
                    className={
                      selected
                        ? "rounded-md bg-brand-800 px-2.5 py-1.5 text-xs font-semibold text-white"
                        : "rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    }
                  >
                    {column}
                  </button>
                );
              })}
            </div>
          </div>
          <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-3">
            {categoryItems.length === 0 ? (
              <li className="py-6 text-center text-sm text-slate-400">No line items in {category} yet.</li>
            ) : (
              categoryItems.map((item) => (
                <li
                  key={item.id}
                  draggable
                  onDragStart={(event) => {
                    event.dataTransfer.setData(dragMime, JSON.stringify(item));
                    event.dataTransfer.setData("text/plain", JSON.stringify(item));
                    event.dataTransfer.effectAllowed = "copy";
                  }}
                  className="cursor-grab rounded-md border border-slate-200 bg-slate-50 px-3 py-2 active:cursor-grabbing"
                >
                  <p className="text-sm font-medium text-slate-800">{item.description}</p>
                  <p className="mt-0.5 text-sm text-slate-600">{pricingMoney.format(item.price)}</p>
                </li>
              ))
            )}
          </ul>
        </section>

        <section className="flex min-h-0 flex-1 flex-col rounded-xl border border-slate-200 bg-white px-4 py-1">
          <MoneyRow label="Subtotal" value={pricingMoney.format(subtotal)} />
          <MoneyRow label="Discount" value={pricingMoney.format(discount)} />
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
            <span>{pricingMoney.format(tax)}</span>
          </div>
          <div className="border-t border-slate-200 pt-1">
            <MoneyRow label="Total" value={pricingMoney.format(total)} strong />
            <MoneyRow label="Payments/Credits Applied" value={pricingMoney.format(paymentsApplied)} />
          </div>
          <div className="mt-auto border-t border-slate-200 pt-1">
            <div className="flex items-center justify-between gap-4 py-2.5 text-sm font-semibold text-rose-800">
              <span>Balance Due</span>
              <span>{pricingMoney.format(balanceDue)}</span>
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
        title="Delete line item?"
        description={
          deleteTarget
            ? `Are you sure you want to delete “${deleteTarget.description}”? This can’t be undone.`
            : undefined
        }
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
      >
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setDeleteTarget(null)}
            className="rounded-md border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              if (deleteTarget) removeItem(deleteTarget.id);
            }}
            className="rounded-md bg-rose-600 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-700"
          >
            Delete
          </button>
        </div>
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
