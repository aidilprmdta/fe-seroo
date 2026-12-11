import assert from "node:assert/strict";
import test from "node:test";
import { createApiRequestWrapper } from "../src/api/api.js";
import { createCatalogApi } from "../src/api/catalog.js";
import { parseCatalogResponse, filterProducts, formatVariantSummary } from "../src/pos/catalogState.js";

test("createCatalogApi.getCatalog memanggil endpoint outlet-scoped melalui apiRequest", async () => {
  const calls = [];
  const apiRequest = async (path, options) => {
    calls.push({ path, options });
    return {
      outletId: "outlet-rumbai",
      products: [
        {
          id: "prod-1",
          name: "Seroo Aren Latte",
          category: "Coffee",
          variants: [{ id: "var-1", name: "Regular", price: "18000" }],
        },
      ],
      addOns: [{ id: "addon-1", name: "Oat Milk", price: "5000" }],
    };
  };

  const catalogApi = createCatalogApi({
    request: createApiRequestWrapper(apiRequest),
  });

  const response = await catalogApi.getCatalog("outlet-rumbai");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].path, "/api/v1/outlets/outlet-rumbai/catalog");
  assert.equal(calls[0].options.method, "GET");
  assert.equal(response.success, true);

  const parsed = parseCatalogResponse(response, "outlet-rumbai");
  assert.equal(parsed.outletId, "outlet-rumbai");
  assert.equal(parsed.products.length, 1);
  assert.equal(parsed.products[0].variants[0].price, "18000");
  assert.equal(parsed.addOns.length, 1);
});

test("formatVariantSummary merangkum ukuran dan harga dalam satuan K", () => {
  assert.equal(
    formatVariantSummary([
      { name: "Regular", price: "10000" },
      { name: "Large", price: "12000" },
      { name: "Special", price: "15500" },
    ]),
    "Regular 10K · Large 12K · Special 15.500",
  );
  assert.equal(formatVariantSummary([]), "");
  assert.equal(formatVariantSummary(null), "");
});

test("filterProducts mencocokkan nama dan kategori", () => {
  const products = [
    { name: "Teh Tarik Seroo", category: "Teh Tarik" },
    { name: "Kopi Tarik", category: "Kopi" },
    { name: "Milo Tarik", category: null },
  ];
  assert.equal(filterProducts(products, "").length, 3);
  assert.equal(filterProducts(products, "kopi").length, 1);
  assert.equal(filterProducts(products, "  TARIK  ").length, 3);
  assert.equal(filterProducts(products, "choco").length, 0);
});

test("createCatalogApi.getCatalog menolak outletId kosong dan meng-encode outletId", async () => {
  const calls = [];
  const catalogApi = createCatalogApi({
    request: createApiRequestWrapper(async (path) => {
      calls.push(path);
      return { outletId: "outlet a/b", products: [], addOns: [] };
    }),
  });

  await assert.rejects(() => catalogApi.getCatalog(""), /Outlet aktif belum dipilih/);
  await assert.rejects(() => catalogApi.getCatalog(null), /Outlet aktif belum dipilih/);

  await catalogApi.getCatalog("outlet a/b");
  assert.equal(calls[0], "/api/v1/outlets/outlet%20a%2Fb/catalog");
});

test("parseCatalogResponse menolak katalog dari outlet berbeda (isolasi outlet)", () => {
  const responseFromOutletB = {
    success: true,
    data: {
      outletId: "outlet-b",
      products: [
        {
          id: "prod-b",
          name: "Matcha B",
          variants: [{ id: "var-b", name: "Large", price: "22000" }],
        },
      ],
      addOns: [],
    },
  };

  assert.throws(
    () => parseCatalogResponse(responseFromOutletB, "outlet-a"),
    /tidak sesuai dengan outlet aktif/,
  );
});

test("parseCatalogResponse menyaring produk/varian/add-on yang tidak tersedia", () => {
  const response = {
    success: true,
    data: {
      outletId: "outlet-a",
      products: [
        {
          id: "prod-available",
          name: "Kopi Susu",
          category: "Coffee",
          isAvailable: true,
          variants: [
            { id: "v-1", name: "Regular", price: "15000", isActive: true },
            { id: "v-2", name: "Large", price: "20000", isActive: false },
          ],
        },
        {
          id: "prod-unavailable",
          name: "Matcha Habis",
          isAvailable: false,
          variants: [{ id: "v-3", name: "Regular", price: "18000" }],
        },
        {
          id: "prod-no-variants",
          name: "Teh Kosong",
          isAvailable: true,
          variants: [{ id: "v-4", name: "Regular", price: "10000", isActive: false }],
        },
      ],
      addOns: [
        { id: "a-1", name: "Boba", price: "4000", isActive: true },
        { id: "a-2", name: "Jelly", price: "4000", isActive: false },
      ],
    },
  };

  const parsed = parseCatalogResponse(response, "outlet-a");
  assert.equal(parsed.products.length, 1);
  assert.equal(parsed.products[0].id, "prod-available");
  assert.equal(parsed.products[0].variants.length, 1);
  assert.equal(parsed.products[0].variants[0].id, "v-1");
  assert.equal(parsed.addOns.length, 1);
  assert.equal(parsed.addOns[0].id, "a-1");
});

test("parseCatalogResponse menolak respons tidak valid tanpa fallback dummy", () => {
  assert.throws(() => parseCatalogResponse(null, "outlet-a"), /tidak sesuai kontrak/);
  assert.throws(() => parseCatalogResponse({ success: true, data: {} }, "outlet-a"), /tidak sesuai kontrak/);
});
