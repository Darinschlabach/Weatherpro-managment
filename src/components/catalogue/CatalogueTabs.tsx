"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { MoreVertical, Plus } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Modal } from "@/components/ui/Modal";
import {
  addPricingLineItem,
  deletePricingLineItems,
  emptyPricingCatalogue,
  importPricingCatalogue,
  legacyCatalogueImportDone,
  pricingColumns,
  pricingMoney,
  readLegacyPricingCatalogue,
  updatePricingLineItem,
  type PricingCatalogue,
  type PricingColumn,
  type PricingLineItem,
} from "@/lib/catalogue";

const tabs = ["Pricing", "Material"] as const;
type CatalogueTab = (typeof tabs)[number];

type EditorState =
  | { mode: "add"; column: PricingColumn }
  | { mode: "edit"; column: PricingColumn; item: PricingLineItem };

const inputClassName =
  "w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none ring-brand-600 focus:ring-2";

export function CatalogueTabs({
  initialCatalogue,
  loadError,
}: {
  initialCatalogue: PricingCatalogue;
  loadError?: string;
}) {
  const [tab, setTab] = useState<CatalogueTab>("Pricing");
  const [catalogue, setCatalogue] = useState<PricingCatalogue>(initialCatalogue);
  const [error, setError] = useState(loadError ?? "");
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [formError, setFormError] = useState("");
  const [menuKey, setMenuKey] = useState<string | null>(null);
  const [selectColumn, setSelectColumn] = useState<PricingColumn | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCatalogue(initialCatalogue);
  }, [initialCatalogue]);

  useEffect(() => {
    let cancelled = false;
    async function maybeImport() {
      if (loadError || legacyCatalogueImportDone()) return;
      const hasItems = pricingColumns.some((column) => initialCatalogue[column].length > 0);
      if (hasItems) return;
      const legacy = readLegacyPricingCatalogue();
      if (!legacy) return;
      try {
        setBusy(true);
        const next = await importPricingCatalogue(legacy);
        if (!cancelled) {
          setCatalogue(next);
          setError("");
        }
      } catch (caught) {
        if (!cancelled) setError(caught instanceof Error ? caught.message : "Failed to import local catalogue.");
      } finally {
        if (!cancelled) setBusy(false);
      }
    }
    void maybeImport();
    return () => {
      cancelled = true;
    };
  }, [initialCatalogue, loadError]);

  useEffect(() => {
    if (!menuKey) return;
    function onPointerDown(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuKey(null);
      }
    }
    window.addEventListener("mousedown", onPointerDown);
    return () => window.removeEventListener("mousedown", onPointerDown);
  }, [menuKey]);

  function openAdd(column: PricingColumn) {
    setEditor({ mode: "add", column });
    setDescription("");
    setPrice("");
    setFormError("");
    setMenuKey(null);
  }

  function openEdit(column: PricingColumn, item: PricingLineItem) {
    setEditor({ mode: "edit", column, item });
    setDescription(item.description);
    setPrice(String(item.price));
    setFormError("");
    setMenuKey(null);
  }

  function closeEditor() {
    setEditor(null);
    setDescription("");
    setPrice("");
    setFormError("");
  }

  function startSelect(column: PricingColumn, itemId?: string) {
    setSelectColumn(column);
    setSelectedIds(itemId ? [itemId] : []);
    setMenuKey(null);
  }

  function clearSelect() {
    setSelectColumn(null);
    setSelectedIds([]);
  }

  function toggleSelected(itemId: string) {
    setSelectedIds((current) => (current.includes(itemId) ? current.filter((id) => id !== itemId) : [...current, itemId]));
  }

  async function handleDeleteOne(column: PricingColumn, itemId: string) {
    try {
      setBusy(true);
      setCatalogue(await deletePricingLineItems(column, [itemId]));
      setSelectedIds((current) => current.filter((id) => id !== itemId));
      setMenuKey(null);
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Failed to delete item.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteSelected() {
    if (!selectColumn || selectedIds.length === 0) return;
    try {
      setBusy(true);
      setCatalogue(await deletePricingLineItems(selectColumn, selectedIds));
      clearSelect();
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Failed to delete items.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor) return;

    const trimmed = description.trim();
    const amount = Number(price);
    if (!trimmed) {
      setFormError("Enter a description.");
      return;
    }
    if (!Number.isFinite(amount) || amount < 0) {
      setFormError("Enter a valid price.");
      return;
    }

    try {
      setBusy(true);
      if (editor.mode === "add") {
        setCatalogue(await addPricingLineItem(editor.column, trimmed, amount));
      } else {
        setCatalogue(await updatePricingLineItem(editor.column, editor.item.id, trimmed, amount));
      }
      setError("");
      closeEditor();
    } catch (caught) {
      setFormError(caught instanceof Error ? caught.message : "Failed to save item.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PageHeader title="Catalogue" />

      {error ? (
        <p className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}

      <div className="mt-3 flex shrink-0 gap-6 border-b border-slate-200" role="tablist" aria-label="Catalogue sections">
        {tabs.map((item) => {
          const selected = tab === item;
          return (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setTab(item)}
              className={
                selected
                  ? "-mb-px border-b-2 border-slate-900 pb-2 text-sm font-semibold text-slate-900"
                  : "-mb-px border-b-2 border-transparent pb-2 text-sm text-slate-500 hover:text-slate-800"
              }
            >
              {item}
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex min-h-0 flex-1 flex-col" role="tabpanel">
        {tab === "Pricing" ? (
          <div className="flex min-h-0 flex-1 flex-col overflow-x-auto">
            {selectColumn ? (
              <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                <p className="text-sm text-slate-700">
                  Selecting in <span className="font-semibold">{selectColumn}</span>
                  {selectedIds.length > 0 ? ` · ${selectedIds.length} selected` : ""}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={clearSelect}
                    className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteSelected()}
                    disabled={selectedIds.length === 0 || busy}
                    className="rounded-md bg-red-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    Delete selected
                  </button>
                </div>
              </div>
            ) : null}
            <div
              className="grid min-h-0 min-w-[900px] flex-1 grid-cols-5 divide-x divide-slate-200 overflow-hidden rounded-xl border border-slate-200"
              aria-label="Pricing catalogue columns"
            >
              {pricingColumns.map((column) => {
                const items = catalogue[column] ?? emptyPricingCatalogue()[column];
                const selecting = selectColumn === column;
                return (
                  <section key={column} className="flex min-h-0 flex-col bg-white">
                    <div className="relative flex shrink-0 items-center justify-center border-b border-slate-200 px-2 py-2.5">
                      <h2 className="text-[12.5px] font-semibold tracking-[0.08em] text-black uppercase">{column}</h2>
                      <button
                        type="button"
                        onClick={() => openAdd(column)}
                        disabled={busy}
                        className="absolute right-1.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-black hover:bg-slate-100 disabled:opacity-50"
                        aria-label={`Add line item to ${column}`}
                      >
                        <Plus className="h-[18px] w-[18px]" aria-hidden="true" />
                      </button>
                    </div>
                    <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-3">
                      {items.length === 0 ? (
                        <li className="py-1 text-center text-sm text-slate-400">No line items yet</li>
                      ) : (
                        items.map((item) => {
                          const itemMenuKey = `${column}:${item.id}`;
                          const menuOpen = menuKey === itemMenuKey;
                          const checked = selectedIds.includes(item.id);
                          return (
                            <li
                              key={item.id}
                              className={`relative rounded-md border px-2.5 py-2 ${
                                selecting && checked ? "border-brand-300 bg-brand-50" : "border-slate-100 bg-slate-50"
                              } ${selecting ? "cursor-pointer" : ""}`}
                              onClick={selecting ? () => toggleSelected(item.id) : undefined}
                            >
                              <div className="flex items-center gap-2">
                                {selecting ? (
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleSelected(item.id)}
                                    onClick={(event) => event.stopPropagation()}
                                    className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-600"
                                    aria-label={`Select ${item.description}`}
                                  />
                                ) : null}
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm font-medium text-slate-800">{item.description}</p>
                                  <p className="mt-0.5 text-sm text-slate-600">{pricingMoney.format(item.price)}</p>
                                </div>
                                {!selecting ? (
                                  <div className="relative shrink-0" ref={menuOpen ? menuRef : undefined}>
                                    <button
                                      type="button"
                                      onClick={() => setMenuKey(menuOpen ? null : itemMenuKey)}
                                      className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-white hover:text-slate-800"
                                      aria-label={`Options for ${item.description}`}
                                      aria-expanded={menuOpen}
                                      aria-haspopup="menu"
                                    >
                                      <MoreVertical className="h-5 w-5" aria-hidden="true" />
                                    </button>
                                    {menuOpen ? (
                                      <div
                                        role="menu"
                                        className="absolute right-0 z-20 mt-1 w-44 overflow-hidden rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
                                      >
                                        <button
                                          type="button"
                                          role="menuitem"
                                          className="flex w-full px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                                          onClick={() => openEdit(column, item)}
                                        >
                                          Edit
                                        </button>
                                        <button
                                          type="button"
                                          role="menuitem"
                                          className="flex w-full px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                                          onClick={() => startSelect(column, item.id)}
                                        >
                                          Select multiple
                                        </button>
                                        <button
                                          type="button"
                                          role="menuitem"
                                          className="flex w-full px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"
                                          onClick={() => void handleDeleteOne(column, item.id)}
                                        >
                                          Delete
                                        </button>
                                      </div>
                                    ) : null}
                                  </div>
                                ) : null}
                              </div>
                            </li>
                          );
                        })
                      )}
                    </ul>
                  </section>
                );
              })}
            </div>
          </div>
        ) : (
          <p className="text-sm text-slate-500">Items used for day-to-day operations.</p>
        )}
      </div>

      <Modal
        title={editor?.mode === "edit" ? `Edit ${editor.column} item` : editor ? `Add ${editor.column} item` : "Line item"}
        description="Enter a description and price for this catalogue item."
        open={Boolean(editor)}
        onClose={closeEditor}
      >
        <form onSubmit={(event) => void handleSave(event)} className="space-y-3">
          <div>
            <label htmlFor="pricing-description" className="mb-1 block text-sm font-medium text-slate-700">
              Description
            </label>
            <input
              id="pricing-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className={inputClassName}
              autoFocus
              required
            />
          </div>
          <div>
            <label htmlFor="pricing-price" className="mb-1 block text-sm font-medium text-slate-700">
              Price
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate-500" aria-hidden="true">
                $
              </span>
              <input
                id="pricing-price"
                type="text"
                inputMode="decimal"
                value={price}
                onChange={(event) => setPrice(event.target.value)}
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
              onClick={closeEditor}
              className="rounded-md border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-md bg-brand-600 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
            >
              Save
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
