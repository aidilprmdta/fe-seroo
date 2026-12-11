// Generator file laporan tanpa dependency eksternal:
// - PDF: PDF 1.4 sederhana (Helvetica, multi-page)
// - XLSX: zip STORE berisi workbook XML (4 sheet)
// Semua data berasal dari DTO report backend.

function asciiBytes(text) {
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) {
    out[i] = text.charCodeAt(i) & 0xff;
  }
  return out;
}

function sanitizeAscii(value) {
  return String(value ?? '')
    .replace(/[^\x20-\x7E]/g, '?')
    .slice(0, 110);
}

function pdfEscape(value) {
  return sanitizeAscii(value)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function money(value) {
  const number = Number(value || 0);
  return Number.isFinite(number) ? number.toLocaleString('id-ID') : '0';
}

export function buildReportLines(report, periodLabel, outletLabel) {
  const summary = report?.summary || {};
  const payment = report?.paymentSummary || {};
  const products = Array.isArray(report?.productSales) ? report.productSales : [];
  const categories = Array.isArray(report?.expenseSummary?.categories)
    ? report.expenseSummary.categories
    : [];

  const lines = [
    'LAPORAN PENJUALAN & KEUANGAN',
    'TEH TARIK SEROO',
    `Outlet: ${outletLabel || '-'}`,
    `Periode: ${periodLabel}`,
    `Tipe: ${report?.period?.type || '-'}`,
    `Zona waktu: ${report?.period?.timezone || '-'}`,
    '',
    `Total Pendapatan: Rp ${money(summary.totalIncome)}`,
    `Total Pengeluaran: Rp ${money(summary.totalExpense)}`,
    `Rekap arus kas berdasarkan data: Rp ${money(summary.netBalance)}`,
    `Jumlah Transaksi: ${summary.transactionCount ?? 0}`,
    `Jumlah Pengeluaran: ${summary.expenseCount ?? 0}`,
    '',
    'RINCIAN PEMBAYARAN',
    `CASH : ${payment.cash?.count ?? 0} trx - Rp ${money(payment.cash?.total)}`,
    `QRIS : ${payment.qris?.count ?? 0} trx - Rp ${money(payment.qris?.total)}`,
    `  Terverifikasi: ${payment.qris?.recorded?.count ?? 0} trx - Rp ${money(payment.qris?.recorded?.total)}`,
    `  Menunggu rekonsiliasi: ${payment.qris?.pendingReconciliation?.count ?? 0} trx - Rp ${money(payment.qris?.pendingReconciliation?.total)}`,
    '',
    'PENJUALAN PRODUK',
  ];

  if (products.length === 0) {
    lines.push('Tidak ada penjualan pada periode ini.');
  } else {
    products.forEach((item) => {
      lines.push(
        `${item.productName || '-'} ${item.variantName || ''} | ${item.quantity ?? 0} pcs | Rp ${money(item.total)}`,
      );
    });
  }

  lines.push('', 'PENGELUARAN PER KATEGORI');
  if (categories.length === 0) {
    lines.push('Tidak ada pengeluaran pada periode ini.');
  } else {
    categories.forEach((item) => {
      lines.push(
        `${item.categoryName || '-'} | ${item.count ?? 0} trx | Rp ${money(item.total)}`,
      );
    });
  }

  return lines;
}

// --- PDF: laporan berstruktur (judul, seksi, tabel, footer halaman) ---
const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const PAGE_MARGIN = 42;
const PAGE_BOTTOM = 62;
const COL_QTY_RIGHT = PAGE_WIDTH - PAGE_MARGIN - 96;

// Lebar rata-rata glyph Helvetica; cukup akurat untuk rata kanan nominal.
function approxTextWidth(size, value, bold = false) {
  return sanitizeAscii(value).length * size * (bold ? 0.55 : 0.52);
}

function pdfText(x, y, size, bold, value, muted = false) {
  const color = muted ? "q 0.45 0.45 0.45 rg " : "";
  const restore = muted ? " Q" : "";
  const font = bold ? "F2" : "F1";
  return `${color}BT /${font} ${size} Tf 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(
    2,
  )} Tm (${pdfEscape(value)}) Tj ET${restore}`;
}

function pdfRule(x1, y, x2, weight = 0.6) {
  return `q ${weight} w 0.72 G ${x1} ${y.toFixed(2)} m ${x2} ${y.toFixed(
    2,
  )} l S Q`;
}

function truncateLabel(value, max = 68) {
  const text = sanitizeAscii(value);
  return text.length > max ? `${text.slice(0, max - 2)}..` : text;
}

// Normalisasi DTO report menjadi struktur yang dipakai PDF & Excel.
export function buildReportData(report, periodLabel, outletLabel) {
  const summary = report?.summary || {};
  const payment = report?.paymentSummary || {};
  const products = Array.isArray(report?.productSales) ? report.productSales : [];
  const categories = Array.isArray(report?.expenseSummary?.categories)
    ? report.expenseSummary.categories
    : [];

  return {
    meta: {
      outlet: outletLabel || "-",
      period: periodLabel || "-",
      type: report?.period?.type || "-",
      timezone: report?.period?.timezone || "-",
    },
    summary: {
      totalIncome: number(summary.totalIncome),
      totalExpense: number(summary.totalExpense),
      netBalance: number(summary.netBalance),
      transactionCount: number(summary.transactionCount),
      expenseCount: number(summary.expenseCount),
    },
    methods: [
      {
        label: "CASH",
        count: number(payment.cash?.count),
        total: number(payment.cash?.total),
      },
      {
        label: "QRIS",
        count: number(payment.qris?.count),
        total: number(payment.qris?.total),
      },
      {
        label: "ShopeeFood In-App",
        count: number(payment.shopeeFood?.inApp?.count),
        total: number(payment.shopeeFood?.inApp?.total),
      },
      {
        label: "ShopeeFood COD",
        count: number(payment.shopeeFood?.cod?.count),
        total: number(payment.shopeeFood?.cod?.total),
      },
    ],
    qrisBreakdown: [
      {
        label: "QRIS terverifikasi",
        count: number(payment.qris?.recorded?.count),
        total: number(payment.qris?.recorded?.total),
      },
      {
        label: "QRIS menunggu rekonsiliasi",
        count: number(payment.qris?.pendingReconciliation?.count),
        total: number(payment.qris?.pendingReconciliation?.total),
      },
    ],
    products: products.map((item) => ({
      productName: truncateLabel(item.productName || "-", 46),
      variantName: item.variantName || "",
      name: truncateLabel(
        `${item.productName || "-"}${item.variantName ? ` · ${item.variantName}` : ""}`,
      ),
      quantity: number(item.quantity),
      addOnQuantity: number(item.addOnQuantity),
      total: number(item.total),
    })),
    categories: categories.map((item) => ({
      name: truncateLabel(item.categoryName || "Lain-lain", 40),
      count: number(item.count),
      total: number(item.total),
    })),
  };
}

export function createReportPdf(report, periodLabel, outletLabel) {
  const data = buildReportData(report, periodLabel, outletLabel);
  const right = PAGE_WIDTH - PAGE_MARGIN;
  const pages = [];
  let ops = [];
  let y = PAGE_HEIGHT - PAGE_MARGIN;

  const flushPage = () => {
    pages.push(ops);
    ops = [];
    y = PAGE_HEIGHT - PAGE_MARGIN;
  };
  const ensure = (height) => {
    if (y - height < PAGE_BOTTOM) flushPage();
  };
  const textLine = (value, { size = 10, bold = false, muted = false, gap = 14 } = {}) => {
    ensure(gap);
    ops.push(pdfText(PAGE_MARGIN, y, size, bold, value, muted));
    y -= gap;
  };
  const kv = (label, value, { size = 10, boldValue = true } = {}) => {
    ensure(15);
    ops.push(pdfText(PAGE_MARGIN, y, size, false, label));
    ops.push(
      pdfText(right - approxTextWidth(size, value, boldValue), y, size, boldValue, value),
    );
    y -= 14;
  };
  const section = (label) => {
    ensure(36);
    y -= 8;
    ops.push(pdfText(PAGE_MARGIN, y, 10.5, true, label));
    y -= 6;
    ops.push(pdfRule(PAGE_MARGIN, y, right));
    y -= 14;
  };
  const tableHead = (columns) => {
    ensure(18);
    columns.forEach(([label, edge, alignRight]) => {
      const x = alignRight ? edge - approxTextWidth(9, label, true) : edge;
      ops.push(pdfText(x, y, 9, true, label));
    });
    y -= 4;
    ops.push(pdfRule(PAGE_MARGIN, y, right, 0.4));
    y -= 12;
  };
  const tableRow = (columns, { size = 9.5 } = {}) => {
    ensure(14);
    columns.forEach(([value, edge, alignRight]) => {
      const x = alignRight ? edge - approxTextWidth(size, value) : edge;
      ops.push(pdfText(x, y, size, false, value));
    });
    y -= 13;
  };

  y -= 10;
  ops.push(pdfText(PAGE_MARGIN, y, 16, true, "LAPORAN PENJUALAN & KEUANGAN"));
  y -= 16;
  ops.push(pdfText(PAGE_MARGIN, y, 10.5, false, "Teh Tarik Seroo", true));
  y -= 14;
  ops.push(pdfText(PAGE_MARGIN, y, 9, false, `Outlet: ${data.meta.outlet}`, true));
  y -= 12;
  ops.push(
    pdfText(
      PAGE_MARGIN,
      y,
      9,
      false,
      `Periode: ${data.meta.period} | Tipe: ${data.meta.type} | Zona waktu: ${data.meta.timezone}`,
      true,
    ),
  );
  y -= 10;
  ops.push(pdfRule(PAGE_MARGIN, y, right, 1));

  section("RINGKASAN KEUANGAN");
  kv("Total pendapatan", `Rp ${money(data.summary.totalIncome)}`);
  kv("Total pengeluaran", `Rp ${money(data.summary.totalExpense)}`);
  kv("Rekap arus kas berdasarkan data", `Rp ${money(data.summary.netBalance)}`);
  kv("Jumlah transaksi selesai", String(data.summary.transactionCount), {
    boldValue: false,
  });
  kv("Jumlah pengeluaran", String(data.summary.expenseCount), { boldValue: false });

  section("RINCIAN PEMBAYARAN");
  tableHead([
    ["Metode", PAGE_MARGIN, false],
    ["Transaksi", COL_QTY_RIGHT, true],
    ["Total", right, true],
  ]);
  data.methods.forEach((method) => {
    tableRow([
      [method.label, PAGE_MARGIN, false],
      [String(method.count), COL_QTY_RIGHT, true],
      [`Rp ${money(method.total)}`, right, true],
    ]);
  });
  data.qrisBreakdown.forEach((item) => {
    textLine(`   ${item.label}: ${item.count} trx | Rp ${money(item.total)}`, {
      size: 8.5,
      muted: true,
      gap: 12,
    });
  });

  section("PENJUALAN PRODUK");
  if (data.products.length === 0) {
    textLine("Tidak ada penjualan pada periode ini.", { muted: true });
  } else {
    tableHead([
      ["Produk", PAGE_MARGIN, false],
      ["Qty", COL_QTY_RIGHT, true],
      ["Total", right, true],
    ]);
    data.products.forEach((item) => {
      tableRow([
        [
          `${item.productName}${item.variantName ? ` (${item.variantName})` : ""}`,
          PAGE_MARGIN,
          false,
        ],
        [String(item.quantity), COL_QTY_RIGHT, true],
        [`Rp ${money(item.total)}`, right, true],
      ]);
    });
    ensure(18);
    ops.push(pdfRule(PAGE_MARGIN, y + 3, right, 0.4));
    kv(
      "Total unit terjual",
      String(data.products.reduce((sum, item) => sum + item.quantity, 0)),
    );
  }

  section("PENGELUARAN PER KATEGORI");
  if (data.categories.length === 0) {
    textLine("Tidak ada pengeluaran pada periode ini.", { muted: true });
  } else {
    tableHead([
      ["Kategori", PAGE_MARGIN, false],
      ["Transaksi", COL_QTY_RIGHT, true],
      ["Total", right, true],
    ]);
    data.categories.forEach((item) => {
      tableRow([
        [item.name, PAGE_MARGIN, false],
        [String(item.count), COL_QTY_RIGHT, true],
        [`Rp ${money(item.total)}`, right, true],
      ]);
    });
    ensure(18);
    kv("Total pengeluaran", `Rp ${money(data.summary.totalExpense)}`);
  }

  if (ops.length > 0) pages.push(ops);
  if (pages.length === 0) pages.push([]);

  pages.forEach((pageOps, index) => {
    pageOps.push(pdfRule(PAGE_MARGIN, PAGE_BOTTOM - 18, right, 0.4));
    pageOps.push(
      pdfText(
        PAGE_MARGIN,
        PAGE_BOTTOM - 28,
        8,
        false,
        `Seroo | ${data.meta.period} | Halaman ${index + 1} dari ${pages.length}`,
        true,
      ),
    );
  });

  const objects = new Array(4 + pages.length * 2 + 1);
  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[2] =
    `<< /Type /Pages /Kids [${pages
      .map((_, index) => `${5 + index * 2} 0 R`)
      .join(" ")}] /Count ${pages.length} >>`;
  objects[3] =
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  objects[4] =
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";

  pages.forEach((pageOps, index) => {
    const pageObject = 5 + index * 2;
    const contentObject = pageObject + 1;
    objects[pageObject] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] ` +
      `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObject} 0 R >>`;
    const stream = pageOps.join("\n");
    objects[contentObject] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  });

  let output = "%PDF-1.4\n";
  const offsets = new Array(objects.length);
  for (let index = 1; index < objects.length; index += 1) {
    offsets[index] = output.length;
    output += `${index} 0 obj\n${objects[index]}\nendobj\n`;
  }

  const xrefPosition = output.length;
  output += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let index = 1; index < objects.length; index += 1) {
    output += `${String(offsets[index]).padStart(10, '0')} 00000 n \n`;
  }
  output += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\n`;
  output += `startxref\n${xrefPosition}\n%%EOF\n`;

  return asciiBytes(output);
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let value = n;
    for (let k = 0; k < 8; k += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    table[n] = value >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function zipStore(files) {
  const encoder = new TextEncoder();
  const locals = [];
  const centrals = [];
  let offset = 0;

  files.forEach((file) => {
    const nameBytes = encoder.encode(file.name);
    const data = file.data;
    const checksum = crc32(data);

    const local = new Uint8Array(30 + nameBytes.length + data.length);
    const localView = new DataView(local.buffer);
    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true);
    localView.setUint16(6, 0x0800, true);
    localView.setUint16(8, 0, true);
    localView.setUint16(10, 0, true);
    localView.setUint16(12, 0, true);
    localView.setUint32(14, checksum, true);
    localView.setUint32(18, data.length, true);
    localView.setUint32(22, data.length, true);
    localView.setUint16(26, nameBytes.length, true);
    localView.setUint16(28, 0, true);
    local.set(nameBytes, 30);
    local.set(data, 30 + nameBytes.length);

    const central = new Uint8Array(46 + nameBytes.length);
    const centralView = new DataView(central.buffer);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint16(8, 0x0800, true);
    centralView.setUint16(10, 0, true);
    centralView.setUint16(12, 0, true);
    centralView.setUint16(14, 0, true);
    centralView.setUint32(16, checksum, true);
    centralView.setUint32(20, data.length, true);
    centralView.setUint32(24, data.length, true);
    centralView.setUint16(28, nameBytes.length, true);
    centralView.setUint16(30, 0, true);
    centralView.setUint16(32, 0, true);
    centralView.setUint16(34, 0, true);
    centralView.setUint16(36, 0, true);
    centralView.setUint32(38, 0, true);
    centralView.setUint32(42, offset, true);
    central.set(nameBytes, 46);

    locals.push(local);
    centrals.push(central);
    offset += local.length;
  });

  const centralOffset = offset;
  const centralSize = centrals.reduce((sum, item) => sum + item.length, 0);
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(4, 0, true);
  endView.setUint16(6, 0, true);
  endView.setUint16(8, files.length, true);
  endView.setUint16(10, files.length, true);
  endView.setUint32(12, centralSize, true);
  endView.setUint32(16, centralOffset, true);
  endView.setUint16(20, 0, true);

  const total = centralOffset + centralSize + end.length;
  const output = new Uint8Array(total);
  let cursor = 0;
  locals.forEach((part) => {
    output.set(part, cursor);
    cursor += part.length;
  });
  centrals.forEach((part) => {
    output.set(part, cursor);
    cursor += part.length;
  });
  output.set(end, cursor);
  return output;
}

function xmlEscape(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function columnName(index) {
  let name = '';
  let value = index + 1;
  while (value > 0) {
    const remainder = (value - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    value = Math.floor((value - 1) / 26);
  }
  return name;
}

// Indeks cellXfs di styles.xml (lihat createReportXlsx).
const CELL_STYLE = {
  default: 0,
  title: 1,
  label: 2,
  money: 3,
  header: 4,
  total: 5,
  muted: 6,
  section: 7,
};

function cellXml(reference, value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") {
    const style = value.s ? ` s="${value.s}"` : "";
    if (value.f) {
      const cached = Number.isFinite(Number(value.v)) ? Number(value.v) : 0;
      return `<c r="${reference}"${style}><f>${xmlEscape(value.f)}</f><v>${cached}</v></c>`;
    }
    if (typeof value.v === "number" && Number.isFinite(value.v)) {
      return `<c r="${reference}"${style}><v>${value.v}</v></c>`;
    }
    const text = value.v === null || value.v === undefined ? "" : String(value.v);
    if (!text) return style ? `<c r="${reference}"${style}/>` : "";
    return `<c r="${reference}"${style} t="inlineStr"><is><t>${xmlEscape(text)}</t></is></c>`;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return `<c r="${reference}"><v>${value}</v></c>`;
  }
  if (value === "") return "";
  return `<c r="${reference}" t="inlineStr"><is><t>${xmlEscape(value)}</t></is></c>`;
}

function sheetXml({ rows, widths = [] }) {
  const cols = widths.length
    ? `<cols>${widths
        .map(
          (width, index) =>
            `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`,
        )
        .join("")}</cols>`
    : "";

  const body = rows
    .map((row, rowIndex) => {
      const cells = row
        .map((value, columnIndex) => cellXml(`${columnName(columnIndex)}${rowIndex + 1}`, value))
        .join("");
      return `<row r="${rowIndex + 1}">${cells}</row>`;
    })
    .join("");

  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<sheetViews><sheetView workbookViewId="0"/></sheetViews>` +
    cols +
    `<sheetData>${body}</sheetData></worksheet>`
  );
}

function number(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function createReportXlsx(report, periodLabel, outletLabel) {
  const data = buildReportData(report, periodLabel, outletLabel);
  const moneyCell = (value) => ({ v: value, s: CELL_STYLE.money });
  const labelCell = (value) => ({ v: value, s: CELL_STYLE.label });
  const textCell = (value, style = CELL_STYLE.default) => ({ v: value, s: style });

  const methodRows = data.methods;
  const methodLastRow = 1 + methodRows.length; // baris header Excel = 1
  const incomeFormula = `SUM(Pembayaran!C2:C${methodLastRow})`;
  const incomeValue = methodRows.reduce((sum, item) => sum + item.total, 0);
  const expenseFormula =
    data.categories.length > 0
      ? `SUM(Kategori!C2:C${1 + data.categories.length})`
      : null;
  const expenseValue = data.categories.reduce((sum, item) => sum + item.total, 0);

  const summarySheet = {
    widths: [30, 26, 22],
    rows: [
      [textCell("LAPORAN SEROO", CELL_STYLE.title)],
      [labelCell("Outlet"), textCell(data.meta.outlet)],
      [labelCell("Periode"), textCell(data.meta.period)],
      [labelCell("Tipe"), textCell(data.meta.type)],
      [labelCell("Zona waktu"), textCell(data.meta.timezone)],
      [],
      [textCell("RINGKASAN KEUANGAN", CELL_STYLE.section)],
      [
        labelCell("Total Pendapatan"),
        { f: incomeFormula, v: incomeValue, s: CELL_STYLE.money },
      ],
      [
        labelCell("Total Pengeluaran"),
        expenseFormula
          ? { f: expenseFormula, v: expenseValue, s: CELL_STYLE.money }
          : moneyCell(0),
      ],
      [labelCell("Rekap arus kas berdasarkan data"), { f: "B8-B9", v: incomeValue - expenseValue, s: CELL_STYLE.total }],
      [labelCell("Jumlah Transaksi"), { v: data.summary.transactionCount, s: CELL_STYLE.default }],
      [labelCell("Jumlah Pengeluaran"), { v: data.summary.expenseCount, s: CELL_STYLE.default }],
    ],
  };

  const paymentSheet = {
    widths: [28, 16, 18],
    rows: [
      [
        textCell("Metode", CELL_STYLE.header),
        textCell("Transaksi", CELL_STYLE.header),
        textCell("Total (Rp)", CELL_STYLE.header),
      ],
      ...methodRows.map((item) => [
        textCell(item.label),
        textCell(item.count),
        moneyCell(item.total),
      ]),
      [],
      [textCell("QRIS terverifikasi"), textCell(data.qrisBreakdown[0].count), moneyCell(data.qrisBreakdown[0].total)],
      [
        textCell("QRIS menunggu rekonsiliasi"),
        textCell(data.qrisBreakdown[1].count),
        moneyCell(data.qrisBreakdown[1].total),
      ],
    ],
  };

  const productSheet = {
    widths: [40, 16, 12, 18],
    rows: [
      [
        textCell("Produk", CELL_STYLE.header),
        textCell("Varian", CELL_STYLE.header),
        textCell("Qty", CELL_STYLE.header),
        textCell("Total (Rp)", CELL_STYLE.header),
      ],
      ...data.products.map((item) => {
        const [productName, variantName] = item.name.split(" · ");
        return [
          textCell(productName),
          textCell(variantName || "-"),
          textCell(item.quantity),
          moneyCell(item.total),
        ];
      }),
    ],
  };
  if (data.products.length > 0) {
    const last = 1 + data.products.length;
    productSheet.rows.push([
      { v: "TOTAL", s: CELL_STYLE.total },
      { v: "", s: CELL_STYLE.total },
      { f: `SUM(C2:C${last})`, v: data.products.reduce((sum, i) => sum + i.quantity, 0), s: CELL_STYLE.total },
      {
        f: `SUM(D2:D${last})`,
        v: data.products.reduce((sum, i) => sum + i.total, 0),
        s: CELL_STYLE.total,
      },
    ]);
  } else {
    productSheet.rows.push([{ v: "Tidak ada penjualan pada periode ini.", s: CELL_STYLE.muted }]);
  }

  const categorySheet = {
    widths: [30, 16, 18],
    rows: [
      [
        textCell("Kategori", CELL_STYLE.header),
        textCell("Transaksi", CELL_STYLE.header),
        textCell("Total (Rp)", CELL_STYLE.header),
      ],
      ...data.categories.map((item) => [
        textCell(item.name),
        textCell(item.count),
        moneyCell(item.total),
      ]),
    ],
  };
  if (data.categories.length > 0) {
    const last = 1 + data.categories.length;
    categorySheet.rows.push([
      { v: "TOTAL", s: CELL_STYLE.total },
      { v: "", s: CELL_STYLE.total },
      {
        f: `SUM(C2:C${last})`,
        v: data.categories.reduce((sum, i) => sum + i.total, 0),
        s: CELL_STYLE.total,
      },
    ]);
  } else {
    categorySheet.rows.push([
      { v: "Tidak ada pengeluaran pada periode ini.", s: CELL_STYLE.muted },
    ]);
  }

  const sheets = [
    { name: "Ringkasan", ...summarySheet },
    { name: "Pembayaran", ...paymentSheet },
    { name: "Produk", ...productSheet },
    { name: "Kategori", ...categorySheet },
  ];

  const encoder = new TextEncoder();
  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
    sheets
      .map((_, index) => `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)
      .join('') +
    `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
    `</Types>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
    `</Relationships>`;

  const workbook = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheets>` +
    sheets
      .map((sheet, index) => `<sheet name="${xmlEscape(sheet.name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`)
      .join('') +
    `</sheets></workbook>`;

  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    sheets
      .map((_, index) => `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`)
      .join('') +
    `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
    `</Relationships>`;

  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0"/></numFmts>` +
    `<fonts count="5">` +
    `<font><sz val="11"/><name val="Calibri"/></font>` +
    `<font><b/><sz val="11"/><name val="Calibri"/></font>` +
    `<font><b/><sz val="16"/><color rgb="FFA90D16"/><name val="Calibri"/></font>` +
    `<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>` +
    `<font><i/><sz val="10"/><color rgb="FF6B6B6B"/><name val="Calibri"/></font>` +
    `</fonts>` +
    `<fills count="3">` +
    `<fill><patternFill patternType="none"/></fill>` +
    `<fill><patternFill patternType="gray125"/></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="FFA90D16"/><bgColor indexed="64"/></patternFill></fill>` +
    `</fills>` +
    `<borders count="3">` +
    `<border/>` +
    `<border><bottom style="thin"><color rgb="FFD8D8D8"/></bottom></border>` +
    `<border><top style="thin"><color rgb="FFA90D16"/></top></border>` +
    `</borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
    `<cellXfs count="8">` +
    `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
    `<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>` +
    `<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>` +
    `<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>` +
    `<xf numFmtId="0" fontId="3" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>` +
    `<xf numFmtId="164" fontId="1" fillId="0" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"/>` +
    `<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1"/>` +
    `<xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"/>` +
    `</cellXfs>` +
    `</styleSheet>`;

  const files = [
    { name: '[Content_Types].xml', data: encoder.encode(contentTypes) },
    { name: '_rels/.rels', data: encoder.encode(rootRels) },
    { name: 'xl/workbook.xml', data: encoder.encode(workbook) },
    { name: 'xl/_rels/workbook.xml.rels', data: encoder.encode(workbookRels) },
    { name: 'xl/styles.xml', data: encoder.encode(styles) },
  ];

  sheets.forEach((sheet, index) => {
    files.push({
      name: `xl/worksheets/sheet${index + 1}.xml`,
      data: encoder.encode(sheetXml(sheet)),
    });
  });

  return zipStore(files);
}

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function bytesToBase64(bytes) {
  let output = '';
  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index];
    const second = index + 1 < bytes.length ? bytes[index + 1] : 0;
    const third = index + 2 < bytes.length ? bytes[index + 2] : 0;
    const value = (first << 16) | (second << 8) | third;

    output += BASE64_CHARS[(value >> 18) & 63];
    output += BASE64_CHARS[(value >> 12) & 63];
    output += index + 1 < bytes.length ? BASE64_CHARS[(value >> 6) & 63] : '=';
    output += index + 2 < bytes.length ? BASE64_CHARS[value & 63] : '=';
  }
  return output;
}
