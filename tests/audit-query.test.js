import assert from "node:assert/strict";
import test from "node:test";
import {
  AUDIT_MODULES,
  buildAuditQuery,
  describeAction,
  formatAuditDay,
  formatAuditTime,
  metadataSummary,
  moduleLabel,
  isWithinAuditPeriod,
} from "../src/audit/query.js";

const NOW = new Date("2026-11-15T03:00:00.000Z");

test("periode audit dipetakan ke tanggal Asia/Jakarta", () => {
  assert.deepEqual(buildAuditQuery({ period: "TODAY", now: NOW }), {
    page: 1,
    pageSize: 20,
    from: "2026-11-15",
    to: "2026-11-16",
  });
  assert.deepEqual(buildAuditQuery({ period: "7D", now: NOW }), {
    page: 1,
    pageSize: 20,
    from: "2026-11-09",
    to: "2026-11-16",
  });
  assert.deepEqual(buildAuditQuery({ period: "30D", now: NOW }), {
    page: 1,
    pageSize: 20,
    from: "2026-10-17",
    to: "2026-11-16",
  });
  assert.deepEqual(buildAuditQuery({ period: "ALL", now: NOW }), {
    page: 1,
    pageSize: 20,
  });
});

test("filter modul, pengguna, status, dan halaman diteruskan", () => {
  assert.deepEqual(
    buildAuditQuery({
      period: "ALL",
      module: "Order",
      actorUserId: "crew-a",
      outcome: "FAILURE",
      page: 3,
      pageSize: 50,
      now: NOW,
    }),
    {
      page: 3,
      pageSize: 50,
      resourceType: "Order",
      actorUserId: "crew-a",
      outcome: "FAILURE",
    },
  );
});

test("label aksi, modul, waktu, dan ringkasan metadata", () => {
test("filter modul hanya berisi resourceType yang ditulis backend", () => {
  const values = AUDIT_MODULES.map((item) => item.value);
  for (const expected of [
    "Order",
    "OrderItem",
    "Expense",
    "ClosingRecord",
    "CashOpening",
    "StockMovement",
    "OutletStockRequest",
    "WasteRecord",
    "LossReport",
    "OutletProductAvailability",
    "Report",
  ]) {
    assert.equal(values.includes(expected), true, expected);
  }
  for (const removed of [
    "InventoryItem",
    "StockRequest",
    "OutletStockTransfer",
    "ShiftHandover",
    "User",
  ]) {
    assert.equal(values.includes(removed), false, removed);
  }
  assert.equal(moduleLabel("StockMovement"), "Pergerakan stok");
  assert.equal(moduleLabel("OutletStockRequest"), "Permintaan stok");
  assert.equal(moduleLabel("CashOpening"), "Kas awal");
});

test("aksi stok dan laporan kehilangan punya label Indonesia", () => {
  assert.equal(describeAction("STOCK_RECEIVED"), "Stok masuk dicatat");
  assert.equal(describeAction("STOCK_ADJUSTED"), "Stok disesuaikan");
  assert.equal(describeAction("LOSS_REPORT_REJECTED"), "Laporan kehilangan ditolak");
});

  assert.equal(describeAction("ORDER_CREATED"), "Transaksi baru dicatat");
  assert.equal(describeAction("UNKNOWN_ACTION"), "unknown action");
  assert.equal(moduleLabel("Expense"), "Pengeluaran");
  assert.equal(moduleLabel("UnknownThing"), "UnknownThing");
  assert.equal(formatAuditDay(NOW, NOW), "HARI INI");
  assert.equal(
    formatAuditDay(new Date("2026-11-14T03:00:00.000Z"), NOW),
    "KEMARIN",
  );
  assert.equal(formatAuditTime(new Date("2026-11-15T03:42:00.000Z")), "10.42");
  assert.equal(
    metadataSummary({ role: "CREW", quantity: 3, nested: { a: 1 } }),
    "Jumlah: 3 · Role: CREW",
  );
});

// Filter periode klien untuk layar Audit Pusat (endpoint audit-logs tanpa filter tanggal).
test("isWithinAuditPeriod memakai tanggal Jakarta, bukan UTC", () => {
  // 14 Nov 18:00Z = 15 Nov 01:00 WIB → masih hari ini.
  assert.equal(isWithinAuditPeriod("2026-11-14T18:00:00.000Z", "TODAY", NOW), true);
  // 14 Nov 16:59Z = 14 Nov 23:59 WIB → kemarin.
  assert.equal(isWithinAuditPeriod("2026-11-14T16:59:00.000Z", "TODAY", NOW), false);
  assert.equal(isWithinAuditPeriod("2026-11-09T05:00:00.000Z", "7D", NOW), true);
  assert.equal(isWithinAuditPeriod("2026-11-08T05:00:00.000Z", "7D", NOW), false);
  assert.equal(isWithinAuditPeriod("2026-10-17T05:00:00.000Z", "30D", NOW), true);
  assert.equal(isWithinAuditPeriod("2026-10-16T05:00:00.000Z", "30D", NOW), false);
  assert.equal(isWithinAuditPeriod("2020-01-01T05:00:00.000Z", "ALL", NOW), true);
  assert.equal(isWithinAuditPeriod(null, "ALL", NOW), false);
});
