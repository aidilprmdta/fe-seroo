import assert from "node:assert/strict";
import test from "node:test";
import {
  AdminAccountApiError,
  createAdminAccountApi,
} from "../src/accounts/api.js";

test("Admin account API covers paginated reads, creation, and status changes", async () => {
  const requests = [];
  const api = createAdminAccountApi({
    async request(path, options) {
      requests.push({ path, options });
      if (path.startsWith("/api/v1/admin/accounts?")) {
        return { accounts: [], page: 1, pageSize: 50, total: 0, hasNextPage: false };
      }
      if (path === "/api/v1/admin/outlets") {
        return { outlets: [{ id: "outlet-a", name: "Rumbai", code: "RMB" }] };
      }
      if (path.endsWith("/reset-password")) {
        return {
          temporaryPassword: "random-password-from-server",
          mustChangePassword: true,
        };
      }
      if (options?.method === "POST") {
        return { account: { id: "user-1", isActive: true } };
      }
      return { account: { id: "user-1", isActive: false } };
    },
  });

  const accounts = await api.getAccounts(2, 25);
  assert.equal(accounts.accounts.length, 0);
  assert.equal(
    requests[0].path,
    "/api/v1/admin/accounts?page=2&pageSize=25",
  );

  const outlets = await api.getOutlets();
  assert.equal(outlets.outlets[0].id, "outlet-a");
  assert.equal(requests[1].path, "/api/v1/admin/outlets");

  const payload = {
    name: "Crew",
    email: "crew@seroo.id",
    password: "password-awal-kuat",
    role: "CREW",
    outletId: "outlet-a",
  };
  await api.createAccount(payload);
  assert.equal(requests[2].options.method, "POST");
  const createBody = typeof requests[2].options.body === "string"
    ? JSON.parse(requests[2].options.body)
    : requests[2].options.body;
  assert.deepEqual(createBody, payload);

  const status = await api.setAccountActive("user/1", false);
  assert.equal(status.account.isActive, false);
  assert.equal(
    requests[3].path,
    "/api/v1/admin/accounts/user%2F1/status",
  );
  const statusBody = typeof requests[3].options.body === "string"
    ? JSON.parse(requests[3].options.body)
    : requests[3].options.body;
  assert.deepEqual(statusBody, { isActive: false });

  const reset = await api.resetPassword("user/1", "Karyawan lupa password");
  assert.equal(reset.temporaryPassword, "random-password-from-server");
  assert.equal(
    requests[4].path,
    "/api/v1/admin/accounts/user%2F1/reset-password",
  );
  assert.equal(requests[4].options.method, "POST");
  assert.deepEqual(requests[4].options.body, {
    reason: "Karyawan lupa password",
  });
});

test("Admin account API rejects malformed server responses", async () => {
  const api = createAdminAccountApi({
    async request() {
      return { invalid: true };
    },
  });

  await assert.rejects(
    () => api.getAccounts(),
    (error) =>
      error instanceof AdminAccountApiError &&
      error.code === "INVALID_RESPONSE",
  );
  await assert.rejects(
    () => api.getOutlets(),
    (error) =>
      error instanceof AdminAccountApiError &&
      error.code === "INVALID_RESPONSE",
  );
  await assert.rejects(
    () => api.resetPassword("user-1", "Alasan uji"),
    (error) =>
      error instanceof AdminAccountApiError &&
      error.code === "INVALID_RESPONSE",
  );
});

test("Admin account API supports updating account details and outlet memberships", async () => {
  const requests = [];
  const api = createAdminAccountApi({
    async request(path, options) {
      requests.push({ path, options });
      return {
        account: {
          id: "user-1",
          name: "Crew Updated",
          email: "crew-new@seroo.id",
          isActive: true,
          memberships: [
            { role: "CREW", outlet: { id: "outlet-a", name: "Rumbai", code: "RMB", isActive: true } },
            { role: "MANAGER", outlet: { id: "outlet-b", name: "Panam", code: "PNM", isActive: true } },
          ],
        },
      };
    },
  });

  const payload = {
    name: "Crew Updated",
    email: "crew-new@seroo.id",
    memberships: [
      { outletId: "outlet-a", role: "CREW" },
      { outletId: "outlet-b", role: "MANAGER" },
    ],
  };

  const result = await api.updateAccount("user/1", payload);
  assert.equal(requests[0].path, "/api/v1/admin/accounts/user%2F1");
  assert.equal(requests[0].options.method, "PATCH");
  assert.deepEqual(requests[0].options.body, payload);
  assert.equal(result.account.memberships.length, 2);
});
