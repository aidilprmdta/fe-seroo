import { BaseApiClient } from '../core/BaseApiClient.js';

/**
 * OOP API client for catalog, variants, add-ons, and product availability.
 */
export class CatalogApiClient extends BaseApiClient {
  async getCatalog(outletId, params = {}) {
    if (!outletId || typeof outletId !== 'string') {
      throw new Error('Outlet aktif belum dipilih.');
    }
    const path = this.buildPath(
      `/outlets/${this.encodeSegment(outletId)}/catalog`,
      params,
    );
    return this.request.get(path);
  }

  async getProducts(outletId) {
    return this.request.get(`/outlets/${outletId}/catalog/products`);
  }

  async getVariants(outletId, productId) {
    return this.request.get(`/outlets/${outletId}/catalog/products/${productId}/variants`);
  }

  async getAdminProducts() {
    return this.request.get('/admin/catalog/products');
  }

  async createProduct(payload) {
    const response = await this.request.post('/admin/catalog/products', payload);
    return response?.data?.product ?? response?.data ?? response;
  }

  async updateProduct(productId, payload) {
    const response = await this.request.patch(`/admin/catalog/products/${productId}`, payload);
    return response?.data?.product ?? response?.data ?? response;
  }

  async createVariant(productId, payload) {
    const response = await this.request.post('/admin/catalog/variants', {
      productId,
      ...payload,
    });
    return response?.data?.variant ?? response?.data ?? response;
  }

  async updateVariant(variantId, payload) {
    const response = await this.request.patch(`/admin/catalog/variants/${variantId}`, payload);
    return response?.data?.variant ?? response?.data ?? response;
  }

  async createAddOn(payload) {
    const response = await this.request.post('/admin/catalog/add-ons', payload);
    return response?.data?.addOn ?? response?.data ?? response;
  }

  async updateAddOn(addOnId, payload) {
    const response = await this.request.patch(`/admin/catalog/add-ons/${addOnId}`, payload);
    return response?.data?.addOn ?? response?.data ?? response;
  }

  async getProductAvailability(outletId) {
    const response = await this.request.get(
      `/outlets/${this.encodeSegment(outletId)}/catalog/products/availability`,
    );
    return response?.data ?? response;
  }

  async setProductAvailability(outletId, productId, isAvailable) {
    const response = await this.request.patch(
      `/outlets/${this.encodeSegment(outletId)}/catalog/products/${this.encodeSegment(productId)}/availability`,
      { isAvailable },
    );
    return response?.data ?? response;
  }
}

export function createCatalogApi({ request }) {
  return new CatalogApiClient(request);
}
