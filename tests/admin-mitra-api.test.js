import assert from "node:assert/strict";
import test from "node:test";
import { createCatalogAdminApi, CatalogAdminApiError } from "../src/catalog/api.js";
import {
  activeProducts,
  formatRupiah,
  priceColumn,
  productPriceLine,
  sizeLine,
  toppingSummary,
} from "../src/catalog/format.js";
import { createOutletAccessApi, OutletAccessApiError } from "../src/api/outlets.js";

test("format master menu menampilkan ukuran dan harga per varian", () => {
  const product = {
    name: "Teh Tarik Original",
    variants: [
      { id: "v1", name: "Medium", price: "10000" },
      { id: "v2", name: "Large", price: "12000.00" },
    ],
  };

  assert.equal(formatRupiah("12000.00"), "12.000");
  assert.equal(formatRupiah(null), "0");
  assert.equal(sizeLine(product), "Medium · Large");
  assert.equal(priceColumn(product), "Rp 10.000 · Rp 12.000");
  assert.equal(productPriceLine(product), "Medium · Large · Rp 10.000 · Rp 12.000");
  assert.equal(sizeLine({ variants: [] }), "-");
  assert.equal(priceColumn({ variants: [] }), "Menunggu harga resmi");
  assert.equal(productPriceLine({}), "Belum ada ukuran & harga");
});

test("produk yang sudah dihapus tidak tampil di master menu", () => {
  const products = [
    { id: "p1", name: "Teh Tarik", isActive: true },
    { id: "p2", name: "Kopi Lama", isActive: false },
    { id: "p3", name: "Menu Baru" },
  ];

  assert.deepEqual(
    activeProducts(products).map((product) => product.id),
    ["p1", "p3"],
  );
  assert.deepEqual(activeProducts(), []);
});

test("panel harga topping mengelompokkan add-on per nominal", () => {
  const addOns = [
    { name: "Jelly", price: "2000" },
    { name: "Cincau", price: "2000" },
    { name: "Boba", price: "2000.00" },
    { name: "Cheese", price: "3000" },
    { name: "Pudding", price: "3000" },
  ];

  assert.equal(
    toppingSummary(addOns),
    "Jelly/Cincau/Boba Rp 2.000 · Cheese/Pudding Rp 3.000",
  );
  assert.equal(toppingSummary([]), "Belum ada topping terdaftar.");
});


test("catalog admin API scopes requests and validates response contracts", async () => {
  const requests = [];
  const mockCatalog = {
    products: [
      { id: "p1", name: "Teh Tarik", variants: [{ id: "v1", name: "Regular", price: "10000" }] },
    ],
    addOns: [{ id: "a1", name: "Grass Jelly", price: "3000" }],
  };

  const api = createCatalogAdminApi({
    async request(path, options) {
      requests.push({ path, options });
      return mockCatalog;
    },
  });

  const res = await api.getCatalog();
  assert.equal(requests[0].path, "/api/v1/admin/catalog/products");
  assert.equal(res.products.length, 1);
  assert.equal(res.addOns.length, 1);
});

test("catalog admin API rejects malformed server response", async () => {
  const api = createCatalogAdminApi({
    async request() {
      return { invalid: true };
    },
  });

  await assert.rejects(
    () => api.getCatalog(),
    (err) => err instanceof CatalogAdminApiError && err.code === "INVALID_RESPONSE",
  );
});

test("catalog admin API mengirim PATCH produk untuk ganti gambar dan hapus", async () => {
  const requests = [];
  const api = createCatalogAdminApi({
    async request(path, options) {
      requests.push({ path, options });
      return { product: { id: "p1" } };
    },
  });

  await api.updateProduct("p 1/2", { imageUrl: "https://cdn.seroo.id/teh.jpg" });
  assert.equal(requests[0].path, "/api/v1/admin/catalog/products/p%201%2F2");
  assert.equal(requests[0].options.method, "PATCH");
  assert.deepEqual(requests[0].options.body, {
    imageUrl: "https://cdn.seroo.id/teh.jpg",
  });

  await api.updateProduct("p1", { isActive: false });
  assert.deepEqual(requests[1].options.body, { isActive: false });
});

test("catalog admin API menolak respons PATCH produk tanpa payload product", async () => {
  const api = createCatalogAdminApi({
    async request() {
      return { ok: true };
    },
  });

  await assert.rejects(
    () => api.updateProduct("p1", { isActive: false }),
    (err) => err instanceof CatalogAdminApiError && err.code === "INVALID_RESPONSE",
  );
});

test("outlet access API scopes requests and manages members", async () => {
  const requests = [];
  const mockMembers = {
    outletId: "outlet-rumbai",
    members: [{ membershipId: "m1", userId: "u1", name: "Budi", email: "budi@seroo.id", role: "CREW" }],
  };

  const api = createOutletAccessApi({
    request: {
      async get(path, options = {}) {
        requests.push({ method: "GET", path, options });
        return { success: true, data: mockMembers };
      },
      async post(path, body, options = {}) {
        requests.push({ method: "POST", path, options, body });
        return { success: true, data: { membership: { membershipId: "m2", role: body.role } } };
      },
      async delete(path, options = {}) {
        requests.push({ method: "DELETE", path, options });
        return { success: true, data: { message: "Akses staf berhasil dicabut dari outlet." } };
      },
    },
  });

  // 1. Get members
  const list = await api.getMembers("outlet-rumbai");
  assert.equal(requests[0].path, "/outlets/outlet-rumbai/members");
  assert.equal(list.data.members.length, 1);

  // 2. Assign member
  const assigned = await api.assignMember("outlet-rumbai", { email: "doni@seroo.id", role: "CREW" });
  assert.equal(requests[1].path, "/outlets/outlet-rumbai/members");
  assert.equal(requests[1].method, "POST");
  assert.equal(assigned.membership.role, "CREW");

  // 3. Revoke member
  await api.removeMember("outlet-rumbai", "u1");
  assert.equal(requests[2].path, "/outlets/outlet-rumbai/members/u1");
  assert.equal(requests[2].method, "DELETE");
});

test("outlet access API rejects malformed server response", async () => {
  const api = createOutletAccessApi({
    request: {
      async get() {
        return { success: true, data: { broken: true } };
      },
    },
  });

  await assert.rejects(
    () => api.getMembers("outlet-rumbai"),
    (err) => err instanceof OutletAccessApiError && err.code === "INVALID_RESPONSE",
  );
});

