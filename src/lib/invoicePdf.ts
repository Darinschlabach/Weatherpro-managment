import { lineAmount, type InvoiceBillingLineItem } from "@/lib/invoiceBilling";
import type { InvoiceCredit } from "@/lib/invoiceCredits";
import type { InvoicePayment } from "@/lib/invoicePayments";

const PAGE_W = 612;
const PAGE_H = 792;
const MARGIN_X = 40;
const MARGIN_TOP = 18; // was 36; raised header (logo/info/line) by 1/4"
const MARGIN_BOTTOM = 36;

const NAVY = { r: 0.06, g: 0.16, b: 0.3 };
const TEXT_DARK = { r: 0.15, g: 0.18, b: 0.22 };
const TEXT_MUTED = { r: 0.4, g: 0.45, b: 0.5 };
const LINE = { r: 0.78, g: 0.8, b: 0.84 };
const ROW_ALT = { r: 0.97, g: 0.98, b: 0.99 };
const WHITE = { r: 1, g: 1, b: 1 };

const COMPANY = {
  address: "6035 W 600 N, Shipshewana, IN 46565",
  email: "adrian@weatherproinsulation.com",
  phone: "574-304-4587",
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

type Rgb = { r: number; g: number; b: number };

function encodeUtf8(text: string) {
  return new TextEncoder().encode(text);
}

function concatBytes(chunks: Uint8Array[]) {
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

function pdfEscape(text: string) {
  return text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

function formatDisplayDate(isoDate: string) {
  if (!isoDate) return "—";
  const [year, month, day] = isoDate.split("-").map(Number);
  if (!year || !month || !day) return isoDate;
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

// Adobe Core-14 AFM advance widths (1/1000 em) for Helvetica / Helvetica-Bold.
const HELVETICA_WIDTHS: Record<string, number> = {
  " ": 278, "!": 278, '"': 355, "#": 556, $: 556, "%": 889, "&": 667, "'": 191,
  "(": 333, ")": 333, "*": 389, "+": 584, ",": 278, "-": 333, ".": 278, "/": 278,
  "0": 556, "1": 556, "2": 556, "3": 556, "4": 556, "5": 556, "6": 556, "7": 556,
  "8": 556, "9": 556, ":": 278, ";": 278, "<": 584, "=": 584, ">": 584, "?": 556,
  "@": 1015, A: 667, B: 667, C: 722, D: 722, E: 667, F: 611, G: 778, H: 722, I: 278,
  J: 500, K: 667, L: 556, M: 833, N: 722, O: 778, P: 667, Q: 778, R: 722, S: 667,
  T: 611, U: 722, V: 667, W: 944, X: 667, Y: 667, Z: 611, "[": 278, "\\": 278, "]": 278,
  "^": 469, _: 556, "`": 333, a: 556, b: 556, c: 500, d: 556, e: 556, f: 278, g: 556,
  h: 556, i: 222, j: 222, k: 500, l: 222, m: 833, n: 556, o: 556, p: 556, q: 556,
  r: 333, s: 500, t: 278, u: 556, v: 500, w: 722, x: 500, y: 500, z: 500, "{": 334,
  "|": 260, "}": 334, "~": 584,
};

const HELVETICA_BOLD_WIDTHS: Record<string, number> = {
  " ": 278, "!": 333, '"': 474, "#": 556, $: 556, "%": 889, "&": 722, "'": 238,
  "(": 333, ")": 333, "*": 389, "+": 584, ",": 278, "-": 333, ".": 278, "/": 278,
  "0": 556, "1": 556, "2": 556, "3": 556, "4": 556, "5": 556, "6": 556, "7": 556,
  "8": 556, "9": 556, ":": 333, ";": 333, "<": 584, "=": 584, ">": 584, "?": 611,
  "@": 975, A: 722, B: 722, C: 722, D: 722, E: 667, F: 611, G: 778, H: 722, I: 278,
  J: 556, K: 722, L: 611, M: 833, N: 722, O: 778, P: 667, Q: 778, R: 722, S: 667,
  T: 611, U: 722, V: 667, W: 944, X: 667, Y: 667, Z: 611, "[": 333, "\\": 278, "]": 333,
  "^": 584, _: 556, "`": 333, a: 556, b: 611, c: 556, d: 611, e: 556, f: 333, g: 611,
  h: 611, i: 278, j: 278, k: 556, l: 278, m: 889, n: 611, o: 611, p: 611, q: 611,
  r: 389, s: 556, t: 333, u: 611, v: 556, w: 778, x: 556, y: 556, z: 500, "{": 389,
  "|": 280, "}": 389, "~": 584,
};

function estimateTextWidth(value: string, size: number, bold = false) {
  const table = bold ? HELVETICA_BOLD_WIDTHS : HELVETICA_WIDTHS;
  let units = 0;
  for (const char of value) {
    units += table[char] ?? (bold ? 600 : 556);
  }
  return (units * size) / 1000;
}

class PdfBuilder {
  private objects: (Uint8Array | string)[] = [];

  addObject(content: Uint8Array | string) {
    this.objects.push(content);
    return this.objects.length;
  }

  setObject(id: number, content: Uint8Array | string) {
    this.objects[id - 1] = content;
  }

  addStreamObject(dictWithoutLength: string, stream: Uint8Array) {
    const header = encodeUtf8(`<< ${dictWithoutLength} /Length ${stream.length} >>\nstream\n`);
    const footer = encodeUtf8("\nendstream");
    return this.addObject(concatBytes([header, stream, footer]));
  }

  build() {
    const chunks: Uint8Array[] = [encodeUtf8("%PDF-1.4\n")];
    const offsets = [0];

    for (let index = 0; index < this.objects.length; index += 1) {
      offsets.push(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
      const body = this.objects[index];
      chunks.push(encodeUtf8(`${index + 1} 0 obj\n`));
      chunks.push(typeof body === "string" ? encodeUtf8(body) : body);
      chunks.push(encodeUtf8("\nendobj\n"));
    }

    const xrefAt = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
    let xref = `xref\n0 ${this.objects.length + 1}\n`;
    xref += "0000000000 65535 f \n";
    for (let index = 1; index < offsets.length; index += 1) {
      xref += `${String(offsets[index]).padStart(10, "0")} 00000 n \n`;
    }
    xref += `trailer\n<< /Size ${this.objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF`;
    chunks.push(encodeUtf8(xref));
    return concatBytes(chunks);
  }
}

class PageContent {
  private ops: string[] = [];

  fillRect(x: number, y: number, w: number, h: number, color: Rgb) {
    this.ops.push(`q ${color.r} ${color.g} ${color.b} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f Q`);
  }

  strokeRect(x: number, y: number, w: number, h: number, color: Rgb, width = 0.8) {
    this.ops.push(
      `q ${width} w ${color.r} ${color.g} ${color.b} RG ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S Q`,
    );
  }

  line(x1: number, y1: number, x2: number, y2: number, color: Rgb, width = 0.6) {
    this.ops.push(
      `q ${width} w ${color.r} ${color.g} ${color.b} RG ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S Q`,
    );
  }

  text(value: string, x: number, y: number, size: number, color: Rgb, bold = false, serif = false) {
    const font = serif ? "F3" : bold ? "F2" : "F1";
    this.ops.push(
      `q BT /${font} ${size} Tf ${color.r} ${color.g} ${color.b} rg ${x.toFixed(2)} ${y.toFixed(2)} Td (${pdfEscape(value)}) Tj ET Q`,
    );
  }

  textRight(value: string, right: number, y: number, size: number, color: Rgb, bold = false, serif = false) {
    this.text(value, right - estimateTextWidth(value, size, bold || serif), y, size, color, bold, serif);
  }

  textCenter(value: string, center: number, y: number, size: number, color: Rgb, bold = false, serif = false) {
    this.text(value, center - estimateTextWidth(value, size, bold || serif) / 2, y, size, color, bold, serif);
  }

  image(name: string, x: number, y: number, w: number, h: number) {
    this.ops.push(`q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /${name} Do Q`);
  }

  toStream() {
    return encodeUtf8(this.ops.join("\n"));
  }
}

async function loadLogoJpeg() {
  try {
    const response = await fetch("/weatherpro-invoice-logo.jpg");
    if (!response.ok) return null;
    const bytes = new Uint8Array(await response.arrayBuffer());
    return { bytes, width: 1024, height: 524 };
  } catch {
    return null;
  }
}

export type InvoicePdfInput = {
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  customer: string;
  customerPhone?: string;
  customerEmail?: string;
  projectName: string;
  projectLocation?: string;
  jobType?: string;
  poNumber?: string;
  lineItems: InvoiceBillingLineItem[];
  payments: InvoicePayment[];
  credits: InvoiceCredit[];
  subtotal: number;
  tax: number;
  total: number;
  paymentsApplied: number;
  balanceDue: number;
};

export async function downloadInvoicePdf(input: InvoicePdfInput) {
  const builder = new PdfBuilder();
  builder.addObject("<< /Type /Catalog /Pages 2 0 R >>");
  builder.addObject("<< /Type /Pages /Kids [] /Count 0 >>");
  const fontRegular = builder.addObject("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  const fontBold = builder.addObject("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");
  const fontSerifBold = builder.addObject("<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold >>");

  const logo = await loadLogoJpeg();
  let logoObjectId: number | null = null;
  if (logo) {
    logoObjectId = builder.addStreamObject(
      `/Type /XObject /Subtype /Image /Width ${logo.width} /Height ${logo.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`,
      logo.bytes,
    );
  }

  const page = new PageContent();
  const right = PAGE_W - MARGIN_X;
  let y = PAGE_H - MARGIN_TOP;

  // Header: logo top-left, INVOICE + meta top-right (aligned as a block).
  const logoW = 150;
  const logoH = logo ? (logoW * logo.height) / logo.width : 0;
  const logoShiftDown = 0.1254 * 72; // ~9pt
  const logoTop = y - logoShiftDown;
  if (logoObjectId) {
    page.image("Im1", MARGIN_X, logoTop - logoH, logoW, logoH);
  }

  const metaWidth = 150;
  const metaLeft = right - metaWidth;
  const invoiceTitleSize = 28;
  // Shift the INVOICE block down ~0.375" from the page header top (not the shifted logo).
  const invoiceBaseline = y - 27 - invoiceTitleSize * 0.78;
  page.text("INVOICE", metaLeft, invoiceBaseline, invoiceTitleSize, NAVY, true, true);

  const metaTop = invoiceBaseline - 18;
  const metaRows: Array<[string, string]> = [
    ["Invoice #", input.invoiceNumber || "—"],
    ["Date", formatDisplayDate(input.invoiceDate)],
    ["Due Date", formatDisplayDate(input.dueDate)],
  ];
  metaRows.forEach(([label, value], index) => {
    const rowY = metaTop - index * 16;
    page.text(label, metaLeft, rowY, 9, TEXT_MUTED);
    page.textRight(value, right, rowY, 9, TEXT_DARK, true);
    page.line(metaLeft, rowY - 3, right, rowY - 3, LINE, 0.5);
  });

  // Company details under logo.
  let infoY = (logoObjectId ? logoTop - logoH : logoTop) - 14;
  const addressWidth = estimateTextWidth(COMPANY.address, 9);
  const addressCenter = MARGIN_X + addressWidth / 2;
  page.text(COMPANY.address, MARGIN_X, infoY, 9, TEXT_MUTED);
  infoY -= 12;
  page.textCenter(COMPANY.email, addressCenter, infoY, 9, TEXT_MUTED);
  infoY -= 12;
  page.textCenter(COMPANY.phone, addressCenter, infoY, 9, TEXT_MUTED);

  y = Math.min(infoY, metaTop - metaRows.length * 16) - 18;
  page.line(MARGIN_X, y, right, y, LINE, 1);
  y -= 22;

  // Bill to / Project information
  const colGap = 28;
  const colW = (right - MARGIN_X - colGap) / 2;
  const leftCol = MARGIN_X;
  const rightCol = MARGIN_X + colW + colGap;

  page.text("BILL TO", leftCol, y, 10, NAVY, true);
  page.text("PROJECT INFORMATION", rightCol, y, 10, NAVY, true);
  y -= 14;

  const billLines = [
    input.customer || "—",
    input.customerPhone || "—",
    input.customerEmail || "—",
  ];
  const projectLines = [
    `Project Name: ${input.projectName || "—"}`,
    `Location: ${input.projectLocation || "—"}`,
    `Job Type: ${input.jobType || "Spray Foam / Insulation"}`,
    `PO Number: ${input.poNumber || "—"}`,
  ];

  const blockStart = y;
  billLines.forEach((line, index) => {
    page.text(line, leftCol, blockStart - index * 13, index === 0 ? 11 : 9, index === 0 ? TEXT_DARK : TEXT_MUTED, index === 0);
  });
  projectLines.forEach((line, index) => {
    page.text(line, rightCol, blockStart - index * 13, 9, TEXT_DARK);
  });

  y = blockStart - Math.max(billLines.length, projectLines.length) * 13 - 18;

  // Line items table — extend down to 0.125" above the bottom panels.
  const tableLeft = MARGIN_X;
  const tableRight = right;
  const tableWidth = tableRight - tableLeft;
  const qtyW = 48;
  const totalW = 90;
  const headerH = 22;
  const rowH = 20;
  const panelTopInset = 0.125 * 72; // 9pt gap between table and bottom sections
  const minPanelH = 135;
  const tableBottomTarget = MARGIN_BOTTOM + minPanelH + panelTopInset;

  page.fillRect(tableLeft, y - headerH, tableWidth, headerH, NAVY);
  page.textCenter("QTY", tableLeft + qtyW / 2, y - 15, 9, WHITE, true);
  page.text("DESCRIPTION", tableLeft + qtyW + 10, y - 15, 9, WHITE, true);
  page.textCenter("TOTAL", tableRight - totalW / 2, y - 15, 9, WHITE, true);
  y -= headerH;

  const visibleItems = input.lineItems.filter((item) => item.description.trim() && item.qty !== null && item.qty > 0);
  const maxRows = Math.max(8, Math.floor((y - tableBottomTarget) / rowH));
  const rowsToDraw = Math.max(visibleItems.length, maxRows);

  for (let index = 0; index < rowsToDraw; index += 1) {
    const rowBottom = y - rowH;
    if (index % 2 === 1) {
      page.fillRect(tableLeft, rowBottom, tableWidth, rowH, ROW_ALT);
    }
    page.line(tableLeft, rowBottom, tableRight, rowBottom, LINE, 0.4);

    const item = visibleItems[index];
    if (item) {
      const amount = lineAmount(item);
      page.textCenter(String(item.qty ?? ""), tableLeft + qtyW / 2, rowBottom + 6, 9, TEXT_DARK);
      page.text(item.description, tableLeft + qtyW + 10, rowBottom + 6, 9, TEXT_DARK);
      page.textCenter(money.format(amount), tableRight - totalW / 2, rowBottom + 6, 9, TEXT_DARK);
    }
    y = rowBottom;
  }

  page.line(tableLeft + qtyW, y, tableLeft + qtyW, y + rowsToDraw * rowH + headerH, LINE, 0.5);
  page.line(tableRight - totalW, y, tableRight - totalW, y + rowsToDraw * rowH + headerH, LINE, 0.5);
  page.strokeRect(tableLeft, y, tableWidth, rowsToDraw * rowH + headerH, LINE, 0.8);

  // Bottom panels sit 0.125" under the table and stretch to page bottom.
  const panelGap = 0.125 * 72; // 9pt between payments and totals panels
  const panelW = (tableWidth - panelGap) / 2;
  const panelTop = y - panelTopInset;
  const panelBottom = MARGIN_BOTTOM;
  const panelH = Math.max(1, panelTop - panelBottom);

  // Payments / credits panel
  page.strokeRect(tableLeft, panelBottom, panelW, panelH, LINE, 0.9);
  page.text("PAYMENTS/CREDITS APPLIED", tableLeft + 10, panelTop - 16, 9, NAVY, true);

  const payPad = 10;
  const payInnerLeft = tableLeft + payPad;
  const payInnerRight = tableLeft + panelW - payPad;
  const payColW = (payInnerRight - payInnerLeft) / 4;
  const payCols = {
    date: payInnerLeft,
    method: payInnerLeft + payColW,
    reference: payInnerLeft + payColW * 2,
    amountRight: payInnerRight,
  };

  page.text("DATE", payCols.date, panelTop - 34, 8, TEXT_MUTED, true);
  page.text("METHOD", payCols.method, panelTop - 34, 8, TEXT_MUTED, true);
  page.text("REFERENCE", payCols.reference, panelTop - 34, 8, TEXT_MUTED, true);
  page.textRight("AMOUNT", payCols.amountRight, panelTop - 34, 8, TEXT_MUTED, true);
  page.line(payInnerLeft, panelTop - 38, payInnerRight, panelTop - 38, LINE, 0.5);

  const appliedRows = [
    ...input.payments.map((payment) => ({
      date: formatDisplayDate(payment.date),
      method: payment.method,
      reference: payment.reference || "—",
      amount: payment.amount,
    })),
    ...input.credits.map((credit) => ({
      date: formatDisplayDate(credit.date),
      method: credit.method,
      reference: credit.reference || "—",
      amount: credit.amount,
    })),
  ];

  if (appliedRows.length === 0) {
    page.text("No payments or credits applied.", payInnerLeft, panelTop - 56, 9, TEXT_MUTED);
  } else {
    appliedRows.slice(0, 4).forEach((row, index) => {
      const rowY = panelTop - 56 - index * 14;
      page.text(row.date, payCols.date, rowY, 8, TEXT_DARK);
      page.text(row.method, payCols.method, rowY, 8, TEXT_DARK);
      page.text(row.reference, payCols.reference, rowY, 8, TEXT_DARK);
      page.textRight(money.format(row.amount), payCols.amountRight, rowY, 8, TEXT_DARK);
    });
  }

  // Totals panel
  const totalsLeft = tableLeft + panelW + panelGap;
  page.strokeRect(totalsLeft, panelBottom, panelW, panelH, LINE, 0.9);
  const totals: Array<[string, string, boolean?]> = [
    ["SUBTOTAL", money.format(roundMoney(input.subtotal))],
    ["SALES TAX", money.format(roundMoney(input.tax))],
    ["TOTAL", money.format(roundMoney(input.total))],
    ["PAYMENTS/CREDITS", money.format(roundMoney(input.paymentsApplied))],
  ];

  const balanceH = 27; // 36pt − 0.125" (9pt)
  const balanceFontSize = 15;
  // Use the full white area above BALANCE DUE; four equal bands, three dividers.
  const totalsAreaTop = panelTop;
  const totalsAreaBottom = panelBottom + balanceH;
  const totalsStep = (totalsAreaTop - totalsAreaBottom) / totals.length;
  const totalsFontSize = 9;
  const totalsBaselineOffset = totalsFontSize * 0.35; // optical vertical center
  const totalsLineLeft = totalsLeft;
  const totalsLineRight = totalsLeft + panelW;
  // Align with the line-items TOTAL column rule above.
  const amountColX = tableRight - totalW;
  const amountColCenter = (amountColX + totalsLineRight) / 2;

  // Vertical rule separating labels from amounts through the white totals area.
  page.line(amountColX, totalsAreaBottom, amountColX, panelTop, LINE, 0.5);

  totals.forEach(([label, value, strong], index) => {
    const bandCenter = totalsAreaTop - index * totalsStep - totalsStep / 2;
    const rowY = bandCenter - totalsBaselineOffset;
    page.text(label, totalsLeft + 12, rowY, totalsFontSize, TEXT_DARK, Boolean(strong));
    page.textCenter(value, amountColCenter, rowY, totalsFontSize, TEXT_DARK, Boolean(strong));
    if (index < totals.length - 1) {
      const lineY = totalsAreaTop - (index + 1) * totalsStep;
      page.line(totalsLineLeft, lineY, totalsLineRight, lineY, LINE, 0.5);
    }
  });

  page.fillRect(totalsLeft, panelBottom, panelW, balanceH, NAVY);
  const balanceTextY = panelBottom + (balanceH - balanceFontSize * 0.72) / 2;
  page.text("BALANCE DUE", totalsLeft + 12, balanceTextY, balanceFontSize, WHITE, true);
  page.textCenter(
    money.format(roundMoney(input.balanceDue)),
    amountColCenter,
    balanceTextY,
    balanceFontSize,
    WHITE,
    true,
  );

  const contentId = builder.addStreamObject("", page.toStream());
  const xobject = logoObjectId ? `\n/XObject << /Im1 ${logoObjectId} 0 R >>` : "";
  const pageId = builder.addObject(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 ${fontRegular} 0 R /F2 ${fontBold} 0 R /F3 ${fontSerifBold} 0 R >>${xobject} >> /Contents ${contentId} 0 R >>`,
  );
  builder.setObject(2, `<< /Type /Pages /Kids [${pageId} 0 R] /Count 1 >>`);

  const pdfBytes = builder.build();
  const blob = new Blob([pdfBytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${input.invoiceNumber || "invoice"}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
