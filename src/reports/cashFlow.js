// cashFlow.js — normalisasi respons GET /:outletId/reports/cash-flow untuk UI.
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
        totalExpenses: Number(row.totalExpenses || 0),
        netCash: Number(row.netCash || 0),
      }))
    : [];
  const sum = (key) => rows.reduce((total, row) => total + row[key], 0);
  const toNumber = (value, fallback) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  };
  return {
    outletId: report.outletId || null,
    startDate: report.startDate || null,
    endDate: report.endDate || null,
    rows,
    summary: {
      // Field *Amount dari backend dipakai lebih dulu; fallback ke jumlah baris.
      totalSales: toNumber(summary.totalSalesAmount, sum('totalSales')),
      totalExpenses: toNumber(summary.totalExpensesAmount, sum('totalExpenses')),
      netCash: toNumber(summary.netCashAmount, sum('netCash')),
      orderCount: toNumber(summary.orderCount, rows.reduce((t, r) => t + r.orderCount, 0)),
    },
  };
}
