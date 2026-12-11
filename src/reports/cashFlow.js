// cashFlow.js — normalisasi respons GET /:outletId/reports/cash-flow untuk UI.
export const PAYMENT_METHOD_LABELS = {
  CASH: 'Tunai',
  QRIS: 'QRIS',
  SPLIT: 'Split',
  SHOPEEFOOD_IN_APP: 'ShopeeFood In-App',
  SHOPEEFOOD_COD: 'ShopeeFood COD',
};

export function paymentMethodLabel(method) {
  return PAYMENT_METHOD_LABELS[method] || method || '-';
}

export function defaultCashFlowRange(today = new Date(), days = 30) {
  const end = new Date(today);
  const start = new Date(today);
  start.setDate(start.getDate() - Math.max(0, days - 1));
  const iso = (date) => date.toISOString().slice(0, 10);
  return { startDate: iso(start), endDate: iso(end) };
}

export function normalizeCashFlow(payload) {
  const report = payload?.report || payload || {};
  const summary = report.summary || {};
  const rows = Array.isArray(report.dailyRows)
    ? report.dailyRows.map((row) => ({
        day: row.day,
        orderCount: Number(row.orderCount || 0),
        totalSales: Number(row.totalSales || 0),
        // Definisi backend: cash/qris/collected dihitung dari payment aktif
        // (REFUNDED dikecualikan), refunded dilaporkan terpisah.
        cashSalesAmount: Number(row.cashSalesAmount || 0),
        qrisSalesAmount: Number(row.qrisSalesAmount || 0),
        collectedSalesAmount: Number(row.collectedSalesAmount || 0),
        refundedPaymentsAmount: Number(row.refundedPaymentsAmount || 0),
        totalExpenses: Number(row.totalExpenses || 0),
        cashExpensesAmount: Number(row.cashExpensesAmount || 0),
        bankTransferExpensesAmount: Number(row.bankTransferExpensesAmount || 0),
        netCash: Number(row.netCash || 0),
      }))
    : [];
  const sum = (key) => rows.reduce((total, row) => total + (Number(row[key]) || 0), 0);
  const byMethod = Array.isArray(report.byMethod)
    ? report.byMethod.map((entry) => ({
        method: entry.method,
        label: paymentMethodLabel(entry.method),
        count: Number(entry.count || 0),
        total: Number(entry.total || 0),
      }))
    : [];
  const toNumber = (value, fallback) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  };
  return {
    outletId: report.outletId || null,
    startDate: report.startDate || null,
    endDate: report.endDate || null,
    rows,
    byMethod,
    summary: {
      // Field *Amount dari backend dipakai lebih dulu; fallback ke jumlah baris.
      totalSales: toNumber(summary.totalSalesAmount, sum('totalSales')),
      totalExpenses: toNumber(summary.totalExpensesAmount, sum('totalExpenses')),
      netCash: toNumber(summary.netCashAmount, sum('netCash')),
      orderCount: toNumber(summary.orderCount, rows.reduce((t, r) => t + r.orderCount, 0)),
      cashSalesAmount: toNumber(summary.cashSalesAmount, sum('cashSalesAmount')),
      qrisSalesAmount: toNumber(summary.qrisSalesAmount, sum('qrisSalesAmount')),
      collectedSalesAmount: toNumber(summary.collectedSalesAmount, sum('collectedSalesAmount')),
      refundedPaymentsAmount: toNumber(summary.refundedPaymentsAmount, sum('refundedPaymentsAmount')),
      cashExpensesAmount: toNumber(summary.cashExpensesAmount, sum('cashExpensesAmount')),
      bankTransferExpensesAmount: toNumber(
        summary.bankTransferExpensesAmount,
        sum('bankTransferExpensesAmount'),
      ),
    },
  };
}
