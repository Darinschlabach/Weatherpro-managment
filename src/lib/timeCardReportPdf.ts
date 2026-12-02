import {
  buildWeekRows,
  formatClockTime,
  startOfWeek,
  weekTotals,
  type TimeClockEmployee,
  type WeekDayRow,
} from "@/lib/time-clock";

const PAGE_W = 612;
const PAGE_H = 792;
const MARGIN_X = 36;
const MARGIN_TOP = 36;
const MARGIN_BOTTOM = 40;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const FIRST_PAGE_COUNT = 4;
const LATER_PAGE_COUNT = 5;
const CARD_GAP = 10;

const NAVY = { r: 0.12, g: 0.22, b: 0.37 };
const GOLD = { r: 0.78, g: 0.62, b: 0.18 };
const HEADER_GRAY = { r: 0.93, g: 0.94, b: 0.96 };
const TOTAL_GRAY = { r: 0.9, g: 0.92, b: 0.95 };
const LINE_GRAY = { r: 0.75, g: 0.78, b: 0.82 };
const TEXT_DARK = { r: 0.12, g: 0.16, b: 0.22 };
const TEXT_MUTED = { r: 0.4, g: 0.45, b: 0.5 };

const COMPANY = {
  address1: "6035 W 600 N",
  address2: "Shipshewana, IN 46565",
  phone: "574-304-4587",
};

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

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

function formatHours(ms: number | null) {
  if (ms == null || ms <= 0) return "0.00";
  return (ms / 3_600_000).toFixed(2);
}

function formatShortDate(date: Date) {
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

export function formatTimeCardWeekRange(weekDate: Date) {
  const start = startOfWeek(weekDate);
  const end = new Date(start);
  end.setDate(start.getDate() + 5);
  const startLabel = `${DAY_NAMES[start.getDay()]}, ${MONTH_SHORT[start.getMonth()]} ${start.getDate()}`;
  const endLabel = `${DAY_NAMES[end.getDay()]}, ${MONTH_SHORT[end.getMonth()]} ${end.getDate()}, ${end.getFullYear()}`;
  return `${startLabel} - ${endLabel}`;
}

function paginateEmployees<T>(employees: T[]) {
  if (employees.length === 0) return [[] as T[]];
  const pages: T[][] = [employees.slice(0, FIRST_PAGE_COUNT)];
  for (let index = FIRST_PAGE_COUNT; index < employees.length; index += LATER_PAGE_COUNT) {
    pages.push(employees.slice(index, index + LATER_PAGE_COUNT));
  }
  return pages;
}

/** Uniform card height sized so later pages can fit 5 cards. */
function cardHeight() {
  const usable = PAGE_H - MARGIN_TOP - MARGIN_BOTTOM - 18;
  return (usable - CARD_GAP * (LATER_PAGE_COUNT - 1)) / LATER_PAGE_COUNT;
}

async function loadLogoJpeg() {
  try {
    const response = await fetch("/weatherpro-logo.jpg");
    if (!response.ok) return null;
    const bytes = new Uint8Array(await response.arrayBuffer());
    // Logo asset is cropped to remove the phone strip under INSULATION.
    return { bytes, width: 1024, height: 532 };
  } catch {
    return null;
  }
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

  line(x1: number, y1: number, x2: number, y2: number, color: Rgb, width = 0.5) {
    this.ops.push(
      `q ${width} w ${color.r} ${color.g} ${color.b} RG ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S Q`,
    );
  }

  text(value: string, x: number, y: number, size: number, color: Rgb, bold = false) {
    const font = bold ? "F2" : "F1";
    this.ops.push(
      `q BT /${font} ${size} Tf ${color.r} ${color.g} ${color.b} rg ${x.toFixed(2)} ${y.toFixed(2)} Td (${pdfEscape(value)}) Tj ET Q`,
    );
  }

  textRight(value: string, right: number, y: number, size: number, color: Rgb, bold = false) {
    const width = value.length * size * (bold ? 0.52 : 0.48);
    this.text(value, right - width, y, size, color, bold);
  }

  image(name: string, x: number, y: number, w: number, h: number) {
    this.ops.push(`q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /${name} Do Q`);
  }

  toStream() {
    return encodeUtf8(this.ops.join("\n"));
  }
}

function drawEmployeeCard(
  page: PageContent,
  employee: TimeClockEmployee,
  rows: WeekDayRow[],
  x: number,
  top: number,
  width: number,
  height: number,
) {
  const bottom = top - height;
  const nameBarH = 16;
  const colHeaderH = 13;
  const totalH = 15;
  const tableTop = top - nameBarH;
  const bodyH = height - nameBarH - colHeaderH - totalH;
  const rowH = bodyH / Math.max(rows.length, 1);

  page.strokeRect(x, bottom, width, height, LINE_GRAY, 0.9);
  page.fillRect(x, top - nameBarH, width, nameBarH, NAVY);
  page.text(employee.displayName, x + 8, top - 11.5, 9, { r: 1, g: 1, b: 1 }, true);

  page.fillRect(x, tableTop - colHeaderH, width, colHeaderH, HEADER_GRAY);
  page.text("Date", x + 8, tableTop - 9.5, 7.5, TEXT_MUTED, true);
  page.text("Day", x + 70, tableTop - 9.5, 7.5, TEXT_MUTED, true);
  page.text("Clock In", x + 130, tableTop - 9.5, 7.5, TEXT_MUTED, true);
  page.text("Clock Out", x + 230, tableTop - 9.5, 7.5, TEXT_MUTED, true);
  page.text("Hours", x + width - 52, tableTop - 9.5, 7.5, TEXT_MUTED, true);
  page.line(x, tableTop - colHeaderH, x + width, tableTop - colHeaderH, LINE_GRAY, 0.5);

  const dayStartY = tableTop - colHeaderH;
  rows.forEach((row, index) => {
    const y = dayStartY - rowH * (index + 1);
    const textY = y + rowH / 2 - 2.5;
    page.text(formatShortDate(row.date), x + 8, textY, 8, TEXT_DARK);
    page.text(DAY_NAMES[row.date.getDay()] ?? "", x + 70, textY, 8, TEXT_DARK);
    page.text(formatClockTime(row.clockIn) ?? "-", x + 130, textY, 8, TEXT_DARK);
    page.text(formatClockTime(row.clockOut) ?? "-", x + 230, textY, 8, TEXT_DARK);
    page.text(formatHours(row.totalMs), x + width - 52, textY, 8, TEXT_DARK);
    if (index < rows.length - 1) {
      page.line(x, y, x + width, y, LINE_GRAY, 0.4);
    }
  });

  const totalTop = bottom + totalH;
  page.line(x, totalTop, x + width, totalTop, LINE_GRAY, 0.5);
  page.fillRect(x, bottom, width, totalH, TOTAL_GRAY);
  page.text("Total Hours:", x + 8, bottom + 5, 8, TEXT_DARK, true);
  page.textRight(formatHours(weekTotals(rows).totalMs), x + width - 8, bottom + 5, 9, TEXT_DARK, true);
}

function drawReportHeader(page: PageContent, weekLabel: string, hasLogo: boolean) {
  const top = PAGE_H - MARGIN_TOP;

  // Title top-left, 25% smaller than the previous 30pt heading.
  const titleSize = 22.5;
  page.text("Time Card Report", MARGIN_X, top - 18, titleSize, TEXT_DARK, true);
  page.text(weekLabel, MARGIN_X, top - 33, 8.25, TEXT_MUTED);

  // Brand block (logo | gold divider | address) tucked into the top-right corner (25% larger).
  const logoW = hasLogo ? 102.5 : 0;
  const logoH = hasLogo ? (532 / 1024) * logoW : 35;
  const brandTop = PAGE_H - 16;
  const brandBottom = brandTop - logoH;
  const addressWidth = 125;
  const dividerGap = 7.5;
  const brandRight = PAGE_W - 16;
  const brandWidth = logoW + (hasLogo ? dividerGap * 2 + 1.5 : 0) + addressWidth;
  const brandLeft = brandRight - brandWidth;

  if (hasLogo) {
    page.image("Im1", brandLeft, brandBottom, logoW, logoH);
  }

  const dividerX = brandLeft + logoW + dividerGap;
  page.line(dividerX, brandBottom + 2, dividerX, brandTop - 1, GOLD, 1.5);

  const addressX = dividerX + dividerGap;
  const addressMid = (brandTop + brandBottom) / 2;
  page.text(COMPANY.address1, addressX, addressMid + 7.5, 9.4, TEXT_DARK);
  page.text(COMPANY.address2, addressX, addressMid - 3.5, 9.4, TEXT_DARK);
  page.text(COMPANY.phone, addressX, addressMid - 14.5, 9.4, TEXT_DARK);

  return Math.min(top - 42, brandBottom) - 12;
}

export async function downloadTimeCardReportPdf(employees: TimeClockEmployee[], weekDate: Date) {
  const weekStart = startOfWeek(weekDate);
  const weekLabel = formatTimeCardWeekRange(weekStart);
  const sorted = [...employees].sort((a, b) => a.displayName.localeCompare(b.displayName));
  const pagesEmployees = paginateEmployees(sorted);
  const height = cardHeight();
  const logo = await loadLogoJpeg();

  const builder = new PdfBuilder();
  builder.addObject("<< /Type /Catalog /Pages 2 0 R >>");
  builder.addObject("<< /Type /Pages /Kids [] /Count 0 >>");
  const fontRegular = builder.addObject("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  const fontBold = builder.addObject("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");

  let logoObjectId: number | null = null;
  if (logo) {
    logoObjectId = builder.addStreamObject(
      `/Type /XObject /Subtype /Image /Width ${logo.width} /Height ${logo.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`,
      logo.bytes,
    );
  }

  const pageObjectIds: number[] = [];
  const totalPages = pagesEmployees.length;

  pagesEmployees.forEach((pageEmployees, pageIndex) => {
    const page = new PageContent();
    // Same card size on every page (sized for 5 cards). Page 1 only adds the report header above.
    let cursorTop = PAGE_H - MARGIN_TOP;
    if (pageIndex === 0) {
      cursorTop = drawReportHeader(page, weekLabel, Boolean(logoObjectId));
    }

    if (pageEmployees.length === 0) {
      page.text("No employees on the time clock.", MARGIN_X, cursorTop - 24, 10, TEXT_MUTED);
    }

    pageEmployees.forEach((employee, index) => {
      const rows = buildWeekRows(employee.entries, new Date(), weekStart, {
        isSalary: employee.isSalary,
        clearedDateKeys: employee.salaryClearedDates,
      });
      const top = cursorTop - index * (height + CARD_GAP);
      drawEmployeeCard(page, employee, rows, MARGIN_X, top, CONTENT_W, height);
    });

    page.textRight(`Page ${pageIndex + 1} of ${totalPages}`, PAGE_W - MARGIN_X, 18, 8, TEXT_MUTED);

    const contentId = builder.addStreamObject("", page.toStream());
    const xobject = logoObjectId ? `\n/XObject << /Im1 ${logoObjectId} 0 R >>` : "";
    const pageId = builder.addObject(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 ${fontRegular} 0 R /F2 ${fontBold} 0 R >>${xobject} >> /Contents ${contentId} 0 R >>`,
    );
    pageObjectIds.push(pageId);
  });

  const kids = pageObjectIds.map((id) => `${id} 0 R`).join(" ");
  builder.setObject(2, `<< /Type /Pages /Kids [${kids}] /Count ${pageObjectIds.length} >>`);

  const pdfBytes = builder.build();
  const blob = new Blob([pdfBytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  const key = `${weekStart.getFullYear()}-${String(weekStart.getMonth() + 1).padStart(2, "0")}-${String(weekStart.getDate()).padStart(2, "0")}`;
  link.download = `time-card-report-${key}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
