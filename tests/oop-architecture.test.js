import test from "node:test";
import assert from "node:assert/strict";
import { AppError } from "../src/core/AppError.js";
import { BaseApiClient } from "../src/core/BaseApiClient.js";
import { BaseOutboxRepository } from "../src/core/BaseOutboxRepository.js";
import { ApiError, ApiTimeoutError, AuthApi, OrdersApi } from "../src/api/api.js";
import { AdminApiClient, createAdminApi } from "../src/api/admin.js";
import { AuditApiClient, createAuditApi } from "../src/api/audit.js";
import { CatalogApiClient, createCatalogApi } from "../src/api/catalog.js";
import { ClosingsApiClient, createClosingsApi } from "../src/api/closings.js";
import { DashboardApiClient, createDashboardApi } from "../src/api/dashboard.js";
import { ExpensesApiClient, createExpensesApi } from "../src/api/expenses.js";
import { HandoverApiClient, createHandoverApi } from "../src/api/handover.js";
import { InventoryApiClient, createInventoryApi } from "../src/api/inventory.js";
import { LossReportsApiClient, createLossReportsApi } from "../src/api/loss-reports.js";
import { OrdersApiClient, createOrdersApi } from "../src/api/orders.js";
import { OutletAccessApiClient, createOutletAccessApi } from "../src/api/outlets.js";
import { ReportsApiClient, createReportsApi } from "../src/api/reports.js";
import { ShopeeApiClient, createShopeeApi } from "../src/api/shopee.js";
import { StockRequestsApiClient, createStockRequestsApi } from "../src/api/stock-requests.js";
import { WasteApiClient, createWasteApi } from "../src/api/waste.js";
import { WebOutboxRepository, createWebRepository } from "../src/pos/webRepository.js";
import { PosOutbox, OutboxConflictError, createPosOutbox } from "../src/pos/outbox.js";
import { WasteOutbox, WasteOutboxConflictError, createWasteOutbox } from "../src/inventory/wasteOutbox.js";

test("OOP Abstraction: BaseApiClient and BaseOutboxRepository cannot be instantiated directly", () => {
  assert.throws(() => new BaseApiClient({}), TypeError);
  assert.throws(() => new BaseOutboxRepository(), TypeError);
});

test("OOP Inheritance & Polymorphism: Mobile errors extend AppError", () => {
  const timeoutErr = new ApiTimeoutError();
  const clientErr = new ApiError("Bad Request", 400, "BAD_REQUEST");
  const conflictErr = new OutboxConflictError();
  const wasteConflictErr = new WasteOutboxConflictError();

  assert.ok(timeoutErr instanceof AppError);
  assert.ok(clientErr instanceof AppError);
  assert.ok(conflictErr instanceof AppError);
  assert.ok(wasteConflictErr instanceof AppError);
  assert.equal(timeoutErr.isRetryable(), true);
  assert.equal(clientErr.isRetryable(), false);
});

test("OOP Inheritance & Wrapper Compatibility: All API clients extend BaseApiClient", () => {
  const fakeRequest = { get: async () => ({}), post: async () => ({}) };
  const clients = [
    [new AuthApi(fakeRequest), AuthApi],
    [new OrdersApi(fakeRequest), OrdersApi],
    [createAdminApi({ request: fakeRequest }), AdminApiClient],
    [createAuditApi({ request: fakeRequest }), AuditApiClient],
    [createCatalogApi({ request: fakeRequest }), CatalogApiClient],
    [createClosingsApi({ request: fakeRequest }), ClosingsApiClient],
    [createDashboardApi({ request: fakeRequest }), DashboardApiClient],
    [createExpensesApi({ request: fakeRequest }), ExpensesApiClient],
    [createHandoverApi({ request: fakeRequest }), HandoverApiClient],
    [createInventoryApi({ request: fakeRequest }), InventoryApiClient],
    [createLossReportsApi({ request: fakeRequest }), LossReportsApiClient],
    [createOrdersApi({ request: fakeRequest }), OrdersApiClient],
    [createOutletAccessApi({ request: fakeRequest }), OutletAccessApiClient],
    [createReportsApi({ request: fakeRequest }), ReportsApiClient],
    [createShopeeApi({ request: fakeRequest }), ShopeeApiClient],
    [createStockRequestsApi({ request: fakeRequest }), StockRequestsApiClient],
    [createWasteApi({ request: fakeRequest }), WasteApiClient],
  ];

  for (const [instance, ExpectedClass] of clients) {
    assert.ok(instance instanceof ExpectedClass);
    assert.ok(instance instanceof BaseApiClient);
  }
});

test("OOP Outbox & Repository classes preserve wrapper compatibility", () => {
  const webRepo = createWebRepository();
  const posOutbox = createPosOutbox(webRepo);
  const wasteOutbox = createWasteOutbox(webRepo);

  assert.ok(webRepo instanceof WebOutboxRepository);
  assert.ok(webRepo instanceof BaseOutboxRepository);
  assert.ok(posOutbox instanceof PosOutbox);
  assert.ok(wasteOutbox instanceof WasteOutbox);
});

import { createAdminAccountApi } from "../src/accounts/api.js";
import { createCatalogAdminApi } from "../src/catalog/api.js";
import { createDashboardApi as createDomainDashboardApi } from "../src/dashboard/api.js";
import { createNotificationsApi } from "../src/notifications/api.js";
import { createReportApi } from "../src/reports/api.js";
import { createRecipeApi } from "../src/recipes/api.js";
import { createClosingApi } from "../src/closings/api.js";
import { createExpenseApi } from "../src/expenses/api.js";
import { createInventoryApi as createDomainInventoryApi } from "../src/inventory/api.js";
import { createPosApi } from "../src/pos/api.js";

test("OOP domain API modules expose class instances", () => {
  const request = async () => ({ success: true, data: {} });
  request.get = async () => ({ success: true, data: {} });
  request.post = async () => ({ success: true, data: {} });
  request.patch = async () => ({ success: true, data: {} });
  request.put = async () => ({ success: true, data: {} });

  const clients = [
    createAdminAccountApi({ request }),
    createCatalogAdminApi({ request }),
    createDomainDashboardApi({ request }),
    createNotificationsApi({ request }),
    createReportApi({ request }),
    createRecipeApi({ request }),
    createClosingApi({ request }),
    createExpenseApi({ request }),
    createDomainInventoryApi({ request }),
    createPosApi({ request }),
  ];

  for (const client of clients) {
    assert.ok(client instanceof BaseApiClient);
  }
});
