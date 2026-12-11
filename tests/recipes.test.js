// recipes.test.js — kontrak klien resep (komposisi varian produk).
import assert from "node:assert/strict";
import test from "node:test";
import { createRecipeApi } from "../src/recipes/api.js";

function mockRequest(responses) {
  const calls = [];
  return {
    calls,
    async get(path) {
      calls.push(["GET", path]);
      return responses[path];
    },
    async put(path, body) {
      calls.push(["PUT", path, body]);
      return responses[path];
    },
  };
}

test("listIngredients membaca daftar bahan baku aktif", async () => {
  const request = mockRequest({
    "/recipes/ingredients": {
      data: { ingredients: [{ id: "item-tea", name: "Bubuk Teh", unit: "gram" }] },
    },
  });
  const items = await createRecipeApi({ request }).listIngredients();
  assert.deepEqual(request.calls, [["GET", "/recipes/ingredients"]]);
  assert.equal(items[0].name, "Bubuk Teh");
});

test("getVariantRecipe mengembalikan komposisi atau null", async () => {
  const request = mockRequest({
    "/recipes/variants/var-1": {
      data: { productVariantId: "var-1", items: [{ quantity: "15.000", unit: "gram" }] },
    },
    "/recipes/variants/missing": { data: null },
  });
  const api = createRecipeApi({ request });
  assert.equal((await api.getVariantRecipe("var-1")).items[0].quantity, "15.000");
  assert.equal(await api.getVariantRecipe("missing"), null);
});

test("setVariantRecipe mengirim seluruh item ke endpoint varian", async () => {
  const request = mockRequest({
    "/recipes/variants/var%20%2F%201": { data: { productVariantId: "var / 1", items: [] } },
  });
  await createRecipeApi({ request }).setVariantRecipe("var / 1", [
    { inventoryItemId: "item-tea", quantity: "15" },
  ]);
  assert.equal(request.calls[0][0], "PUT");
  assert.equal(request.calls[0][1], "/recipes/variants/var%20%2F%201");
  assert.equal(request.calls[0][2].items.length, 1);
});
