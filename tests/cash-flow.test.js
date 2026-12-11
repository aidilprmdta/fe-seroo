// cash-flow.test.js — unit test normalisasi respons cash-flow.
import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeCashFlow, defaultCashFlowRange } from '../src/reports/cashFlow.js';

test('defaultCashFlowRange menghasilkan rentang inklusif 30 hari', () => {
  const range = defaultCashFlowRange(new Date('2026-11-29T10:00:00.000Z'), 30);
  assert.equal(range.endDate, '2026-11-29');
  assert.equal(range.startDate, '2026-10-31');
});

test('normalizeCashFlow memakai field numerik backend bila tersedia', () => {
  const result = normalizeCashFlow({
    outletId: 'outlet-a',
    startDate: '2026-11-01',
    endDate: '2026-11-02',
    summary: {
      totalSales: '1.500',
      totalSalesAmount: 1500,
      totalExpensesAmount: 200,
      netCashAmount: 1300,
      orderCount: 3,
      cashSalesAmount: 1000,
      qrisSalesAmount: 500,
      collectedSalesAmount: 1500,
      refundedPaymentsAmount: 0,
      cashExpensesAmount: 200,
      bankTransferExpensesAmount: 0,
    },
    byMethod: [
      { method: 'CASH', count: 2, total: 1000 },
      { method: 'SHOPEEFOOD_IN_APP', count: 1, total: 500 },
    ],
    dailyRows: [
      {
        day: '2026-11-01',
        orderCount: 2,
        totalSales: 1000,
        cashSalesAmount: 1000,
        qrisSalesAmount: 0,
        collectedSalesAmount: 1000,
        refundedPaymentsAmount: 0,
        totalExpenses: 200,
        cashExpensesAmount: 200,
        bankTransferExpensesAmount: 0,
        netCash: 800,
      },
      {
        day: '2026-11-02',
        orderCount: 1,
        totalSales: 500,
        cashSalesAmount: 0,
        qrisSalesAmount: 500,
        collectedSalesAmount: 500,
        refundedPaymentsAmount: 0,
        totalExpenses: 0,
        cashExpensesAmount: 0,
        bankTransferExpensesAmount: 0,
        netCash: 500,
      },
    ],
  });
  assert.equal(result.outletId, 'outlet-a');
  assert.deepEqual(result.summary, {
    totalSales: 1500,
    totalExpenses: 200,
    netCash: 1300,
    orderCount: 3,
    cashSalesAmount: 1000,
    qrisSalesAmount: 500,
    collectedSalesAmount: 1500,
    refundedPaymentsAmount: 0,
    cashExpensesAmount: 200,
    bankTransferExpensesAmount: 0,
  });
  assert.equal(result.rows.length, 2);
  assert.equal(result.rows[0].cashSalesAmount, 1000);
  assert.equal(result.rows[0].collectedSalesAmount, 1000);
  assert.equal(result.rows[1].qrisSalesAmount, 500);
  assert.deepEqual(result.byMethod, [
    { method: 'CASH', label: 'Tunai', count: 2, total: 1000 },
    { method: 'SHOPEEFOOD_IN_APP', label: 'ShopeeFood In-App', count: 1, total: 500 },
  ]);
});

test('normalizeCashFlow fallback menghitung dari baris harian', () => {
  const result = normalizeCashFlow({
    report: {
      dailyRows: [
        { day: '2026-11-01', orderCount: 2, totalSales: '1000', totalExpenses: '100', netCash: '900' },
      ],
      summary: {},
    },
  });
  assert.deepEqual(result.summary, {
    totalSales: 1000,
    totalExpenses: 100,
    netCash: 900,
    orderCount: 2,
    cashSalesAmount: 0,
    qrisSalesAmount: 0,
    collectedSalesAmount: 0,
    refundedPaymentsAmount: 0,
    cashExpensesAmount: 0,
    bankTransferExpensesAmount: 0,
  });

  const empty = normalizeCashFlow(null);
  assert.deepEqual(empty.summary, {
    totalSales: 0,
    totalExpenses: 0,
    netCash: 0,
    orderCount: 0,
    cashSalesAmount: 0,
    qrisSalesAmount: 0,
    collectedSalesAmount: 0,
    refundedPaymentsAmount: 0,
    cashExpensesAmount: 0,
    bankTransferExpensesAmount: 0,
  });
  assert.deepEqual(empty.rows, []);
});
