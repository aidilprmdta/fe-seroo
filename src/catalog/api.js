import { BaseApiClient } from "../core/BaseApiClient.js";
import { AppError } from "../core/AppError.js";
export class CatalogAdminApiError extends AppError {
  constructor(code, status, message) {
    super(message, status, code);
  }
}

function invalidResponse() {
  return new CatalogAdminApiError(
    "INVALID_RESPONSE",
    502,
    "Respons katalog dari server tidak sesuai kontrak.",
  );
}

export class CatalogAdminApi extends BaseApiClient {
  constructor({ request }) {
    super(request);
  }

    async getCatalog(outletId) {
      const path = outletId
        ? `/api/v1/admin/catalog/products?outletId=${encodeURIComponent(outletId)}`
        : `/api/v1/admin/catalog/products`;
      const data = await this.request(path);
      if (!data || !Array.isArray(data.products) || !Array.isArray(data.addOns)) {
        throw invalidResponse();
      }
      return data;
    }

    async createProduct(payload) {
      const path = `/api/v1/admin/catalog/products`;
      const data = await this.request(path, {
        method: "POST",
        body: payload,
      });
      if (!data || !data.product) {
        throw invalidResponse();
      }
      return data;
    }

    async updateProduct(productId, payload) {
      const path = `/api/v1/admin/catalog/products/${encodeURIComponent(productId)}`;
      const data = await this.request(path, {
        method: "PATCH",
        body: payload,
      });
      if (!data || !data.product) {
        throw invalidResponse();
      }
      return data;
    }

    async updateVariant(variantId, payload) {
      const path = `/api/v1/admin/catalog/variants/${encodeURIComponent(variantId)}`;
      const data = await this.request(path, {
        method: "PATCH",
        body: payload,
      });
      if (!data || !data.variant) {
        throw invalidResponse();
      }
      return data;
    }

    async createAddOn(payload) {
      const path = `/api/v1/admin/catalog/add-ons`;
      const data = await this.request(path, {
        method: "POST",
        body: payload,
      });
      if (!data || !data.addOn) {
        throw invalidResponse();
      }
      return data;
    }
}

export function createCatalogAdminApi({ request }) {
  return new CatalogAdminApi({ request });
}
