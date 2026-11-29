import assert from "node:assert/strict";
import test from "node:test";
import { createApiRequestWrapper } from "../src/api/api.js";
import { createOrdersApi } from "../src/api/orders.js";
import { computeDailyCrewStats } from "../src/pos/dashboardStats.js";
import { buildReceiptSummary, extractOrderFromResponse } from "../src/pos/receiptState.js";

test("struk mengambil transaksi spesifik berdasarkan orderId, bukan transaksi terakhir outlet (skenario 2 Crew)", async () => {
  const ordersById = {
    "order-crew-a": {
      id: "order-crew-a",
      orderNumber: "ORD-A-001",
      status: "COMPLETED",
      paymentMethod: "CASH",
      paymentStatus: "LUNAS",
      subtotal: "18000",
      total: "18000",
      createdAt: "2026-11-30T01:00:00.000Z",
      crew: { id: "crew-a", name: "Andi Crew" },
      items: [
        {
          id: "item-1",
          productName: "Teh Tarik",
          variantName: "Large",
          quantity: 1,
          unitPrice: "18000",
          subtotal: "18000",
          cancelledAt: null,
        },
      ],
    },
    "order-crew-b": {
      id: "order-crew-b",
      orderNumber: "ORD-B-002",
      status: "COMPLETED",
      paymentMethod: "QRIS",
      paymentStatus: "LUNAS",
      subtotal: "30000",
      total: "30000",
      createdAt: "2026-11-30T01:02:00.000Z",
      crew: { id: "crew-b", name: "Budi Crew" },
      items: [
        {
          id: "item-2",
          productName: "Kopi Tarik",
          variantName: "Regular",
          quantity: 2,
          unitPrice: "15000",
          subtotal: "30000",
          cancelledAt: null,
        },
      ],
    },
  };

  const api = createOrdersApi({
    request: createApiRequestWrapper(async (path) => {
      const match = path.match(/\/outlets\/[^/]+\/orders\/([^/]+)$/);
      if (!match) throw new Error(`Unexpected path: ${path}`);
      return { order: ordersById[match[1]] };
    }),
  });

  const resA = await api.getOrder("outlet-rumbai", "order-crew-a");
  const orderA = extractOrderFromResponse(resA);
  const receiptA = buildReceiptSummary(orderA);

  assert.equal(receiptA.id, "order-crew-a");
  assert.equal(receiptA.orderNumber, "ORD-A-001");
  assert.equal(receiptA.cashierName, "Andi Crew");
  assert.equal(receiptA.paymentMethod, "CASH");
  assert.equal(receiptA.subtotal, 18000);
  assert.equal(receiptA.total, 18000);
  assert.equal(receiptA.items.length, 1);
  assert.equal(receiptA.items[0].productName, "Teh Tarik");
});

test("buildReceiptSummary menyaring item yang dibatalkan dan tidak memakai fallback kasir user lain", () => {
  const receipt = buildReceiptSummary({
    id: "order-1",
    orderNumber: "ORD-1",
    paymentMethod: "QRIS",
    paymentStatus: "PENDING_RECONCILIATION",
    subtotal: "12000",
    total: "12000",
    crew: null,
    items: [
      { id: "i-1", productName: "Teh", quantity: 1, subtotal: "12000", cancelledAt: null },
      { id: "i-2", productName: "Kopi", quantity: 1, subtotal: "15000", cancelledAt: "2026-11-30T01:05:00.000Z" },
    ],
  });

  assert.equal(receipt.cashierName, "-");
  assert.equal(receipt.items.length, 1);
  assert.equal(receipt.items[0].id, "i-1");
});

test("computeDailyCrewStats mempaginasi >100 transaksi dan hanya menghitung transaksi COMPLETED milik Crew hari ini", async () => {
  const todayStart = new Date("2026-11-30T00:00:00.000Z").getTime();
  const page1Orders = Array.from({ length: 100 }, (_, i) => ({
    id: `p1-${i}`,
    status: "COMPLETED",
    total: "10000",
    createdAt: "2026-11-30T05:00:00.000Z",
    crew: { id: i % 2 === 0 ? "crew-a" : "crew-b" },
  }));
  const page2Orders = [
    {
      id: "p2-1",
      status: "COMPLETED",
      total: "25000",
      createdAt: "2026-11-30T01:00:00.000Z",
      crew: { id: "crew-a" },
    },
    {
      id: "p2-cancelled",
      status: "CANCELLED",
      total: "50000",
      createdAt: "2026-11-30T01:00:00.000Z",
      crew: { id: "crew-a" },
    },
    {
      id: "p2-yesterday",
      status: "COMPLETED",
      total: "99000",
      createdAt: "2026-11-29T23:00:00.000Z",
      crew: { id: "crew-a" },
    },
  ];

  const requestedPages = [];
  const stats = await computeDailyCrewStats({
    outletId: "outlet-rumbai",
    userId: "crew-a",
    todayStart,
    listOrders: async (_outletId, params) => {
      requestedPages.push(params);
      if (params.page === 1) {
        return { data: { orders: page1Orders, pagination: { hasNextPage: true } } };
      }
      return { data: { orders: page2Orders, pagination: { hasNextPage: false } } };
    },
  });

  assert.equal(requestedPages.length, 2);
  assert.equal(requestedPages[0].status, "COMPLETED");
  assert.equal(stats.transactionCount, 51);
  assert.equal(stats.totalSales, 50 * 10000 + 25000);
  assert.equal(stats.truncated, false);
});
