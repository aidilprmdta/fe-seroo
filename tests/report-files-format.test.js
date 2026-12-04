import assert from "node:assert/strict";
import test from "node:test";
import { createReportPdf, createReportXlsx } from "../src/lib/reportFiles.js";

test('PDF laporan berstruktur: judul, tabel, dan footer halaman', () => {
  const report = {
    period: { type: 'DAILY', timezone: 'Asia/Jakarta' },
    summary: {
      totalIncome: '80000.00',
      totalExpense: '5000.00',
      netBalance: '75000.00',
      transactionCount: 6,
      expenseCount: 1,
    },
    paymentSummary: {
      cash: { count: 5, total: '66000.00' },
      qris: {
        count: 1,
        total: '14000.00',
        recorded: { count: 1, total: '14000.00' },
        pendingReconciliation: { count: 0, total: '0.00' },
      },
      shopeeFood: { inApp: { count: 0, total: '0.00' }, cod: { count: 0, total: '0.00' } },
    },
    productSales: [
      { productName: 'Teh Tarik', variantName: 'Large', quantity: 2, total: '24000.00' },
    ],
    expenseSummary: {
      total: '5000.00',
      count: 1,
      categories: [{ categoryName: 'Kebersihan', count: 1, total: '5000.00' }],
    },
  };

  const pdf = new TextDecoder('latin1').decode(
    createReportPdf(report, '2026-12-04', 'Seroo Rumbai (Pilot)'),
  );

  assert.ok(pdf.startsWith('%PDF-1.4'));
  assert.ok(pdf.includes('/BaseFont /Helvetica-Bold'), 'judul memakai font bold');
  assert.ok(pdf.includes('LAPORAN PENJUALAN & KEUANGAN'));
  assert.ok(pdf.includes('RINGKASAN KEUANGAN'));
  assert.ok(pdf.includes('RINCIAN PEMBAYARAN'));
  assert.ok(pdf.includes('Halaman 1 dari 1'));
  assert.ok(pdf.includes('Seroo Rumbai'));
  assert.ok(!pdf.includes('cmx28mcw90011ucpk5qmyxy6r'));

  // Struktur PDF: setiap offset di xref harus menunjuk ke header objeknya.
  const objectCount = [...pdf.matchAll(/\n(\d+) 0 obj/g)].length;
  assert.ok(objectCount >= 6, "ada katalog, pages, 2 font, page, dan content");
  const xrefLines = pdf.slice(pdf.indexOf("xref\n")).split("\n");
  assert.equal(xrefLines[1], `0 ${objectCount + 1}`);
  for (let index = 1; index <= objectCount; index += 1) {
    const offset = Number(xrefLines[index + 2].slice(0, 10));
    assert.equal(
      pdf.slice(offset, offset + `${index} 0 obj`.length),
      `${index} 0 obj`,
      `offset objek ${index} tidak valid`,
    );
  }
});

test('Excel laporan memakai rumus, header ber-style, dan total terhitung', () => {
  const report = {
    period: { type: 'DAILY', timezone: 'Asia/Jakarta' },
    summary: {
      totalIncome: '80000.00',
      totalExpense: '5000.00',
      netBalance: '75000.00',
      transactionCount: 6,
      expenseCount: 1,
    },
    paymentSummary: {
      cash: { count: 5, total: '66000.00' },
      qris: {
        count: 1,
        total: '14000.00',
        recorded: { count: 1, total: '14000.00' },
        pendingReconciliation: { count: 0, total: '0.00' },
      },
      shopeeFood: { inApp: { count: 0, total: '0.00' }, cod: { count: 0, total: '0.00' } },
    },
    productSales: [
      { productName: 'Teh Tarik', variantName: 'Large', quantity: 2, total: '24000.00' },
    ],
    expenseSummary: {
      total: '5000.00',
      count: 1,
      categories: [{ categoryName: 'Kebersihan', count: 1, total: '5000.00' }],
    },
  };

  const bytes = createReportXlsx(report, '2026-12-04', 'Seroo Rumbai (Pilot)');
  assert.equal(bytes[0], 0x50, 'zip diawali PK');
  assert.equal(bytes[1], 0x4b);

  const text = new TextDecoder('latin1').decode(bytes);
  assert.ok(text.includes('<f>SUM(Pembayaran!C2:C5)</f>'), 'pendapatan pakai rumus');
  assert.ok(text.includes('<f>SUM(Kategori!C2:C2)</f>'), 'pengeluaran pakai rumus');
  assert.ok(text.includes('<f>B8-B9</f>'), 'saldo bersih pakai rumus');
  assert.ok(text.includes('<cols>'), 'lebar kolom diatur');
  assert.ok(text.includes('customWidth="1"'));
  assert.ok(text.includes('formatCode="#,##0"'), 'format rupiah');
  assert.ok(text.includes('Seroo Rumbai (Pilot)'));
  assert.ok(text.includes('TOTAL'));

  // Struktur zip: setiap entri punya local header dan diakhiri EOCD.
  const localHeaders = (text.match(/PK\u0003\u0004/g) || []).length;
  assert.equal(localHeaders, 9, "5 part tetap + 4 sheet");
  assert.ok(text.includes("PK\u0005\u0006"), "end of central directory ada");
});
