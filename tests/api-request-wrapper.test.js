import assert from "node:assert/strict";
import test from "node:test";
import { createApiRequestWrapper } from "../src/api/api.js";

test("wrapper API menambah prefix /api/v1 dan mengembalikan envelope data", async () => {
  const calls = [];
  const request = createApiRequestWrapper(async (path, options) => {
    calls.push({ path, options });
    return { outlets: [] };
  });

  const listed = await request.get("/admin/outlets?includeInactive=true");
  assert.equal(calls[0].path, "/api/v1/admin/outlets?includeInactive=true");
  assert.equal(calls[0].options.method, "GET");
  assert.deepEqual(listed, { success: true, data: { outlets: [] } });

  await request("/api/v1/admin/audit-logs");
  assert.equal(calls[1].path, "/api/v1/admin/audit-logs");

  await request.post("/admin/outlets", { code: "A", name: "A" });
  assert.equal(calls[2].options.method, "POST");
  assert.deepEqual(JSON.parse(calls[2].options.body), { code: "A", name: "A" });

  await request.put("/recipes/variants/var-1", { items: [{ inventoryItemId: "item-1", quantity: "15" }] });
  assert.equal(calls[3].path, "/api/v1/recipes/variants/var-1");
  assert.equal(calls[3].options.method, "PUT");
  assert.deepEqual(JSON.parse(calls[3].options.body), { items: [{ inventoryItemId: "item-1", quantity: "15" }] });

  await request.delete("/outlets/out-a/members/user-1");
  assert.equal(calls[4].options.method, "DELETE");
});
